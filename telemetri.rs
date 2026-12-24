// telemetri.rs  (5C) - menerima telemetri papan 5A lewat MQTT dan menyimpannya ke SQLite.
// Tidak mengubah tabel `samples` milik dashboard lama. Tabel baru: inferensi, perangkat, alarm.
//
// Variabel lingkungan (sama dengan ota.rs): MQTT_HOST, MQTT_PORT, MQTT_USER, MQTT_PASS
// Opsional: TELEMETRI_TENANT (bawaan d2)

use axum::{extract::{Query, State}, http::StatusCode, routing::get, Json, Router};
use rumqttc::{AsyncClient, Event, MqttOptions, Packet, QoS};
use serde::Deserialize;
use serde_json::{json, Value};
use sqlx::SqlitePool;
use std::time::Duration;

const NAMA_KELAS: [&str; 6] = ["etanol", "etilena", "amonia", "asetaldehida", "aseton", "toluena"];

fn env_or(k: &str, d: &str) -> String {
    std::env::var(k).unwrap_or_else(|_| d.to_string())
}

pub async fn siapkan_tabel(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    for q in [
        r#"CREATE TABLE IF NOT EXISTS inferensi (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            device_id TEXT NOT NULL, msg_id TEXT NOT NULL,
            ts TEXT NOT NULL, ts_sync INTEGER NOT NULL, diterima TEXT NOT NULL,
            uptime_ms INTEGER, fw_version TEXT, mode TEXT, synthetic INTEGER NOT NULL,
            model_id TEXT, model_sha256 TEXT,
            label TEXT NOT NULL, label_idx INTEGER NOT NULL,
            skor TEXT NOT NULL, latensi_us INTEGER, sumber TEXT,
            UNIQUE(device_id, msg_id))"#,
        r#"CREATE TABLE IF NOT EXISTS perangkat (
            device_id TEXT PRIMARY KEY, status TEXT NOT NULL, alasan TEXT,
            fw_version TEXT, slot_aktif TEXT, terakhir TEXT NOT NULL)"#,
        r#"CREATE TABLE IF NOT EXISTS alarm (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            device_id TEXT NOT NULL, ts TEXT, diterima TEXT NOT NULL, isi TEXT NOT NULL)"#,
        r#"CREATE TABLE IF NOT EXISTS ditolak (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            diterima TEXT NOT NULL, topik TEXT NOT NULL, alasan TEXT NOT NULL)"#,
    ] {
        sqlx::query(q).execute(pool).await?;
    }
    Ok(())
}

fn sekarang() -> String {
    // UTC ISO-8601 tanpa dependensi tambahan
    let d = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() as i64;
    let (hari, det) = (d.div_euclid(86400), d.rem_euclid(86400));
    // algoritma sipil dari hari ke tanggal (Howard Hinnant)
    let z = hari + 719468;
    let era = z.div_euclid(146097);
    let doe = z.rem_euclid(146097);
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let tgl = doy - (153 * mp + 2) / 5 + 1;
    let bln = if mp < 10 { mp + 3 } else { mp - 9 };
    let thn = if bln <= 2 { y + 1 } else { y };
    format!("{thn:04}-{bln:02}-{tgl:02}T{:02}:{:02}:{:02}Z", det / 3600, det % 3600 / 60, det % 60)
}

async fn tolak(pool: &SqlitePool, topik: &str, alasan: &str) {
    eprintln!("[telemetri] ditolak {topik}: {alasan}");
    let _ = sqlx::query("INSERT INTO ditolak (diterima, topik, alasan) VALUES (?,?,?)")
        .bind(sekarang()).bind(topik).bind(alasan).execute(pool).await;
}

/// Validasi + simpan satu pesan. Mengembalikan Err(alasan) bila ditolak.
pub async fn proses(pool: &SqlitePool, tenant: &str, topik: &str, isi: &[u8]) -> Result<(), String> {
    let bagian: Vec<&str> = topik.split('/').collect();
    if bagian.len() < 5 || bagian[0] != "iot5" || bagian[1] != tenant {
        return Err("topik di luar kontrak".into());
    }
    let (dev, kategori, sub) = (bagian[2], bagian[3], bagian[4..].join("/"));
    let v: Value = serde_json::from_slice(isi.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(isi))
        .map_err(|e| format!("JSON tidak valid: {e}"))?;
    if v["schema_version"].as_str() != Some("1.0") { return Err("schema_version bukan 1.0".into()); }
    if v["device_id"].as_str() != Some(dev) { return Err("device_id tidak sama dengan topik".into()); }
    let msg_id = v["msg_id"].as_str().ok_or("msg_id hilang")?;
    let ts = v["ts"].as_str().ok_or("ts hilang")?;
    let now = sekarang();
    let db = |e: sqlx::Error| format!("database: {e}");

    match (kategori, sub.as_str()) {
        ("telemetry", "inference") => {
            let idx = v["label_idx"].as_i64().ok_or("label_idx hilang")?;
            if !(0..6).contains(&idx) { return Err("label_idx di luar 0..5".into()); }
            let label = v["label"].as_str().ok_or("label hilang")?;
            if label != NAMA_KELAS[idx as usize] { return Err(format!("label '{label}' tidak cocok dengan label_idx {idx}")); }
            let skor = v["skor"].as_array().ok_or("skor hilang")?;
            if skor.len() != 6 || skor.iter().any(|x| !x.is_number()) { return Err("skor harus 6 angka".into()); }
            sqlx::query(r#"INSERT OR IGNORE INTO inferensi
                (device_id,msg_id,ts,ts_sync,diterima,uptime_ms,fw_version,mode,synthetic,model_id,model_sha256,label,label_idx,skor,latensi_us,sumber)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"#)
                .bind(dev).bind(msg_id).bind(ts)
                .bind(v["ts_sync"].as_bool().unwrap_or(false) as i64).bind(&now)
                .bind(v["uptime_ms"].as_i64()).bind(v["fw_version"].as_str()).bind(v["mode"].as_str())
                .bind(v["synthetic"].as_bool().unwrap_or(false) as i64)
                .bind(v["model_id"].as_str()).bind(v["model_sha256"].as_str())
                .bind(label).bind(idx).bind(Value::Array(skor.clone()).to_string())
                .bind(v["latensi_inferensi_us"].as_i64()).bind(v["sumber_cuplikan"].as_str())
                .execute(pool).await.map_err(db)?;
        }
        ("state", "online") => {
            let st = v["status"].as_str().ok_or("status hilang")?;
            if st != "online" && st != "offline" { return Err("status bukan online/offline".into()); }
            sqlx::query(r#"INSERT INTO perangkat (device_id,status,alasan,fw_version,slot_aktif,terakhir)
                VALUES (?,?,?,?,?,?)
                ON CONFLICT(device_id) DO UPDATE SET status=excluded.status, alasan=excluded.alasan,
                  fw_version=excluded.fw_version, slot_aktif=excluded.slot_aktif, terakhir=excluded.terakhir"#)
                .bind(dev).bind(st).bind(v["alasan"].as_str()).bind(v["fw_version"].as_str())
                .bind(v["slot_aktif"].as_str()).bind(&now).execute(pool).await.map_err(db)?;
        }
        ("event", "alarm") => {
            sqlx::query("INSERT INTO alarm (device_id,ts,diterima,isi) VALUES (?,?,?,?)")
                .bind(dev).bind(ts).bind(&now).bind(v.to_string()).execute(pool).await.map_err(db)?;
        }
        _ => {} // telemetry/health dan topik lain: sengaja diabaikan (belum dipakai dashboard)
    }
    Ok(())
}

pub fn mulai(pool: SqlitePool) {
    let tenant = env_or("TELEMETRI_TENANT", "d2");
    let host = env_or("MQTT_HOST", "127.0.0.1");
    let port: u16 = env_or("MQTT_PORT", "1883").parse().unwrap_or(1883);
    let mut opsi = MqttOptions::new(format!("backend5c-telemetri-{}", std::process::id()), host.clone(), port);
    opsi.set_keep_alive(Duration::from_secs(30));
    opsi.set_max_packet_size(65536, 65536);
    if let (Ok(u), Ok(p)) = (std::env::var("MQTT_USER"), std::env::var("MQTT_PASS")) {
        opsi.set_credentials(u, p);
    }
    let (client, mut loop_) = AsyncClient::new(opsi, 64);
    println!("[telemetri] broker {host}:{port}, tenant {tenant}");
    tokio::spawn(async move {
        loop {
            match loop_.poll().await {
                Ok(Event::Incoming(Packet::ConnAck(_))) => {
                    println!("[telemetri] tersambung ke broker");
                    for sub in ["telemetry/#", "state/#", "event/#"] {
                        let _ = client.subscribe(format!("iot5/{tenant}/+/{sub}"), QoS::AtLeastOnce).await;
                    }
                }
                Ok(Event::Incoming(Packet::Publish(p))) => {
                    if let Err(a) = proses(&pool, &tenant, &p.topic, &p.payload).await {
                        tolak(&pool, &p.topic, &a).await;
                    }
                }
                Ok(_) => {}
                Err(e) => {
                    eprintln!("[telemetri] koneksi MQTT putus: {e}; coba lagi 3 detik");
                    tokio::time::sleep(Duration::from_secs(3)).await;
                }
            }
        }
    });
}

#[derive(Deserialize)]
struct Q { device: Option<String>, batas: Option<i64> }

async fn inferensi(State(p): State<SqlitePool>, Query(q): Query<Q>) -> Result<Json<Value>, StatusCode> {
    let batas = q.batas.unwrap_or(100).clamp(1, 1000);
    let baris = sqlx::query_as::<_, (i64, String, String, String, i64, String, i64, Option<i64>, Option<String>, Option<String>, i64)>(
        r#"SELECT id,device_id,ts,label,label_idx,skor,ts_sync,latensi_us,sumber,fw_version,synthetic FROM inferensi
           WHERE (?1 IS NULL OR device_id=?1) ORDER BY id DESC LIMIT ?2"#)
        .bind(q.device).bind(batas).fetch_all(&p).await.map_err(|e| { eprintln!("{e}"); StatusCode::INTERNAL_SERVER_ERROR })?;
    let data: Vec<Value> = baris.into_iter().map(|(id, dev, ts, label, idx, skor, sync, lat, sum, fw, syn)| json!({
        "id": id, "device_id": dev, "ts": ts, "ts_sync": sync == 1, "label": label, "label_idx": idx,
        "skor": serde_json::from_str::<Value>(&skor).unwrap_or(Value::Null),
        "latensi_us": lat, "sumber": sum, "fw_version": fw, "synthetic": syn == 1 })).collect();
    Ok(Json(json!(data)))
}

async fn perangkat(State(p): State<SqlitePool>) -> Result<Json<Value>, StatusCode> {
    let b = sqlx::query_as::<_, (String, String, Option<String>, Option<String>, Option<String>, String)>(
        "SELECT device_id,status,alasan,fw_version,slot_aktif,terakhir FROM perangkat ORDER BY device_id")
        .fetch_all(&p).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(json!(b.into_iter().map(|(d, s, a, f, sl, t)| json!({
        "device_id": d, "status": s, "alasan": a, "fw_version": f, "slot_aktif": sl, "terakhir": t })).collect::<Vec<_>>())))
}

async fn ringkasan(State(p): State<SqlitePool>) -> Result<Json<Value>, StatusCode> {
    let e = |_| StatusCode::INTERNAL_SERVER_ERROR;
    let total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM inferensi").fetch_one(&p).await.map_err(e)?;
    let ditolak: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM ditolak").fetch_one(&p).await.map_err(e)?;
    let lat: Option<f64> = sqlx::query_scalar("SELECT AVG(latensi_us) FROM inferensi").fetch_one(&p).await.map_err(e)?;
    let per = sqlx::query_as::<_, (String, i64)>("SELECT label,COUNT(*) FROM inferensi GROUP BY label ORDER BY label")
        .fetch_all(&p).await.map_err(e)?;
    Ok(Json(json!({ "total_inferensi": total, "pesan_ditolak": ditolak, "latensi_rata_us": lat,
        "per_label": per.into_iter().map(|(l, n)| json!({"label": l, "jumlah": n})).collect::<Vec<_>>() })))
}

async fn ditolak_daftar(State(p): State<SqlitePool>) -> Result<Json<Value>, StatusCode> {
    let b = sqlx::query_as::<_, (String, String, String)>("SELECT diterima,topik,alasan FROM ditolak ORDER BY id DESC LIMIT 100")
        .fetch_all(&p).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(json!(b.into_iter().map(|(t, tp, a)| json!({"diterima": t, "topik": tp, "alasan": a})).collect::<Vec<_>>())))
}

async fn alarm_daftar(State(p): State<SqlitePool>) -> Result<Json<Value>, StatusCode> {
    let b = sqlx::query_as::<_, (i64, String, Option<String>, String, String)>(
        "SELECT id,device_id,ts,diterima,isi FROM alarm ORDER BY id DESC LIMIT 100")
        .fetch_all(&p).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(json!(b.into_iter().map(|(id, d, ts, t, isi)| {
        let v: Value = serde_json::from_str(&isi).unwrap_or(Value::Null);
        json!({"id": id, "device_id": d, "ts": ts, "diterima": t,
               "jenis": v["jenis"], "tingkat": v["tingkat"], "pesan": v["pesan"]})
    }).collect::<Vec<_>>())))
}

pub fn router(pool: SqlitePool) -> Router {
    Router::new()
        .route("/api/alarms", get(alarm_daftar))
        .route("/api/telemetry/inference", get(inferensi))
        .route("/api/devices", get(perangkat))
        .route("/api/telemetry/summary", get(ringkasan))
        .route("/api/telemetry/rejected", get(ditolak_daftar))
        .with_state(pool)
}
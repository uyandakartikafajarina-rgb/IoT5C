// Modul OTA 5C: mengirim firmware ke papan 5A lewat MQTT sesuai kontrak v1.2 (usulan 5A).
// Alur: unggah .bin lewat HTTP -> ota/offer -> tunggu status "diterima" -> ota/chunk satu per
// satu (tunggu ota/ack tiap potongan) -> tunggu "reboot" -> tunggu "valid" atau "rollback".
//
// Konfigurasi lewat environment variable (tidak ada rahasia di kode):
//   MQTT_HOST (bawaan 127.0.0.1)  MQTT_PORT (bawaan 1883)
//   MQTT_USER dan MQTT_PASS (opsional, bila broker meminta)
//   OTA_TENANT (bawaan d2)  OTA_DEVICE (bawaan g11-b01)
use axum::{
    extract::{DefaultBodyLimit, Multipart, State},
    http::StatusCode,
    routing::{get, post},
    Json, Router,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use rumqttc::{AsyncClient, Event, MqttOptions, Packet, QoS};
use serde::Serialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::sync::broadcast;
use tokio::time::{sleep, timeout, Instant};

const UKURAN_POTONGAN: usize = 512; // byte mentah per potongan, sebelum base64
const UKURAN_MAKS: usize = 0x18_0000; // ukuran partisi OTA di papan (1.572.864 byte)
static NOMOR_PESAN: AtomicU64 = AtomicU64::new(0);

#[derive(Clone, Serialize, Default)]
pub struct StatusOta {
    pub sibuk: bool,
    pub kampanye_id: String,
    pub versi: String,
    pub tahap: String,
    pub alasan: Option<String>,
    pub ukuran_byte: usize,
    pub jumlah_potongan: usize,
    pub terkirim: usize,
    pub riwayat: Vec<String>,
}

struct Inner {
    client: AsyncClient,
    dasar: String,
    device: String,
    status: Mutex<StatusOta>,
    papan: broadcast::Sender<(String, Value)>,
}

#[derive(Clone)]
pub struct OtaState(Arc<Inner>);

fn env_or(kunci: &str, bawaan: &str) -> String {
    std::env::var(kunci).unwrap_or_else(|_| bawaan.to_string())
}

// Waktu UTC ISO 8601 dengan Z dari detik epoch.
fn iso_utc(detik: u64) -> String {
    let hari = (detik / 86400) as i64;
    let sisa = detik % 86400;
    let z = hari + 719468;
    let era = z.div_euclid(146097);
    let doe = z.rem_euclid(146097);
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        y, m, d, sisa / 3600, (sisa % 3600) / 60, sisa % 60
    )
}

fn sekarang() -> Duration {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default()
}

/// Menyambung ke broker dan menjalankan penerima ota/status dan ota/ack di latar belakang.
pub async fn mulai() -> OtaState {
    let host = env_or("MQTT_HOST", "127.0.0.1");
    let port: u16 = env_or("MQTT_PORT", "1883").parse().unwrap_or(1883);
    let tenant = env_or("OTA_TENANT", "d2");
    let device = env_or("OTA_DEVICE", "g11-b01");

    let mut opsi = MqttOptions::new(format!("backend5c-ota-{}", std::process::id()), host.clone(), port);
    opsi.set_keep_alive(Duration::from_secs(30));
    if let (Ok(u), Ok(p)) = (std::env::var("MQTT_USER"), std::env::var("MQTT_PASS")) {
        opsi.set_credentials(u, p);
    }
    let (client, mut loop_mqtt) = AsyncClient::new(opsi, 256);
    let (papan, _) = broadcast::channel(2048);
    let dasar = format!("iot5/{}/{}/", tenant, device);
    let inner = Arc::new(Inner {
        client: client.clone(),
        dasar: dasar.clone(),
        device,
        status: Mutex::new(StatusOta { tahap: "belum_ada_kampanye".into(), ..Default::default() }),
        papan,
    });

    let inner_t = inner.clone();
    tokio::spawn(async move {
        loop {
            match loop_mqtt.poll().await {
                Ok(Event::Incoming(Packet::ConnAck(_))) => {
                    println!("OTA: tersambung ke broker {}:{}", host, port);
                    for sub in ["ota/status", "ota/ack"] {
                        let _ = client.try_subscribe(format!("{}{}", dasar, sub), QoS::AtLeastOnce);
                    }
                }
                Ok(Event::Incoming(Packet::Publish(p))) => {
                    let Some(sub) = p.topic.strip_prefix(inner_t.dasar.as_str()) else { continue };
                    let Ok(v) = serde_json::from_slice::<Value>(&p.payload) else { continue };
                    if sub == "ota/status" {
                        catat_status(&inner_t, &v);
                    }
                    let _ = inner_t.papan.send((sub.to_string(), v));
                }
                Ok(_) => {}
                Err(e) => {
                    eprintln!("OTA: kesalahan MQTT: {e}");
                    sleep(Duration::from_secs(2)).await;
                }
            }
        }
    });
    OtaState(inner)
}

// Salin status dari papan ke status yang dilihat dashboard.
fn catat_status(inner: &Inner, v: &Value) {
    let mut s = inner.status.lock().unwrap();
    if let Some(k) = v.get("kampanye_id").and_then(|x| x.as_str()) {
        if k != s.kampanye_id {
            return; // status kampanye lain
        }
    }
    if let Some(t) = v.get("tahap").and_then(|x| x.as_str()) {
        s.tahap = t.to_string();
        s.alasan = v.get("alasan").and_then(|x| x.as_str()).map(|a| a.to_string());
        let baris = match &s.alasan {
            Some(a) => format!("{} ({})", t, a),
            None => t.to_string(),
        };
        s.riwayat.push(baris);
        if s.riwayat.len() > 50 {
            s.riwayat.remove(0);
        }
    }
}

fn akhir(inner: &Inner, tahap: &str, alasan: Option<&str>) {
    let mut s = inner.status.lock().unwrap();
    s.tahap = tahap.to_string();
    s.alasan = alasan.map(|a| a.to_string());
    s.sibuk = false;
    s.riwayat.push(match alasan {
        Some(a) => format!("selesai: {} ({})", tahap, a),
        None => format!("selesai: {}", tahap),
    });
}

async fn terbit(inner: &Inner, sub: &str, medan: Value) {
    let ms = sekarang();
    let mut m = serde_json::Map::new();
    m.insert("schema_version".into(), json!("1.0"));
    m.insert("device_id".into(), json!(inner.device));
    m.insert(
        "msg_id".into(),
        json!(format!("5c-{}-{}", ms.as_millis(), NOMOR_PESAN.fetch_add(1, Ordering::Relaxed))),
    );
    m.insert("ts".into(), json!(iso_utc(ms.as_secs())));
    m.insert("synthetic".into(), json!(false));
    if let Value::Object(o) = medan {
        m.extend(o);
    }
    let badan = Value::Object(m).to_string();
    if let Err(e) = inner
        .client
        .publish(format!("{}{}", inner.dasar, sub), QoS::AtLeastOnce, false, badan.into_bytes())
        .await
    {
        eprintln!("OTA: gagal menerbitkan {sub}: {e}");
    }
}

async fn tunggu<F>(
    rx: &mut broadcast::Receiver<(String, Value)>,
    batas: Duration,
    cocok: F,
) -> Option<(String, Value)>
where
    F: Fn(&str, &Value) -> bool,
{
    let akhir_waktu = Instant::now() + batas;
    loop {
        let sisa = akhir_waktu.checked_duration_since(Instant::now())?;
        match timeout(sisa, rx.recv()).await {
            Ok(Ok((s, v))) => {
                if cocok(&s, &v) {
                    return Some((s, v));
                }
            }
            Ok(Err(broadcast::error::RecvError::Lagged(_))) => continue,
            Ok(Err(_)) | Err(_) => return None,
        }
    }
}

fn heks(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

async fn kampanye(inner: Arc<Inner>, data: Vec<u8>, id: String, versi: String) {
    let total = (data.len() + UKURAN_POTONGAN - 1) / UKURAN_POTONGAN;
    let sha = heks(&Sha256::digest(&data));
    let mut rx = inner.papan.subscribe();

    terbit(
        &inner,
        "ota/offer",
        json!({
            "kampanye_id": id, "versi": versi, "ukuran_byte": data.len(), "sha256": sha,
            "ukuran_potongan": UKURAN_POTONGAN, "jumlah_potongan": total
        }),
    )
    .await;

    // Papan menghapus slot tujuan dulu, jadi jawaban "diterima" bisa memakan beberapa detik.
    let r = tunggu(&mut rx, Duration::from_secs(60), |s, v| {
        s == "ota/status"
            && v["kampanye_id"] == id
            && matches!(v["tahap"].as_str(), Some("diterima") | Some("menolak") | Some("gagal"))
    })
    .await;
    match r {
        None => return akhir(&inner, "gagal", Some("papan_tidak_menjawab_tawaran")),
        Some((_, v)) if v["tahap"] != "diterima" => {
            let a = v["alasan"].as_str().unwrap_or("ditolak_papan").to_string();
            return akhir(&inner, "gagal", Some(&a));
        }
        Some(_) => {}
    }

    let mut n = 0usize;
    while n < total {
        let mut dapat_jawaban = false;
        for _ in 0..5 {
            let awal = n * UKURAN_POTONGAN;
            let akhir_byte = (awal + UKURAN_POTONGAN).min(data.len());
            terbit(
                &inner,
                "ota/chunk",
                json!({"kampanye_id": id, "nomor": n, "data_b64": B64.encode(&data[awal..akhir_byte])}),
            )
            .await;
            sleep(Duration::from_millis(50)).await; // paling banyak 20 potongan per detik
            let nomor = n;
            let r = tunggu(&mut rx, Duration::from_secs(3), |s, v| {
                (s == "ota/ack" && v["nomor"] == nomor && v["kampanye_id"] == id)
                    || (s == "ota/status" && v["kampanye_id"] == id && v["tahap"] == "gagal")
            })
            .await;
            if let Some((s, v)) = r {
                if s == "ota/status" {
                    let a = v["alasan"].as_str().unwrap_or("dibatalkan_papan").to_string();
                    return akhir(&inner, "gagal", Some(&a));
                }
                if v["ok"] == true {
                    n += 1;
                } else {
                    n = v["diharapkan"].as_u64().map(|x| x as usize).unwrap_or(n);
                }
                dapat_jawaban = true;
                break;
            }
        }
        if !dapat_jawaban {
            return akhir(&inner, "gagal", Some("tidak_ada_ack_dari_papan"));
        }
        inner.status.lock().unwrap().terkirim = n;
    }

    let r = tunggu(&mut rx, Duration::from_secs(30), |s, v| {
        s == "ota/status" && matches!(v["tahap"].as_str(), Some("reboot") | Some("gagal"))
            && v["kampanye_id"] == id
    })
    .await;
    match r {
        Some((_, v)) if v["tahap"] == "reboot" => {}
        Some((_, v)) => {
            let a = v["alasan"].as_str().unwrap_or("gagal_verifikasi").to_string();
            return akhir(&inner, "gagal", Some(&a));
        }
        None => return akhir(&inner, "gagal", Some("papan_tidak_menyatakan_reboot")),
    }

    // Setelah reboot, papan melapor "valid" atau "rollback" (tanpa kampanye_id).
    let r = tunggu(&mut rx, Duration::from_secs(120), |s, v| {
        s == "ota/status"
            && matches!(v["tahap"].as_str(), Some("valid") | Some("rollback") | Some("rollback_selesai"))
    })
    .await;
    match r {
        Some((_, v)) if v["tahap"] == "valid" => akhir(&inner, "valid", None),
        Some((_, v)) => {
            let a = v["alasan"].as_str().unwrap_or("rollback").to_string();
            akhir(&inner, "rollback", Some(&a))
        }
        None => akhir(&inner, "tidak_pasti", Some("tidak_ada_status_valid_atau_rollback")),
    }
}

type Galat = (StatusCode, Json<Value>);

fn galat(kode: StatusCode, pesan: &str) -> Galat {
    (kode, Json(json!({ "galat": pesan })))
}

// POST /api/ota/upload dengan form multipart: file (.bin) dan versi (teks).
async fn unggah(State(o): State<OtaState>, mut mp: Multipart) -> Result<(StatusCode, Json<Value>), Galat> {
    let mut data: Option<Vec<u8>> = None;
    let mut versi: Option<String> = None;
    while let Some(f) = mp
        .next_field()
        .await
        .map_err(|e| galat(StatusCode::BAD_REQUEST, &format!("form_tidak_sah: {e}")))?
    {
        let nama = f.name().map(|s| s.to_string());
        match nama.as_deref() {
            Some("file") => {
                data = Some(
                    f.bytes()
                        .await
                        .map_err(|e| galat(StatusCode::BAD_REQUEST, &format!("berkas_gagal_dibaca: {e}")))?
                        .to_vec(),
                )
            }
            Some("versi") => {
                versi = Some(
                    f.text()
                        .await
                        .map_err(|e| galat(StatusCode::BAD_REQUEST, &format!("versi_gagal_dibaca: {e}")))?,
                )
            }
            _ => {}
        }
    }
    let data = data.ok_or_else(|| galat(StatusCode::BAD_REQUEST, "medan_file_hilang"))?;
    let versi = versi.map(|v| v.trim().to_string()).unwrap_or_default();
    if versi.is_empty() || versi.len() > 32 {
        return Err(galat(StatusCode::BAD_REQUEST, "versi_kosong_atau_lebih_dari_32_karakter"));
    }
    if data.is_empty() || data.len() > UKURAN_MAKS {
        return Err(galat(StatusCode::PAYLOAD_TOO_LARGE, "ukuran_berkas_harus_1_sampai_1572864_byte"));
    }
    if data[0] != 0xE9 {
        return Err(galat(StatusCode::BAD_REQUEST, "bukan_citra_aplikasi_esp32"));
    }

    let id = format!("k{}", sekarang().as_secs());
    let total = (data.len() + UKURAN_POTONGAN - 1) / UKURAN_POTONGAN;
    {
        let mut s = o.0.status.lock().unwrap();
        if s.sibuk {
            return Err(galat(StatusCode::CONFLICT, "kampanye_lain_sedang_berjalan"));
        }
        *s = StatusOta {
            sibuk: true,
            kampanye_id: id.clone(),
            versi: versi.clone(),
            tahap: "menawarkan".into(),
            ukuran_byte: data.len(),
            jumlah_potongan: total,
            ..Default::default()
        };
    }
    let sha = heks(&Sha256::digest(&data));
    tokio::spawn(kampanye(o.0.clone(), data, id.clone(), versi));
    Ok((
        StatusCode::ACCEPTED,
        Json(json!({"kampanye_id": id, "jumlah_potongan": total, "sha256": sha})),
    ))
}

async fn status(State(o): State<OtaState>) -> Json<StatusOta> {
    Json(o.0.status.lock().unwrap().clone())
}

pub fn router(o: OtaState) -> Router {
    Router::new()
        .route("/api/ota/upload", post(unggah).layer(DefaultBodyLimit::max(2 * 1024 * 1024)))
        .route("/api/ota/status", get(status))
        .with_state(o)
}

use axum::{
    extract::{Query, State},
    http::StatusCode,
    routing::get,
    Json, Router,
};
use serde::{Deserialize, Serialize};
use sqlx::{sqlite::SqlitePoolOptions, SqlitePool};
use tower_http::cors::{Any, CorsLayer};

mod ota; // BARU: pengirim OTA lewat MQTT
mod telemetri; // BARU: penerima telemetri MQTT -> SQLite

#[derive(Deserialize, Serialize, Clone)]
struct Row {
    jenis: String,
    waktu: String,
    temp: f32,
    hum: f32,
}

#[derive(Deserialize)]
struct Q {
    jenis: Option<String>,
}

async fn initialize_database(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS samples (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            jenis TEXT NOT NULL,
            waktu TEXT NOT NULL,
            temp REAL NOT NULL,
            hum REAL NOT NULL
        )
        "#,
    )
    .execute(pool)
    .await?;

    // Import CSV hanya jika tabel masih kosong.
    let count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM samples"
    )
    .fetch_one(pool)
    .await?;

    if count == 0 {
        let mut reader =
            csv::Reader::from_reader(include_str!("../data.csv").as_bytes());

        for result in reader.deserialize::<Row>() {
            if let Ok(row) = result {
                sqlx::query(
                    "INSERT INTO samples (jenis, waktu, temp, hum)
                     VALUES (?, ?, ?, ?)"
                )
                .bind(row.jenis)
                .bind(row.waktu)
                .bind(row.temp)
                .bind(row.hum)
                .execute(pool)
                .await?;
            }
        }

        println!("Data awal CSV berhasil diimpor.");
    }

    Ok(())
}

async fn samples(
    State(pool): State<SqlitePool>,
    Query(q): Query<Q>,
) -> Result<Json<Vec<Row>>, StatusCode> {
    let rows = if let Some(jenis) = q.jenis {
        sqlx::query_as::<_, (String, String, f32, f32)>(
            "SELECT jenis, waktu, temp, hum
             FROM samples WHERE jenis = ? ORDER BY id"
        )
        .bind(jenis)
        .fetch_all(&pool)
        .await
    } else {
        sqlx::query_as::<_, (String, String, f32, f32)>(
            "SELECT jenis, waktu, temp, hum
             FROM samples ORDER BY id"
        )
        .fetch_all(&pool)
        .await
    };

    match rows {
        Ok(records) => {
            let result = records
                .into_iter()
                .map(|(jenis, waktu, temp, hum)| Row {
                    jenis,
                    waktu,
                    temp,
                    hum,
                })
                .collect();

            Ok(Json(result))
        }
        Err(error) => {
            eprintln!("Database error: {error}");
            Err(StatusCode::INTERNAL_SERVER_ERROR)
        }
    }
}

#[tokio::main]
async fn main() {
    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect("sqlite://data/enose.db?mode=rwc")
        .await
        .expect("Gagal menghubungkan SQLite");

    initialize_database(&pool)
        .await
        .expect("Gagal membuat tabel atau mengimpor CSV");

    telemetri::siapkan_tabel(&pool).await.expect("Gagal membuat tabel telemetri"); // BARU
    telemetri::mulai(pool.clone()); // BARU
    let pool_tel = pool.clone(); // BARU
    let ota_state = ota::mulai().await; // BARU

    let app = Router::new()
        .route("/api/health", get(|| async { "ok" }))
        .route("/api/samples", get(samples))
        .with_state(pool)
        .merge(ota::router(ota_state)) // BARU
        .merge(telemetri::router(pool_tel)) // BARU
        .layer(
            CorsLayer::new()
                .allow_origin(Any)
                .allow_methods(Any),
        );

    let port = std::env::var("PORT").unwrap_or("8080".into());

    let listener = tokio::net::TcpListener::bind(
        format!("0.0.0.0:{port}")
    )
    .await
    .unwrap();

    println!("Backend berjalan di http://localhost:{port}");

    axum::serve(listener, app)
        .await
        .unwrap();
}
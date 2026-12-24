use axum::{extract::Query, routing::get, Json, Router};
use serde::{Deserialize, Serialize};
use tower_http::cors::{Any, CorsLayer};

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

fn load() -> Vec<Row> {
    let mut rdr = csv::Reader::from_reader(include_str!("../data.csv").as_bytes());
    rdr.deserialize().filter_map(Result::ok).collect()
}

async fn samples(Query(q): Query<Q>) -> Json<Vec<Row>> {
    let rows = load();
    Json(match q.jenis {
        Some(j) => rows.into_iter().filter(|r| r.jenis == j).collect(),
        None => rows,
    })
}

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/api/health", get(|| async { "ok" }))
        .route("/api/samples", get(samples))
        .layer(CorsLayer::new().allow_origin(Any).allow_methods(Any));

    let port = std::env::var("PORT").unwrap_or("8080".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}"))
        .await
        .unwrap();
    axum::serve(listener, app).await.unwrap();
}
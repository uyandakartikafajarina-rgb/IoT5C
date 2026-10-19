import { useState, useEffect, useRef } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import "./App.css";

const API = import.meta.env.VITE_API_URL;

const rata = (arr, key) =>
  arr.length
    ? (
        arr.reduce((total, item) => total + Number(item[key] || 0), 0) /
        arr.length
      ).toFixed(1)
    : "-";

export default function App() {
  const [jenis, setJenis] = useState("Robusta");
  const [data, setData] = useState([]);
  const [online, setOnline] = useState(false);
  const [running, setRunning] = useState(true);
  const [sumber, setSumber] = useState("backend");
  const fileRef = useRef(null);

  useEffect(() => {
    const checkBackend = () => {
      fetch(`${API}/api/health`)
        .then((response) => {
          if (!response.ok) throw new Error("Backend offline");
          setOnline(true);
        })
        .catch(() => setOnline(false));
    };

    checkBackend();
    const timer = setInterval(checkBackend, 5000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!running || sumber !== "backend") return;

    let aktif = true;

    const loadData = () => {
      fetch(`${API}/api/samples?jenis=${encodeURIComponent(jenis)}`)
        .then((response) => {
          if (!response.ok) throw new Error("Gagal mengambil data");
          return response.json();
        })
        .then((hasil) => {
          if (aktif && Array.isArray(hasil)) setData(hasil);
        })
        .catch(() => {
          if (aktif) setData((sebelumnya) => sebelumnya);
        });
    };

    loadData();
    const timer = setInterval(loadData, 5000);

    return () => {
      aktif = false;
      clearInterval(timer);
    };
  }, [jenis, running, sumber]);

  const uploadCSV = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const text = String(reader.result || "").replace(/^\uFEFF/, "");
        const lines = text.trim().split(/\r?\n/);

        if (lines.length < 2) {
          throw new Error("File CSV tidak memiliki data.");
        }

        const delimiter = lines[0].includes(";") ? ";" : ",";
        const headers = lines[0]
          .split(delimiter)
          .map((value) => value.trim().toLowerCase());

        const waktuIndex = headers.indexOf("waktu");
        const tempIndex = headers.indexOf("temp");
        const humIndex = headers.indexOf("hum");

        if (tempIndex < 0 || humIndex < 0) {
          throw new Error(
            "Kolom CSV harus memiliki header temp dan hum."
          );
        }

        const hasil = lines.slice(1).filter(Boolean).map((line) => {
          const values = line.split(delimiter).map((value) =>
            value.trim().replace(/^"|"$/g, "")
          );

          return {
            waktu: waktuIndex >= 0
              ? values[waktuIndex]
              : `Data ${values[tempIndex]}`,
            temp: Number(values[tempIndex]),
            hum: Number(values[humIndex]),
          };
        });

        if (
          !hasil.length ||
          hasil.some(
            (item) =>
              !Number.isFinite(item.temp) ||
              !Number.isFinite(item.hum)
          )
        ) {
          throw new Error("Data suhu atau kelembapan tidak valid.");
        }

        setRunning(false);
        setData(hasil);
        setSumber("csv");
      } catch (error) {
        window.alert(error.message || "Gagal membaca file CSV.");
      } finally {
        event.target.value = "";
      }
    };

    reader.onerror = () => {
      window.alert("File CSV gagal dibaca.");
      event.target.value = "";
    };

    reader.readAsText(file);
  };

  const kembaliKeBackend = () => {
    setSumber("backend");
    setRunning(true);
  };

  return (
    <main className="dashboard">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">E</div>
          <div>
            <h1>E-Nose Coffee</h1>
            <p>Dashboard Monitoring</p>
          </div>
        </div>

        <div className="header-controls">
          <span className={`badge ${online ? "online" : "offline"}`}>
            <span className="status-dot" />
            Backend {online ? "Online" : "Offline"}
          </span>

          <select
            className="coffee-select"
            value={jenis}
            onChange={(event) => {
              setJenis(event.target.value);
              setSumber("backend");
              setRunning(true);
            }}
            aria-label="Pilih jenis kopi"
          >
            <option value="Robusta">Robusta</option>
            <option value="Arabica">Arabica</option>
          </select>
        </div>
      </header>

      <section className="welcome">
        <div>
          <p className="eyebrow">COFFEE SENSOR MONITORING</p>
          <h2>Monitoring Kualitas Kopi</h2>
          <p className="subtitle">
            Pantau suhu dan kelembapan dalam satu tampilan.
          </p>
        </div>
        <span className="sample-count">
          {data.length} data sampling
        </span>
      </section>

      <section className="sensor-grid">
        <article className="sensor-card temperature">
          <div className="sensor-heading">
            <div className="sensor-icon">°C</div>
            <span className="sensor-label">TEMPERATURE</span>
          </div>
          <div className="sensor-value">
            {rata(data, "temp")}
            <span>°C</span>
          </div>
          <p className="sensor-description">Rata-rata suhu sensor</p>
        </article>

        <article className="sensor-card humidity">
          <div className="sensor-heading">
            <div className="sensor-icon">%</div>
            <span className="sensor-label">HUMIDITY</span>
          </div>
          <div className="sensor-value">
            {rata(data, "hum")}
            <span>%</span>
          </div>
          <p className="sensor-description">
            Rata-rata kelembapan sensor
          </p>
        </article>
      </section>

      <section className="chart-box">
        <div className="section-heading">
          <div>
            <h3>Grafik Sensor</h3>
            <p>Perbandingan suhu dan kelembapan</p>
          </div>
          <span className="chart-tag">
            {sumber === "csv" ? "Data CSV" : jenis}
          </span>
        </div>

        <div className="chart-area">
          {data.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data}
                margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  stroke="#E7EAF0"
                  strokeDasharray="4 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="waktu"
                  tick={{ fill: "#7B8494", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#7B8494", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={42}
                />
                <Tooltip />
                <Legend verticalAlign="bottom" height={32} />
                <Line
                  type="monotone"
                  dataKey="temp"
                  name="Suhu (°C)"
                  stroke="#D97732"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="hum"
                  name="Kelembapan (%)"
                  stroke="#3185C5"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-chart">
              <span>⌁</span>
              <h4>Belum ada data sensor</h4>
              <p>Data akan ditampilkan ketika tersedia.</p>
            </div>
          )}
        </div>
      </section>

      <section className="control-box">
        <div className="control-info">
          <h3>Kontrol Sampling</h3>
          <p>
            {sumber === "csv"
              ? "Menampilkan data dari file CSV."
              : running
                ? "Pembaruan tampilan setiap 5 detik."
                : "Pembaruan tampilan sedang dijeda."}
          </p>
        </div>

        <div className="control-actions">
          <button
            className={`action-btn run-btn ${running && sumber === "backend" ? "selected" : ""}`}
            onClick={kembaliKeBackend}
          >
            <span>▶</span> Running
          </button>

          <button
            className={`action-btn hold-btn ${!running && sumber === "backend" ? "selected" : ""}`}
            onClick={() => {
              setSumber("backend");
              setRunning(false);
            }}
          >
            <span>Ⅱ</span> Hold
          </button>

          <button
            className="action-btn upload-btn"
            onClick={() => fileRef.current?.click()}
          >
            <span>↑</span> Upload CSV
          </button>

          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={uploadCSV}
          />
        </div>
      </section>

      <footer className="dashboard-footer">
        <span>E-Nose Coffee Monitoring System</span>
        <span>Rust Backend · React</span>
      </footer>
    </main>
  );
}
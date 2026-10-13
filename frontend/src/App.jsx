import { useState, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import "./App.css";

const API = import.meta.env.VITE_API_URL;

const rata = (arr, k) =>
  arr.length ? (arr.reduce((a, b) => a + b[k], 0) / arr.length).toFixed(1) : "-";

export default function App() {
  const [jenis, setJenis] = useState("Robusta");
  const [data, setData] = useState([]);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    fetch(`${API}/api/health`)
      .then(() => setOnline(true))
      .catch(() => setOnline(false));
  }, []);

  useEffect(() => {
    fetch(`${API}/api/samples?jenis=${jenis}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData([]));
  }, [jenis]);

  return (
    <div className="container">
      <h1>E-Nose Coffee Dashboard</h1>
      <p>Rust Backend → React</p>
      <span className="badge">
        Backend: {online ? "Online 🟢" : "Offline 🔴"}
      </span>

      <div>
        <select value={jenis} onChange={(e) => setJenis(e.target.value)}>
          <option>Robusta</option>
          <option>Arabica</option>
        </select>
      </div>

      <div className="cards">
        <div className="card"><span>SAMPLING</span><h2>{data.length}</h2></div>
        <div className="card"><span>TEMP AVG (°C)</span><h2>{rata(data, "temp")}</h2></div>
        <div className="card"><span>HUMIDITY AVG (%)</span><h2>{rata(data, "hum")}</h2></div>
      </div>

      <div className="chart-box">
        <h3>Grafik Sensor</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="waktu" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="temp" stroke="#d35400" name="Suhu (°C)" />
            <Line type="monotone" dataKey="hum" stroke="#2980b9" name="Kelembapan (%)" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
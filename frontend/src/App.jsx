
import { useState } from "react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import "./App.css";

// ======================================================
// DATASET D2
// ======================================================

const d2Summary = [
  {
    label: "Total Samples",
    value: "13,910",
    detail: "Measurement records",
    icon: "▦",
    color: "blue",
  },
  {
    label: "Measurement Batches",
    value: "10",
    detail: "Recorded batches",
    icon: "◫",
    color: "purple",
  },
  {
    label: "Gas Classes",
    value: "06",
    detail: "Target gas categories",
    icon: "◈",
    color: "orange",
  },
  {
    label: "Sensor Features",
    value: "128",
    detail: "Response features",
    icon: "⌁",
    color: "green",
  },
];

const gasClasses = [
  "Ethanol",
  "Ethylene",
  "Ammonia",
  "Acetaldehyde",
  "Acetone",
  "Toluene",
];

const pcaData = [
  { component: "PC1", variance: 53.515 },
  { component: "PC2", variance: 15.040 },
];

const driftData = [
  { feature: "Feature 36", score: 0.6600 },
  { feature: "Feature 104", score: 0.6570 },
  { feature: "Feature 109", score: 0.6463 },
  { feature: "Feature 44", score: 0.6428 },
  { feature: "Feature 101", score: 0.6412 },
  { feature: "Feature 1", score: 0.6322 },
  { feature: "Feature 112", score: 0.6190 },
  { feature: "Feature 6", score: 0.6081 },
  { feature: "Feature 3", score: 0.6041 },
  { feature: "Feature 7", score: 0.6034 },
];

// ======================================================
// NAVIGATION
// ======================================================

const navigation = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "devices", label: "Device Monitoring", icon: "◉" },
  { id: "inference", label: "Inference Monitoring", icon: "⌁" },
  { id: "ota", label: "Firmware & OTA", icon: "⇧" },
  { id: "reception", label: "Data Reception", icon: "⇄" },
  { id: "health", label: "System Health", icon: "♡" },
  { id: "alarms", label: "Alarm & Reporting", icon: "⚑" },
  { id: "analytics", label: "Analytics", icon: "▥" },
];

// ======================================================
// REUSABLE COMPONENTS
// ======================================================

function Sidebar({ activePage, setActivePage }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-logo">GS</div>
        <div>
          <h2>Gas Analytics</h2>
          <p>Electronic Nose System</p>
        </div>
      </div>

      <div className="sidebar-label">MAIN PLATFORM</div>

      <nav className="sidebar-nav">
        {navigation.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActivePage(item.id)}
            className={`nav-item ${
              activePage === item.id ? "active" : ""
            }`}
            style={{
              width: "100%",
              border: "none",
              textAlign: "left",
              cursor: "pointer",
              fontFamily: "inherit",
              background:
                activePage === item.id ? undefined : "transparent",
            }}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-status">
          <span className="live-dot" />
          <div>
            <strong>Platform Ready</strong>
            <small>Electronic Nose System</small>
          </div>
        </div>

        <div className="sidebar-version">
          GAS SENSOR ANALYTICS · V1.0
        </div>
      </div>
    </aside>
  );
}

function SummaryCard({ item }) {
  return (
    <article className="summary-card">
      <div className="summary-top">
        <span className="summary-label">{item.label}</span>
        <div className={`summary-icon ${item.color}`}>
          {item.icon}
        </div>
      </div>

      <h3>{item.value}</h3>
      <p>{item.detail}</p>
    </article>
  );
}

function PageHeading({ eyebrow, title, description }) {
  return (
    <div className="section-title" style={{ marginBottom: 25 }}>
      <div>
        <span className="section-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

function StatusBadge({ children, type = "neutral" }) {
  const styles = {
    neutral: {
      background: "#F0F3F7",
      color: "#64748B",
    },
    success: {
      background: "#E8F7EF",
      color: "#16834A",
    },
    warning: {
      background: "#FFF5DF",
      color: "#B7791F",
    },
    danger: {
      background: "#FDECEC",
      color: "#C24141",
    },
    info: {
      background: "#EAF2FF",
      color: "#3478C9",
    },
  };

  return (
    <span
      style={{
        ...styles[type],
        padding: "6px 11px",
        borderRadius: 20,
        fontSize: 11,
        fontWeight: 700,
        display: "inline-block",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

function MetricCard({ label, value, detail, icon }) {
  return (
    <div className="summary-card">
      <div className="summary-top">
        <span className="summary-label">{label}</span>
        <div className="summary-icon blue">{icon}</div>
      </div>
      <h3>{value}</h3>
      <p>{detail}</p>
    </div>
  );
}

function InfoPanel({ title, description, children }) {
  return (
    <section
      className="chart-card"
      style={{ marginBottom: 22, minWidth: 0 }}
    >
      <div className="chart-header">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function EmptyState({ title, description }) {
  return (
    <div
      style={{
        padding: "35px 20px",
        textAlign: "center",
        background: "#F8FAFC",
        borderRadius: 12,
        border: "1px dashed #D8E0EA",
        marginTop: 15,
      }}
    >
      <div style={{ fontSize: 30, marginBottom: 10 }}>◌</div>
      <h3 style={{ color: "#34445A", marginBottom: 8 }}>
        {title}
      </h3>
      <p style={{ color: "#8290A2", fontSize: 13 }}>
        {description}
      </p>
    </div>
  );
}

function DataTable({ columns, rows }) {
  return (
    <div style={{ overflowX: "auto", marginTop: 15 }}>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 13,
          textAlign: "left",
        }}
      >
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                style={{
                  padding: "13px 14px",
                  color: "#8290A2",
                  background: "#F7F9FC",
                  fontWeight: 600,
                  borderBottom: "1px solid #E9EEF4",
                  whiteSpace: "nowrap",
                }}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                style={{
                  padding: 25,
                  textAlign: "center",
                  color: "#8290A2",
                }}
              >
                Belum ada data tersedia.
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={index}>
                {row.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    style={{
                      padding: "14px",
                      color: "#526176",
                      borderBottom: "1px solid #EDF1F5",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function ConnectionNotice() {
  return (
    <div
      style={{
        background: "#FFF8E8",
        border: "1px solid #F3E2B8",
        borderRadius: 10,
        padding: "13px 16px",
        color: "#8B691D",
        fontSize: 12,
        marginBottom: 22,
      }}
    >
      <strong>Informasi:</strong> Tampilan modul sudah disiapkan.
      Data perangkat dan monitoring real-time belum terhubung ke
      sumber backend masing-masing.
    </div>
  );
}

// ======================================================
// OVERVIEW PAGE
// ======================================================

function OverviewPage({ setActivePage }) {
  return (
    <>
      <section className="hero-section">
        <div>
          <div className="hero-eyebrow">
            ELECTRONIC NOSE MONITORING PLATFORM
          </div>

          <h2>Gas Sensor Monitoring System</h2>

          <p>
            Integrated platform for device monitoring, gas inference,
            firmware management, data reception, and sensor analytics.
          </p>

          <div className="hero-meta">
            <span>● Device Monitoring</span>
            <span>● Firmware OTA</span>
            <span>● Gas Analytics</span>
          </div>
        </div>

        <div className="hero-decoration">
          <div className="hero-circle circle-one" />
          <div className="hero-circle circle-two" />
          <div className="hero-symbol">⌁</div>
        </div>
      </section>

      <div className="summary-grid">
        <MetricCard
          label="Registered Devices"
          value="—"
          detail="Awaiting device connection"
          icon="◉"
        />
        <MetricCard
          label="Active Inferences"
          value="—"
          detail="Inference service not connected"
          icon="⌁"
        />
        <MetricCard
          label="OTA Campaigns"
          value="—"
          detail="OTA service not connected"
          icon="⇧"
        />
        <MetricCard
          label="Active Alarms"
          value="—"
          detail="Alarm service not connected"
          icon="⚑"
        />
      </div>

      <section className="section-block">
        <PageHeading
          eyebrow="PLATFORM MODULES"
          title="System Overview"
          description="Access the main modules of the Electronic Nose Monitoring Platform."
        />

        <div className="gas-grid">
          {navigation.slice(1).map((item) => (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className="gas-item"
              style={{
                border: "none",
                textAlign: "left",
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              <div className="gas-number">{item.icon}</div>
              <span>{item.label}</span>
              <span className="gas-arrow">↗</span>
            </button>
          ))}
        </div>
      </section>

      <section className="section-block">
        <PageHeading
          eyebrow="DATASET D2"
          title="Gas Sensor Analytics"
          description="Explore the available sensor dataset and analytical results."
        />

        <div className="summary-grid">
          {d2Summary.map((item) => (
            <SummaryCard item={item} key={item.label} />
          ))}
        </div>

        <button
          onClick={() => setActivePage("analytics")}
          style={primaryButton}
        >
          Open Gas Sensor Analytics →
        </button>
      </section>
    </>
  );
}

// ======================================================
// D1 - DEVICE MONITORING
// ======================================================

function DevicePage() {
  return (
    <>
      <PageHeading
        eyebrow="D1 · DEVICE MANAGEMENT"
        title="Device Monitoring"
        description="Monitor registered electronic nose devices, connectivity, and firmware versions."
      />

      <ConnectionNotice />

      <div className="summary-grid">
        <MetricCard label="Total Devices" value="—" detail="Registered devices" icon="◉" />
        <MetricCard label="Online Devices" value="—" detail="Connected devices" icon="●" />
        <MetricCard label="Offline Devices" value="—" detail="Disconnected devices" icon="○" />
        <MetricCard label="Firmware Versions" value="—" detail="Installed versions" icon="⇧" />
      </div>

      <InfoPanel
        title="Registered Devices"
        description="Device identity, connection status, and firmware information."
      >
        <DataTable
          columns={[
            "Device ID",
            "Device Name",
            "Connection",
            "Firmware Version",
            "Last Seen",
          ]}
          rows={[]}
        />
        <EmptyState
          title="No device registered"
          description="Device information will appear here after the device registry is connected."
        />
      </InfoPanel>
    </>
  );
}

// ======================================================
// D2 - INFERENCE MONITORING
// ======================================================

function InferencePage() {
  return (
    <>
      <PageHeading
        eyebrow="D2 · GAS CLASSIFICATION"
        title="Inference Monitoring"
        description="Monitor gas classification results generated by the inference system."
      />

      <ConnectionNotice />

      <div className="summary-grid">
        <MetricCard label="Total Inferences" value="—" detail="Classification records" icon="⌁" />
        <MetricCard label="Latest Prediction" value="—" detail="Most recent gas class" icon="◈" />
        <MetricCard label="Average Confidence" value="—" detail="Model confidence score" icon="%" />
        <MetricCard label="Inference Errors" value="—" detail="Failed predictions" icon="!" />
      </div>

      <InfoPanel
        title="Inference History"
        description="History of gas classification and prediction results."
      >
        <DataTable
          columns={[
            "Timestamp",
            "Device ID",
            "Predicted Gas",
            "Confidence",
            "Status",
          ]}
          rows={[]}
        />
        <EmptyState
          title="No inference history"
          description="Prediction records will be displayed when the inference API is connected."
        />
      </InfoPanel>
    </>
  );
}

// ======================================================
// D3 - FIRMWARE & OTA
// ======================================================

function OTAPage() {
  return (
    <>
      <PageHeading
        eyebrow="D3 · FIRMWARE MANAGEMENT"
        title="Firmware & OTA"
        description="Manage firmware versions, distribute update packages, and monitor OTA campaigns."
      />

      <ConnectionNotice />

      <div className="summary-grid">
        <MetricCard label="Firmware Packages" value="—" detail="Registered firmware files" icon="▤" />
        <MetricCard label="Active Campaigns" value="—" detail="Ongoing OTA campaigns" icon="⇧" />
        <MetricCard label="Successful Updates" value="—" detail="Completed installations" icon="✓" />
        <MetricCard label="Failed Updates" value="—" detail="Unsuccessful installations" icon="!" />
      </div>

      <InfoPanel
        title="Firmware Registry"
        description="List of firmware packages available for device updates."
      >
        <DataTable
          columns={[
            "Firmware ID",
            "Version",
            "File Name",
            "Release Date",
            "Status",
          ]}
          rows={[]}
        />
        <EmptyState
          title="No firmware package"
          description="Firmware registry will be populated after firmware storage and registry services are connected."
        />
      </InfoPanel>

      <InfoPanel
        title="OTA Campaign Monitoring"
        description="Monitor firmware distribution and update progress across devices."
      >
        <DataTable
          columns={[
            "Campaign ID",
            "Firmware Version",
            "Target Devices",
            "Progress",
            "Status",
          ]}
          rows={[]}
        />
        <EmptyState
          title="No active OTA campaign"
          description="OTA campaign information will appear here when the OTA service is available."
        />
      </InfoPanel>

      <InfoPanel
        title="OTA Update Process"
        description="Overview of the firmware update workflow."
      >
        <div className="gas-grid">
          {[
            ["01", "Firmware Registry"],
            ["02", "Package Distribution"],
            ["03", "Device Download"],
            ["04", "Firmware Installation"],
            ["05", "Update Verification"],
          ].map(([number, label]) => (
            <div className="gas-item" key={number}>
              <div className="gas-number">{number}</div>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </InfoPanel>
    </>
  );
}

// ======================================================
// D4 - DATA RECEPTION
// ======================================================

function ReceptionPage() {
  return (
    <>
      <PageHeading
        eyebrow="D4 · COMMUNICATION MONITORING"
        title="Data Reception Monitoring"
        description="Monitor incoming sensor messages, message validation, and data reception quality."
      />

      <ConnectionNotice />

      <div className="summary-grid">
        <MetricCard label="Messages Received" value="—" detail="Incoming MQTT messages" icon="⇄" />
        <MetricCard label="Valid Messages" value="—" detail="Successfully validated" icon="✓" />
        <MetricCard label="Invalid Messages" value="—" detail="Rejected messages" icon="!" />
        <MetricCard label="Reception Rate" value="—" detail="Message reception rate" icon="%" />
      </div>

      <InfoPanel
        title="Data Reception Status"
        description="Incoming data and message validation monitoring."
      >
        <DataTable
          columns={[
            "Timestamp",
            "Device ID",
            "MQTT Topic",
            "Validation",
            "Reception Status",
          ]}
          rows={[]}
        />
        <EmptyState
          title="No incoming data"
          description="Incoming MQTT messages will be displayed after the reception monitoring service is connected."
        />
      </InfoPanel>

      <InfoPanel
        title="Message Validation"
        description="Validation status of received sensor payloads."
      >
        <div className="gas-grid">
          {[
            ["01", "Payload Format"],
            ["02", "Device Identity"],
            ["03", "Required Fields"],
            ["04", "Data Type"],
          ].map(([number, label]) => (
            <div className="gas-item" key={number}>
              <div className="gas-number">{number}</div>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </InfoPanel>
    </>
  );
}

// ======================================================
// D5 - SYSTEM HEALTH
// ======================================================

function HealthPage() {
  return (
    <>
      <PageHeading
        eyebrow="D5 · SYSTEM PERFORMANCE"
        title="System Health"
        description="Monitor the operational condition of the platform, communication services, and system components."
      />

      <ConnectionNotice />

      <div className="summary-grid">
        <MetricCard label="Backend API" value="—" detail="API availability" icon="⌘" />
        <MetricCard label="MQTT Broker" value="—" detail="Broker connectivity" icon="⇄" />
        <MetricCard label="Database" value="—" detail="Database availability" icon="▤" />
        <MetricCard label="System Uptime" value="—" detail="Platform operating time" icon="◷" />
      </div>

      <InfoPanel
        title="Service Health Status"
        description="Availability of the main platform services."
      >
        <DataTable
          columns={[
            "Service",
            "Description",
            "Status",
            "Last Checked",
          ]}
          rows={[
            [
              "Backend API",
              "REST API service",
              <StatusBadge type="neutral">Not connected</StatusBadge>,
              "—",
            ],
            [
              "MQTT Broker",
              "Message communication",
              <StatusBadge type="neutral">Not connected</StatusBadge>,
              "—",
            ],
            [
              "Database",
              "Data storage service",
              <StatusBadge type="neutral">Not connected</StatusBadge>,
              "—",
            ],
          ]}
        />
      </InfoPanel>

      <InfoPanel
        title="Communication Monitoring"
        description="Network and message communication performance."
      >
        <EmptyState
          title="No communication metrics"
          description="Latency, message throughput, and connection stability will be displayed after monitoring integration."
        />
      </InfoPanel>
    </>
  );
}

// ======================================================
// D6 - ALARM & REPORTING
// ======================================================

function AlarmPage() {
  return (
    <>
      <PageHeading
        eyebrow="D6 · EVENT MANAGEMENT"
        title="Alarm & Reporting"
        description="Monitor active system alarms, review event history, and manage operational reports."
      />

      <ConnectionNotice />

      <div className="summary-grid">
        <MetricCard label="Active Alarms" value="—" detail="Current alarm events" icon="⚑" />
        <MetricCard label="Critical Alarms" value="—" detail="Critical system events" icon="!" />
        <MetricCard label="Resolved Alarms" value="—" detail="Resolved event records" icon="✓" />
        <MetricCard label="Generated Reports" value="—" detail="Available reports" icon="▤" />
      </div>

      <InfoPanel
        title="Active Alarms"
        description="Current alarms requiring attention."
      >
        <DataTable
          columns={[
            "Timestamp",
            "Alarm ID",
            "Source",
            "Description",
            "Severity",
            "Status",
          ]}
          rows={[]}
        />
        <EmptyState
          title="No active alarms"
          description="Active alarms will be displayed when the alarm monitoring service is connected."
        />
      </InfoPanel>

      <InfoPanel
        title="Alarm History"
        description="Historical records of system warnings and events."
      >
        <DataTable
          columns={[
            "Timestamp",
            "Event",
            "Severity",
            "Description",
            "Resolution",
          ]}
          rows={[]}
        />
      </InfoPanel>

      <InfoPanel
        title="System Reporting"
        description="Reporting module for monitoring and operational records."
      >
        <EmptyState
          title="Reports not available"
          description="Report generation will be enabled after the reporting service is implemented."
        />
      </InfoPanel>
    </>
  );
}

// ======================================================
// ANALYTICS PAGE
// ======================================================

function AnalyticsPage() {
  return (
    <>
      <section className="hero-section">
        <div>
          <div className="hero-eyebrow">
            SCIENTIFIC DATA ANALYTICS
          </div>

          <h2>Gas Sensor Drift Analysis</h2>

          <p>
            Explore sensor response characteristics, dimensional
            reduction, and variations across measurement batches.
          </p>

          <div className="hero-meta">
            <span>● Electronic Nose</span>
            <span>● PCA Analysis</span>
            <span>● Batch Variation</span>
          </div>
        </div>

        <div className="hero-decoration">
          <div className="hero-circle circle-one" />
          <div className="hero-circle circle-two" />
          <div className="hero-symbol">⌁</div>
        </div>
      </section>

      <section className="summary-grid">
        {d2Summary.map((item) => (
          <SummaryCard item={item} key={item.label} />
        ))}
      </section>

      <section className="section-block">
        <PageHeading
          eyebrow="DATA OVERVIEW"
          title="Gas Classification"
          description="Target gas categories included in Dataset D2."
        />

        <div className="gas-grid">
          {gasClasses.map((gas, index) => (
            <div className="gas-item" key={gas}>
              <div className="gas-number">
                {String(index + 1).padStart(2, "0")}
              </div>
              <span>{gas}</span>
              <span className="gas-arrow">↗</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section-block">
        <PageHeading
          eyebrow="ANALYTICAL RESULTS"
          title="Sensor Analysis"
          description="Principal component variance and sensor response variation across batches."
        />

        <div className="chart-grid">
          <article className="chart-card">
            <div className="chart-header">
              <div>
                <h3>PCA Explained Variance</h3>
                <p>Variance contribution of principal components.</p>
              </div>
              <span className="chart-icon">◉</span>
            </div>

            <div className="chart-area">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={pcaData}
                  margin={{
                    top: 20,
                    right: 15,
                    left: -15,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid
                    stroke="#E9EEF4"
                    strokeDasharray="4 5"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="component"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8290A2", fontSize: 12 }}
                  />

                  <YAxis
                    domain={[0, 60]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8290A2", fontSize: 11 }}
                    tickFormatter={(value) => `${value}%`}
                  />

                  <Tooltip
                    cursor={{ fill: "#F3F6FA" }}
                    formatter={(value) => [
                      `${Number(value).toFixed(3)}%`,
                      "Explained Variance",
                    ]}
                  />

                  <Bar
                    dataKey="variance"
                    fill="#3478C9"
                    radius={[7, 7, 0, 0]}
                    barSize={55}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-insight">
              <div>
                <span className="insight-label">
                  Cumulative explained variance
                </span>
                <strong>68.56%</strong>
              </div>
              <span className="insight-indicator">PC1 + PC2</span>
            </div>
          </article>

          <article className="chart-card">
            <div className="chart-header">
              <div>
                <h3>Top 10 Drifting Features</h3>
                <p>Highest sensor response variation scores.</p>
              </div>
              <span className="chart-icon">⌁</span>
            </div>

            <div className="chart-area drift-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={driftData}
                  layout="vertical"
                  margin={{
                    top: 5,
                    right: 20,
                    left: 10,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid
                    stroke="#E9EEF4"
                    strokeDasharray="4 5"
                    horizontal={false}
                  />

                  <XAxis
                    type="number"
                    domain={[0, 0.7]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8290A2", fontSize: 10 }}
                  />

                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={83}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#65758B", fontSize: 10 }}
                  />

                  <Tooltip
                    cursor={{ fill: "#F3F6FA" }}
                    formatter={(value) => [
                      Number(value).toFixed(4),
                      "Variation Score",
                    ]}
                  />

                  <Bar
                    dataKey="score"
                    fill="#16A6A0"
                    radius={[0, 5, 5, 0]}
                    barSize={14}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-insight">
              <div>
                <span className="insight-label">
                  Highest variation score
                </span>
                <strong>0.6600</strong>
              </div>
              <span className="insight-indicator teal">
                Feature 36
              </span>
            </div>
          </article>
        </div>
      </section>

      <section className="interpretation-card">
        <div className="interpretation-icon">i</div>
        <div>
          <h3>Analysis Interpretation</h3>
          <p>
            The first two principal components explain 68.56% of
            the total variance in the dataset. Meanwhile, the
            highest variation score is observed in Feature 36.
            These results indicate differences in sensor response
            across batches, but do not independently establish
            sensor drift without considering gas class and
            concentration effects.
          </p>
        </div>
      </section>
    </>
  );
}

// ======================================================
// BUTTON STYLE
// ======================================================

const primaryButton = {
  background: "#3478C9",
  color: "#FFFFFF",
  border: "none",
  borderRadius: 9,
  padding: "12px 18px",
  marginTop: 18,
  cursor: "pointer",
  fontWeight: 600,
  fontSize: 13,
};

// ======================================================
// MAIN APP
// ======================================================

function App() {
  const [activePage, setActivePage] = useState("overview");

  const currentPage = navigation.find(
    (item) => item.id === activePage
  );

  function renderPage() {
    switch (activePage) {
      case "devices":
        return <DevicePage />;

      case "inference":
        return <InferencePage />;

      case "ota":
        return <OTAPage />;

      case "reception":
        return <ReceptionPage />;

      case "health":
        return <HealthPage />;

      case "alarms":
        return <AlarmPage />;

      case "analytics":
        return <AnalyticsPage />;

      case "overview":
      default:
        return <OverviewPage setActivePage={setActivePage} />;
    }
  }

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
      />

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="breadcrumb">
              Main Platform <span>/</span>{" "}
              {currentPage?.label || "Overview"}
            </div>

            <h1>{currentPage?.label || "Overview"}</h1>
          </div>

          <div className="topbar-right">
            <div className="dataset-indicator">
              <span className="dataset-dot" />
              Electronic Nose
            </div>

            <div className="profile-avatar">GA</div>
          </div>
        </header>

        <div className="page-content">
          {renderPage()}

          <footer className="page-footer">
            <span>Gas Sensor Monitoring Platform</span>
            <span>Electronic Nose Research Dashboard · V1.0</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default App;

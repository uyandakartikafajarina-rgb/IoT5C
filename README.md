# Gas Sensor Array Drift Analysis Dashboard

**IoT5C – Gas Sensor Array Data Processing and Monitoring Platform**

A web-based dashboard development project for processing, analyzing, visualizing, and monitoring gas sensor array data. This project is developed as part of an academic assignment at Institut Teknologi Sepuluh Nopember (ITS).

---

## 1. Project Overview
The **Gas Sensor Array Drift Analysis Dashboard** is a web-based platform developed to support the processing, analysis, visualization, and monitoring of gas sensor array data. This project uses the **Gas Sensor Array Drift Dataset at Different Concentrations (Dataset D2)** from the UCI Machine Learning Repository. The dataset contains measurements from a gas sensor array and represents different gas classes and sensor conditions over multiple batches. The platform is designed to support data communication through MQTT, backend data ingestion, database storage, and interactive data visualization. The project is developed as part of the IoT5C academic assignment.

## 2. Project Objectives
The main objectives of this project are:
- Develop a web-based dashboard for gas sensor array data monitoring and visualization.
- Support the integration of gas sensor data through MQTT communication.
- Develop a backend service for message ingestion, validation, and data processing.
- Implement database storage for incoming messages and relevant information.
- Provide visualizations to support gas data analysis and monitoring.
- Support the analysis of sensor behavior and drift across different measurement batches.

## 3. Dataset Overview
**Dataset Name:** Gas Sensor Array Drift Dataset at Different Concentrations (D2)
**Source:** UCI Machine Learning Repository
**DOI:** [10.24432/C5MK6M](https://doi.org/10.24432/C5MK6M)

Dataset characteristics:

| Attribute | Description |
|---|---|
| Dataset | Gas Sensor Array Drift Dataset |
| Dataset Code | D2 |
| Number of Instances | 13,910 |
| Number of Sensors | 16 |
| Number of Features | 128 |
| Number of Gas Classes | 6 |
| Number of Batches | 10 |
| Data Format | LIBSVM |

**Gas Classes:**
- Ethanol
- Ethylene
- Ammonia
- Acetaldehyde
- Acetone
- Toluene

The dataset is used as the basis for gas sensor data processing and analysis, including the study of sensor drift.

## 4. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React |
| Frontend Build Tool | Vite |
| Backend | Rust |
| Backend Framework | Axum |
| Communication Protocol | MQTT |
| MQTT Broker | Mosquitto |
| Database | SQLite |
| Data Format | CSV / JSON |

## 5. System Architecture
The planned system architecture consists of the following components:
1. **Data Source / Publisher** – Provides gas sensor data or inference messages for transmission.
2. **MQTT Broker** – Handles message communication between the publisher and backend.
3. **Backend Service** – Receives, validates, and processes incoming MQTT messages.
4. **Database** – Stores relevant telemetry and processed information.
5. **Frontend Dashboard** – Displays monitoring information, data visualization, and analysis results.

### General Data Flow

Data Source / Publisher → MQTT Broker → Backend Service → Database → Web Dashboard
The architecture and data flow may be updated as the system development progresses.
*Project progress will be updated periodically according to the development milestones.*

## 6. Installation and Development
### Prerequisites
Make sure the following software is installed:
- Git
- Node.js and npm
- Rust and Cargo
- Mosquitto MQTT Broker

### Clone Repository
Clone this repository to your local computer:
```bash
https://github.com/uyandakartikafajarina-rgb/gas-sensor-array-drift-dashboard.git
cd gas-sensor-array-drift-dashboard
```
Replace `USERNAME` with the corresponding GitHub username.

### Frontend Setup
Navigate to the frontend directory:
```bash
cd frontend
npm install
npm run dev
```
The frontend development server can be accessed at:
```text
http://localhost:5173
```

### Backend Setup
Open another terminal and navigate to the backend directory:

```bash
cd backend
cargo run
```

The backend service is configured to run on the port specified by its environment configuration.
### MQTT Broker
The project uses Mosquitto as the MQTT broker.
The broker is responsible for receiving and distributing messages between connected MQTT clients.
Broker configuration, authentication, and connection settings will be documented as the integration progresses.

## 7. Project Documentation
Project documentation will be maintained to record the development process, system architecture, implementation, and testing results.

The documentation may include:

### 7.1 System Architecture
System architecture diagrams illustrating the communication flow between the data source, MQTT broker, backend, database, and frontend dashboard.

### 7.2 Dashboard Interface
Screenshots of the dashboard interface, including monitoring pages, data tables, charts, and analysis visualizations.

### 7.3 MQTT Integration
Documentation of MQTT broker configuration, publisher and subscriber communication, and message testing results.

### 7.4 Backend and Database
Documentation of backend implementation, API endpoints, database structure, and data storage testing.

### 7.5 Development and Testing
Records of development milestones, implementation progress, testing results, and identified improvements.
Additional documentation and screenshots will be added progressively as the project develops.

## 8. Development Team
This project is developed by the following team members:
| No. | Name | Student ID | Responsibility |
|---|---|---|---|
| 1 | Aulia Qotrunnada | 2042241031 | Frontend and Backend Development |
| 2 | Vyanda Kartika F. | 2042241030 | MQTT Integration, Data Processing, and Testing |

**Institution:** Institut Teknologi Sepuluh Nopember (ITS)
**Program:** Teknologi Rekayasa Instrumentasi
**Project Group:** IoT5C

---

**Project Status:** Under Development

**Repository:** Gas Sensor Array Drift Analysis Dashboard

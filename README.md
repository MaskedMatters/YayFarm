# 🌾 YayFarm

**YayFarm** is a self-hosted 3D printer farm management dashboard built for organisations running Bambu Lab printers. It provides real-time monitoring, live camera feeds, full printer controls, and AMS filament status — all through a beautiful dark-themed web interface.

> Designed as a self-contained alternative to tools like SimplyPrint, with a focus on LAN-only, privacy-first operation for your organisation.

---

## ✨ Features (v1)

### 🔐 Authentication & Onboarding
- First-run setup wizard — create your admin account and organisation name
- JWT-based login with session persistence
- All users have admin access in v1

### 📊 Dashboard Overview
- At-a-glance stat cards (total printers, printing, idle)
- System log console
- Live printer count reflects real state

### 🖨️ Printer Management
- Add Bambu Lab printers by **IP**, **Serial Number**, and **LAN Access Code**
- Select printer model from a dropdown (P1S, X1C, A1, etc.)
- Delete printers from the fleet
- Persistent storage in MongoDB

### 📡 Bambu Lab LAN Integration (MQTT over TLS)
- Connects to each printer via **MQTT on port 8883** using TLS (no cloud required)
- Authenticates with username `bblp` and the printer's access code
- Subscribes to `device/{serial}/report` for real-time data
- Auto-connects all saved printers on server startup
- Instantly connects when a new printer is added

### ⚡ Real-Time Status (Socket.io)
- Printer status pushed to all connected browser sessions instantly
- Printer cards on the list page show live:
  - Connection state (Offline / Idle / Printing / Paused / Finished / Failed)
  - Print progress bar with percentage
  - Layer count and estimated time remaining
  - Nozzle and bed temperatures

### 🔍 Printer Detail View
Each printer has a dedicated detail page with:
- 🎥 **Live camera feed** — RTSP stream from the printer proxied as MJPEG via ffmpeg
- 📊 **Print progress** — percentage, layer count, file name, time remaining
- 🌡️ **Temperature gauges** — nozzle, bed, and chamber with target indicators
- 💨 **Fan speed bars** — cooling, auxiliary, and chamber fans
- 🕹️ **Manual jog controls** — XY (10mm steps) and Z (1mm steps)
- 💡 **Chamber light toggle** — live state reflected
- 🌡️ **Temperature set controls** — set nozzle and bed targets and send with one click
- 🧵 **AMS panel** — per-tray colour swatches, filament type, remaining %, humidity and temp per unit

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite |
| Backend | Node.js + Express |
| Database | MongoDB (Mongoose) |
| Real-time | Socket.io |
| Printer Protocol | MQTT over TLS (port 8883) |
| Camera | RTSP → MJPEG via ffmpeg |
| Auth | JWT (bcryptjs) |
| Deployment | Docker Compose |

---

## 🚀 Running YayFarm

### Prerequisites
- Docker + Docker Compose
- Bambu Lab printers in **LAN Only Mode**

### Start
```bash
sudo docker compose up --build -d
```

Navigate to **http://localhost:5173** and complete the setup wizard.

### Stop
```bash
sudo docker compose down
```

> To wipe all data (including user accounts and printers), run `sudo docker compose down -v`

---

## 🖨️ Adding Your First Printer

You will need the following from each Bambu Lab printer's settings screen:

| Field | Where to find it |
|---|---|
| **IP Address** | Network settings / router client list |
| **Serial Number** | Shown in printer Settings → Device |
| **Access Code** | Settings → Network → LAN Only Mode |

> ⚠️ **LAN Only Mode must be enabled** on each printer for MQTT to work.

---

## 📁 Project Structure

```
YayFarm/
├── client/                  # React Vite frontend
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Onboarding.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── PrintersPage.jsx
│   │   │   └── PrinterDetail.jsx
│   │   ├── App.jsx
│   │   └── index.css
│   ├── Dockerfile
│   └── vite.config.js
├── server/                  # Express backend
│   ├── models/
│   │   ├── User.js
│   │   ├── Settings.js
│   │   └── Printer.js
│   ├── routes/
│   │   ├── setup.js
│   │   ├── auth.js
│   │   ├── printers.js
│   │   └── printerControl.js
│   ├── services/
│   │   └── bambuService.js  # Core MQTT connection manager
│   ├── middleware/
│   │   └── auth.js
│   ├── server.js
│   └── Dockerfile
├── docker-compose.yml
├── .gitignore
├── .dockerignore
└── README.md
```

---

## 🗺️ Roadmap

### 🔜 Near-Term (v1.x)
- [ ] Network scanner — auto-discover Bambu printers on the local subnet via mDNS/UDP
- [ ] Real logs from MQTT (replace the hardcoded mock logs on the dashboard)
- [ ] Overview dashboard with live data bridged from Socket.io (printing count, active prints)
- [ ] Pause / Resume / Cancel print controls on the detail page
- [ ] User management — create additional users, user roles (admin vs viewer)
- [ ] Organisation settings page (rename org, change passwords)

### 🔧 Medium-Term (v2)
- [ ] **Filament Manager** — track filament spools, brands, weights, and usage across your organisation
- [ ] **File Manager / G-code Upload** — upload `.gcode`/`.3mf` files and send them directly to a printer
- [ ] **Print queue** — queue prints across your fleet
- [ ] Notification system (Discord webhook, email) for print completions, failures, and errors
- [ ] Multi-user access with per-user printer visibility

### 🌟 Long-Term (v3+)
- [ ] **Built-in Slicer** — integrate a slicing backend (OrcaSlicer CLI) so files can be sliced and sent without leaving the app
- [ ] **Print history & analytics** — total print time, filament used per printer, success rate charts
- [ ] **Mobile-friendly responsive layout**
- [ ] Support for non-Bambu printers via Moonraker/Klipper and OctoPrint APIs
- [ ] Multi-site support — manage printer farms across multiple locations
- [ ] Timelapse capture and storage per print

---

## 📜 License

Private / Internal use. Not yet open-source.

# SYNAPTRA · Autonomous Enterprise Operations Control Tower

> **Isaii INNOVEX '26 · Team Rise2Gether**  
> **Repository:** https://github.com/sabaresh-K/SYNAPTRA

**SYNAPTRA** is a full-stack multi-agent enterprise operations control tower that coordinates **Inventory, Suppliers/Procurement, Fleet Transport, Finance, and Production Operations** under a central orchestrator with explainable **Decision Passports**, **Human-in-the-Loop (HITL) approvals**, a **3D Cross-Department Impact Map**, and a **Tamil Nadu & India Route Optimizer Map**.

---

## Core Features

- **6-Agent Autonomous Pipeline + Central Orchestrator**
  - **Inventory Agent:** Checks Bill of Materials (BOM) stock levels, reserves available units, and calculates material shortages.
  - **Procurement Agent:** Scores suppliers across 5 weighted criteria (Price, Lead Time, Reliability, Quality, Availability), excludes missing quotes, and computes purchase allocations.
  - **Transport Agent:** Assigns available fleet vehicles matching required load capacity and estimates transit distance, ETA, and freight cost.
  - **Finance Agent:** Verifies budget headroom and flags quote outliers and overdue/flagged payables.
  - **Operations Agent:** Maps production task dependencies and measures cross-department ripple severity across delayed nodes.
  - **Orchestrator & Decision Passport:** Consolidates trade-offs, What-If Monte Carlo scenarios, risk scoring, and human approval guardrails (`Purchase Value > ₹1,00,000`, `High Risk`, or `Quote Outliers`).

- **Single-Order Re-plan & Side-by-Side Comparison (`Previous Plan vs New Plan`)**
  - Runs **`Re-plan & Compare`** and **`Extend +3d & Re-plan`** strictly on the selected order, showing Before vs After cost, lead time, reliability, and risk deltas.

- **Interactive Visuals**
  - **3D Impact Map (`3D Orbit` ↔ `2D Graph`):** Visualizes connected orders, products, materials, suppliers, departments, and vehicles with interactive orbit controls and delay propagation.
  - **Route Optimizer Map (`Leaflet` + `OpenStreetMap` + `OSRM`):** Compares multi-corridor routes across Tamil Nadu & India highway hubs, highlighting the optimal route against alternatives.
  - **Manual Creation Modals:** Add new **Users (RBAC)**, **Exporters/Companies**, **Suppliers & Quotations**, **Fleet Vehicles**, and **Orders** across views.

- **Ask AI Command Bar (`⌘K`)**
  - Uses **Google Gemini Function Calling** (`gemini-3.5-flash-lite`) with automatic deterministic rule-based fallback over read-only enterprise tools.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, Lucide Icons, Leaflet |
| **Backend API** | Node.js, Express 5, Zod, JWT, bcryptjs |
| **Database** | MongoDB + Mongoose |
| **Quant & ML Sidecar** | Python FastAPI, `statsmodels`, `scikit-learn`, `PuLP`, `NetworkX`, `NumPy` |
| **AI Layer** | Google Gemini API (`gemini-3.5-flash-lite`) + Deterministic Rule Fallback |

---

## Project Structure

    SYNAPTRA/
    ├── client/                     # React + Vite frontend (:5175)
    │   └── src/components/         # Views, 3D visuals, Decision Passport, Impact & Route maps
    ├── server/                     # Express REST API & Orchestrator (:5050)
    │   ├── .env.example            # Environment variable template
    │   └── src/
    │       ├── config/             # MongoDB connection
    │       ├── middleware/         # JWT auth & RBAC permissions
    │       ├── models/             # 22 Mongoose schemas
    │       ├── routes/api.js       # Enterprise API endpoints + /api/chat tools
    │       ├── seed/seedData.js    # Deterministic seed data (seed=42)
    │       └── services/           # Orchestrator, Gemini, Quant client, OSRM routing
    ├── quant/                      # Python FastAPI ML & optimization sidecar (:8010)
    ├── Start-App.bat               # One-click Windows launcher
    └── Stop-App.bat                # One-click Windows process stopper

---

## Prerequisites

Make sure the following are installed on your machine:

- **Node.js** `v18+` and `npm`
- **Python** `3.10+`
- **MongoDB** (local MongoDB Community Server running on `127.0.0.1:27017`, or a MongoDB Atlas connection string)
- **Google Gemini API Key** *(optional — if omitted, the app runs in deterministic Rule-Based Mode)*

---

## Local Setup & Installation

### 1. Clone the Repository

    git clone https://github.com/sabaresh-K/SYNAPTRA.git
    cd SYNAPTRA

### 2. Install Dependencies

**Backend & Frontend:**

    cd server && npm install
    cd ../client && npm install

**Python Quant Sidecar (Windows PowerShell):**

    cd ../quant
    python -m venv .venv
    .\.venv\Scripts\pip install -r requirements.txt

*(On macOS/Linux, install with `./.venv/bin/pip install -r requirements.txt`.)*

### 3. Configure Environment Variables

Create `server/.env` from `server/.env.example`:

**Windows:**

    copy server\.env.example server\.env

**macOS / Linux:**

    cp server/.env.example server/.env

Edit `server/.env`:

    PORT=5050
    MONGODB_URI=mongodb://127.0.0.1:27017/cs01_enterprise_ops
    QUANT_URL=http://127.0.0.1:8010
    JWT_SECRET=change-this-to-a-strong-secret-key
    DEMO_MODE=true
    GEMINI_API_KEY=your-gemini-api-key
    GEMINI_MODEL=gemini-3.5-flash-lite

---

## Running the Application Locally

### Option A: One-Click Launcher (Windows)
Ensure MongoDB is running, then double-click **`Start-App.bat`** in the project folder. It launches all 3 services automatically:
- **Quant FastAPI Sidecar:** `http://127.0.0.1:8010`
- **Express Backend API:** `http://127.0.0.1:5050`
- **Vite React Frontend:** `http://127.0.0.1:5175`

Double-click **`Stop-App.bat`** when finished to stop the servers.

### Option B: Manual Launch (3 Terminals)

1. **Terminal 1 — Start Quant Sidecar (`:8010`):**

       cd quant
       .\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8010

   *(macOS/Linux: `./.venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port 8010`)*

2. **Terminal 2 — Start Express Backend (`:5050`):**

       cd server
       npm start

3. **Terminal 3 — Start React Frontend (`:5175`):**

       cd client
       npm run dev -- --host 127.0.0.1 --port 5175

4. Open **http://127.0.0.1:5175** in your browser and register an account under your desired department role.

*(The database seeds initial catalog, supplier, fleet, and sample order records automatically on first launch when empty. To re-seed manually, run `cd server && npm run seed`.)*

---

## Notes & Limitations

- **Synthetic Data:** Sample orders (`ORD-2026-001` – `ORD-2026-004`), 365-day demand history, and 1,080 delivery records are generated deterministically (`seed=42`) on an empty database for evaluation and demonstration.
- **Simulated Enterprise Execution:** Approvals, re-plans, and purchase recommendations update MongoDB workflow state without executing real external ERP or banking transactions.
- **Graceful Fallbacks:** If `GEMINI_API_KEY` is left blank or the Python Quant service is offline, the server switches automatically to deterministic JS heuristics.

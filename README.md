# CS-01: AI-Powered Autonomous Enterprise Operations

> **Isaii INNOVEX '26 · Team Rise2Gether**  
> **Stack:** MERN (`MongoDB`, `Express.js`, `React + Vite`, `Node.js`) + **RBAC (JWT)** + **Google Gemini API (`gemini-3.5-flash-lite`)** + **Python FastAPI Quant Sidecar** (`statsmodels`, `scikit-learn`, `PuLP`, `NetworkX`, `NumPy`).

---

## Quick Start (3 Commands or Fewer)

1. **Install dependencies (once):**
   ```powershell
   cd server && npm install && cd ..\client && npm install && cd ..\quant && python -m venv .venv && .\.venv\Scripts\pip install -r requirements.txt
   ```
2. **Configure environment (`server\.env`):**
   Copy `server\.env.example` to `server\.env` and add your `GEMINI_API_KEY` (leave blank to run in deterministic Rule-Based Fallback Mode). Ensure local MongoDB is running (`mongodb://127.0.0.1:27017/cs01_enterprise_ops`).
3. **Launch all 3 services (Quant `:8001`, Express `:5000`, React `:5173`):**
   - Terminal 1: `cd quant && .\.venv\Scripts\python -m uvicorn app:app --port 8001`
   - Terminal 2: `cd server && npm start`
   - Terminal 3: `cd client && npm run dev`
   Open **http://localhost:5173**

---

## RBAC Demo Accounts (Password: `rise2gether`)

| Role | Email | Capabilities |
| --- | --- | --- |
| **Manager / Approver** | `manager@rise2gether.ai` | Approve/Reject/Modify POs, view Decision Passports, `⌘K` NL Command Bar |
| **Procurement Officer** | `procurement@rise2gether.ai` | Add Suppliers & Quotes, tune 5-criterion TOPSIS weights |
| **Finance Head** | `finance@rise2gether.ai` | Budget guardrails, Isolation Forest anomalies, high-value approvals |
| **Dept Operator** | `operations@rise2gether.ai` | Add Materials, adjust stock, register Fleet Vehicles, inspect task delays |
| **Demo Operator / Admin** | `admin@rise2gether.ai` | Full access + Inject 3-Day Delay + Toggle LLM Fallback + Reset Demo DB |

---

## Honest Limitations & Synthetic Data Notice

- **Synthetic History:** All 12-month demand series (`demand_history`, 2,190 rows) and 1,080 delivery records (`delivery_history`) are generated deterministically (`seed=42`) for demonstration purposes, not production ERP forecasts.
- **Lightweight Adaptation:** Feedback weight updates adjust procurement scoring weights by bounded `±0.02–0.03` steps rather than full reinforcement learning.
- **Simulated Execution:** Approved purchase orders and dispatches update MongoDB workflow state without issuing real external ERP/payment transactions.

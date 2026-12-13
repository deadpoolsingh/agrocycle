# AgroCycle – Turning Crop Waste into Wealth

A full-stack crop-residue marketplace designed to reduce stubble burning across **Punjab**, **Haryana**, and **Uttar Pradesh** by connecting farmers directly with biomass power plants, CBG digesters, pellet manufacturers, and paper mills.

## Monorepo Structure

```text
agrocycle/
├── backend/    # Node.js + Express + TypeScript + local SQLite (node:sqlite)
└── frontend/   # React + TypeScript + Vite + Tailwind CSS + Leaflet + Recharts
```

## Features

- **12 Seeded Crop-Residue Listings** across Ludhiana, Patiala, Sangrur, Bathinda (Punjab), Karnal, Kurukshetra, Hisar, Sirsa (Haryana), and Meerut, Muzaffarnagar, Saharanpur, Bareilly (Uttar Pradesh).
- **Anti-Overselling Bid Engine**: Bids exceeding available tonnage are rejected; accepting a bid atomically deducts `available_quantity_tonnes` inside a SQLite transaction and rejects unfulfillable pending bids.
- **5-Stage Fulfillment Tracking**: `Bid Accepted` → `Pickup Scheduled` → `Residue Collected` → `Payment Completed` → `Transaction Completed`.
- **Verified Impact Dashboard**: Calculates tonnes diverted, CO₂e prevented, PM2.5 avoided, and farmer earnings (in ₹) strictly from `Transaction Completed` deals.
- **Fire Hotspots Map**: Interactive OpenStreetMap (Leaflet) view with clearly labelled **SIMULATED DATA** markers linked to nearby marketplace listings.
- **One-Click Demo Login & Reset**: Instant login as demo Farmers or Buyers, plus a `POST /api/reset-demo-data` endpoint (and navbar button) to restore the initial state.

## Running Locally

### 1. Backend

```bash
cd backend
npm install
# Optional: copy .env.example to .env (defaults: PORT=4000, DB_PATH=./data/agrocycle.sqlite)
npm run dev
```

The API will start on `http://localhost:4000` (or the `PORT` in your `.env`).

### 2. Frontend

```bash
cd frontend
npm install
# Optional: copy .env.example to .env and set VITE_API_URL=http://localhost:4000
npm run dev
```

Open `http://localhost:5173` in your browser.

## Demo Accounts

All demo accounts share password `demo123` (or use one-click login on `/login`):

| Role | Name | Email | Region |
| :--- | :--- | :--- | :--- |
| Farmer | Gurpreet Singh Gill | `farmer@agrocycle.in` | Ludhiana, Punjab |
| Farmer | Rajeshwar Chaudhary | `rajeshwar@agrocycle.in` | Karnal, Haryana |
| Farmer | Mahendra Pratap Verma | `mahendra@agrocycle.in` | Meerut, Uttar Pradesh |
| Buyer | Ananya Sharma | `buyer@agrocycle.in` | Patiala, Punjab |
| Buyer | Vikramaditya Mehta | `vikram@agrocycle.in` | Panipat, Haryana |

## Key Backend Endpoints

- `GET /api/health`
- `GET /api/auth/demo-users`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/listings`, `GET /api/listings/:id`, `POST /api/listings`, `PATCH /api/listings/:id`, `DELETE /api/listings/:id`
- `GET /api/bids`, `POST /api/bids`, `PATCH /api/bids/:id/accept`, `PATCH /api/bids/:id/reject`
- `GET /api/transactions`, `PATCH /api/transactions/:id/stage`
- `GET /api/impact` (completed transactions only)
- `GET /api/fire-hotspots` (simulated data)
- `POST /api/reset-demo-data`

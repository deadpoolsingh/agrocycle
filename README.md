# AgroCycle – Turning Crop Waste into Wealth

A full-stack crop-residue marketplace designed to reduce stubble burning across **Punjab**, **Haryana**, and **Uttar Pradesh** by connecting farmers directly with biomass power plants, CBG digesters, pellet manufacturers, and paper mills.

## Monorepo Structure

```text
agrocycle/
├── backend/    # Node.js + Express + TypeScript + SQLite (node:sqlite) + Zod + Vitest
└── frontend/   # React + TypeScript + Vite + Tailwind CSS + Leaflet + Recharts
```

## Features

- **Real NASA FIRMS Satellite Fire Data**: `scripts/fetchFires.ts` fetches VIIRS thermal detections across Punjab, Haryana, and Uttar Pradesh (`74,24,85,33`) in 5-day chunks for October–November 2026, filters out low-confidence rows, stores detections in `fire_events`, and maintains an offline backup CSV at `backend/data/firms_fires_backup.csv`.
- **Proximity Linking (Haversine, 10 km)**: Computes `nearby_fire_count` for each listing and displays a **"High fire activity nearby"** badge on affected listings.
- **12 Seeded Crop-Residue Listings** across Punjab, Haryana, and Uttar Pradesh.
- **Anti-Overselling Bid Engine**: Zod-validated bids exceeding available tonnage are rejected; accepting a bid atomically deducts `available_quantity_tonnes` inside a SQLite transaction and auto-rejects unfulfillable pending bids.
- **5-Stage Fulfillment Tracking**: `Bid Accepted` → `Pickup Scheduled` → `Residue Collected` → `Payment Completed` → `Transaction Completed` (backward transitions blocked).
- **Sourced Impact Estimates**: Calculates diverted tonnage, estimated CO₂e prevented (`1.46 t/t`, Gadde et al. 2009 / IPCC), estimated PM2.5 avoided (`8.5 kg/t`, Jain et al. 2014 / TERI), and estimated acres spared (`2.2 t/acre`, CEEW / PAU) strictly from `Transaction Completed` deals. Factors live in `backend/src/config/impactFactors.ts`.
- **Auth & Security**: `POST /api/auth/register` + `POST /api/auth/login` with `bcryptjs` password hashing, HMAC-SHA256 tokens with expiry (`TOKEN_TTL_SECONDS`), `helmet`, `cors` origin allowlist, and `express-rate-limit` on auth endpoints.

## Data Transparency: Real vs. Synthetic

- **Real Data**: NASA FIRMS (VIIRS) satellite fire detections (note: satellites detect all thermal anomalies, not exclusively farm fires) and published emission/yield factor estimates.
- **Synthetic Demo Data**: Seeded farmer/buyer accounts, crop-residue listings, bids, and payment/fulfillment transactions. Use `POST /api/reset-demo-data` (or the navbar button) to restore the initial demo state.

## Running Locally

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # add your FIRMS_MAP_KEY if fetching fresh NASA FIRMS data
npm run fetch-fires    # optional: refreshes fire_events & backup CSV from NASA FIRMS
npm run dev
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:4000
npm run dev
```

### 3. Tests

```bash
cd backend
npm test
```

## Deployment

- **Frontend (Vercel)**: `vercel.json` is configured for SPA rewrites. Set `VITE_API_URL` to your deployed backend URL.
- **Backend (Render / Railway / Fly.io)**: Host with a persistent disk mounted for `DB_PATH` (e.g. `/data/agrocycle.sqlite`) so SQLite persists across restarts. Set `PORT`, `CORS_ORIGIN` (your Vercel URL), `AUTH_SECRET`, and `FIRMS_MAP_KEY`. Build with `npm run build` and start with `npm start`.

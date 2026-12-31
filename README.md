# Rashi Darpan — Vedic & Western Birth Chart

> **राशि दर्पण — वैदिक एवं पाश्चात्य जन्म कुंडली**

An open-source (**AGPL-3.0-or-later**) dual-system Astrology web application powered by pure-Rust Swiss Ephemeris Moshier math, offline timezone resolution, bilingual English (`en`) and Hindi (`hi`) deterministic insights, and custom SVG Kundli & Natal Wheel charts—designed to run at **$0 infrastructure cost**.

## Architecture Overview

```mermaid
flowchart LR
  Browser["React + TS + SVG Charts + i18next"] -->|JSON / gzip| Pres["Presentation (Axum + Compression + CORS)"]
  Pres --> App["Application (Use Cases)"]
  App --> Dom["Domain (Entities, Math, Errors, Ports)"]
  Infra1["swisseph-rs (Moshier)"] -.-> Dom
  Infra2["tzf-rs + jiff (TZDB)"] -.-> Dom
  Infra3["SQLx Postgres / Seed Fallback"] -.-> Dom
```

- **Vedic (Sidereal Lahiri)**: Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, True Rahu, Ketu, Sidereal Lagna, Whole Sign houses, 27 Nakshatras + Pada, and live Gochara transits from natal Moon.
- **Western (Tropical Placidus)**: Sun through Pluto + True North/South Nodes, Placidus houses (with polar Whole Sign fallback above ±66°), Ascendant, MC, retrograde detection, and live transits.
- **Deterministic Insights**: Zero-AI localized placement & transit summaries in English (`en`) and Hindi (`hi`), plus crawlable `/guides/:system/:signKey` SEO pages.
- **AI Astrologer (WIP)**: Reserved `POST /api/v1/ai/ask` contract returning localized HTTP `501 Not Implemented`.

## Local Development Setup

### 1. Backend (`backend/`)
Works out-of-the-box with **no database** (`in_memory_fallback` includes 150+ cities and full EN/HI rules), or with a PostgreSQL `DATABASE_URL`:

```bash
cd backend
cp .env.example .env   # Optional: leave DATABASE_URL empty for zero-config mode
cargo run
```

Verify backend:
```bash
cd backend
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

### 2. Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env   # Defaults to VITE_API_BASE_URL=http://localhost:8080
npm install
npm run dev
```

Verify frontend:
```bash
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

## $0 Free-Tier Deployment Guide

1. **Database — Neon Serverless Postgres (Free Tier)**
   - Create a Neon project and copy the pooled connection string (`?sslmode=require`).
   - Run migrations: `sqlx migrate run --source backend/migrations` (or apply [0001_init.sql](backend/migrations/0001_init.sql)).
   - Indian towns (7,335, GeoNames cities500 extract in `backend/data/india_cities.tsv`) work out of the box with no import. Optional: load all global cities from GeoNames `cities500.txt` using [import_geonames.sql](backend/scripts/import_geonames.sql):
     ```bash
     psql "$DATABASE_URL" -v geonames_file="/path/to/cities1000.txt" -f backend/scripts/import_geonames.sql
     ```
2. **Backend — Render Free (Docker)**
   - Connect the repository to Render using [render.yaml](render.yaml).
   - Set `DATABASE_URL` (optional; falls back to in-memory seed if omitted) and `FRONTEND_ORIGIN` (your Cloudflare Pages URL).
3. **Frontend — Cloudflare Pages (Free Tier)**
   - Build command: `npm ci && npm run build`, build output directory: `dist`, root directory: `frontend`.
   - Set `VITE_API_BASE_URL` to your Render backend URL. Cloudflare automatically deploys `frontend/functions/api/geo.ts` for `IN` -> Vedic / default Western geo-routing.

## License

Licensed under the [GNU Affero General Public License v3.0 or later](LICENSE).

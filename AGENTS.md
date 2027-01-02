# AGENTS.md — Engineering Rules & Architecture Boundaries

Open-source (**AGPL-3.0-or-later**) dual-system Astrology monorepo supporting **Vedic (Sidereal Lahiri)** and **Western (Tropical Placidus)** astrology at strictly $0 infrastructure cost.

## 1. Monorepo Layout

```text
.
├── AGENTS.md                        # Workspace rules, commenting rules, commands
├── LICENSE                          # AGPL-3.0-or-later header
├── README.md                        # Setup guide & Neon/Render/Cloudflare deploy steps
├── render.yaml                      # Render Free Docker blueprint for backend/
├── .github/workflows/
│   ├── backend-ci.yml               # cargo fmt --check, clippy -D warnings, cargo test
│   └── frontend-ci.yml              # npm ci, typecheck, lint, build
├── backend/
│   ├── Dockerfile                   # Multi-stage Rust -> slim Debian (non-root)
│   ├── migrations/0001_init.sql     # pg_trgm, cities, rules, translations, saved_charts
│   ├── scripts/import_geonames.sql  # GeoNames cities1000.txt COPY importer
│   └── src/
│       ├── domain/                  # Pure entities, astronomical math, errors, ports
│       ├── application/             # Pure use cases depending ONLY on domain
│       ├── infrastructure/          # swisseph-rs, tzf-rs+jiff, Postgres, seed fallback, WIP AI
│       └── presentation/            # Axum routes, camelCase DTOs, error mapper
└── frontend/
    ├── functions/api/geo.ts         # Cloudflare Pages Function (CF country -> default system)
    ├── public/                      # robots.txt, sitemap.xml, _headers
    └── src/
        ├── api/                     # Typed HTTP client (AbortController support)
        ├── features/                # chart/ (SVG Kundli, SVG Wheel), guides/, ai-advisor/
        ├── hooks/                   # useUserPreferences, usePageMeta
        ├── i18n/                    # i18next + complete EN/HI translations
        └── pages/                   # HomePage + lazy-loaded GuidePage
```

## 2. Clean Architecture Dependency Rule (Backend)

Dependencies point **inward** only: `presentation -> application -> domain <- infrastructure`.

- `backend/src/domain/` MUST contain **zero** `axum`, `sqlx`, `http`, or `swisseph` imports.
- `backend/src/application/` MUST depend **only** on `crate::domain::*`.
- `backend/src/infrastructure/` implements `domain::ports::*` traits.
- `backend/src/main.rs` is the sole composition root wiring adapters to use cases.

## 3. Code Quality & Commenting Standards

1. **Small Focused Functions**: Keep functions focused on one job and under ~45 lines where practical, preferring early returns over deep nesting.
2. **2–3 Line What + Why Comments**: Add concise plain-English comments above key modules, algorithms, boundaries, and non-obvious logic explaining **what** the block does and **why** it is structured that way. Avoid redundant line-by-line noise.
3. **Timezones**: Use `jiff` (with `tzdb-bundle-always`) and `tzf-rs` (`get_tz_name(lng, lat)` — longitude first). Never add `chrono` or `chrono-tz`.
4. **Zero-Config Local Boot**: Backend MUST boot and pass all tests without `DATABASE_URL` via the in-memory `seed_fallback` repository.
5. **No Paid APIs**: Zero paid GeoIP, mapping, or live LLM SDKs. Only the AI Astrologer remains a `501 Not Implemented` WIP feature.
6. **Frontend i18n**: Every visible UI string, zodiac sign, planet name, nakshatra, tooltip, and error message uses `react-i18next` (`t(...)`).
7. **Delete Merged Branches**: Always delete feature branches after PR merge (`delete_branch_on_merge` is enabled on GitHub), and keep local/remote free of stale merged branches.
8. **Short Change Summaries**: Always return a brief, scannable bullet summary of changes, affected files, and verification results.

## 4. Verification & Dev Commands

```bash
# Backend
cd backend
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
cargo run

# Frontend
cd frontend
npm install
npx tsc --noEmit
npm run lint
npm run build
npm run dev
```

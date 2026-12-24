# Timberloop

**Grow a forest, one focused session at a time.**

Timberloop is a local-first, full-stack gamified focus timer and cognitive wellness web app. Complete a focus session (5–120 minutes) to earn XP, grow a tree through five visual stages in a 2D/3D virtual forest, unlock 101 tree species, plan goals with interactive mind-map roadmaps, compete on a ranked ELO leaderboard, practice guided breathing and Solfeggio/Om Shanti soundscapes, sharpen attention with mind games, and chat with a grounded AI focus coach.

---

## Key Features

- **Server-Authoritative Focus Timer & Anti-Cheat** — 5–120 minute sessions (default 25 min), 1 pause up to 60 s, 30 s browser grace window, reload recovery, wall-clock + 5 s anti-cheat cap, and integrity event logging.
- **2D & 3D Virtual Forest** — Five growth stages (`sapling`, `bush`, `shrub`, `small`, `mature`), living/withered filters, field grid view, interactive 3D forest (Three.js / React Three Fiber / Drei), and a glass-orb Terrarium centerpiece.
- **Economy & 101-Species Shop** — 1 free starter + 100 unlockable species (175–950 XP, average paid 319 XP) across `starter`, `common`, `rare`, and `legendary` tiers. Full sessions award 30 XP + 10 cosmetic currency; partial sessions (≥ 8 min) award 15 XP (300 XP UTC daily cap).
- **Goals & Phased Roadmaps** — Full goal CRUD with interactive mind-map roadmaps (pan, zoom, dependencies, reorder). Roadmap generation runs in the background so you can close the modal and keep browsing.
- **Grounded AI Focus Coach** — Backed by an 81-entry curated knowledge base (`07-AI/Knowledge/knowledge.json`), goal-context injection, optional OpenAI-compatible provider or local Ollama (`lfm3-vl:latest`), streaming SSE replies, and a safe built-in fallback coach.
- **Meditation Space (`/meditation`)** — 4 guided breathing patterns (Box 4-4-4-4, 4-7-8 Relax, Coherent Calm, Alert Reset), animated breathing orb, local mindful-minute tracking, **Solfeggio & Om Shanti Frequency Library** (`136.1 Hz` Om Shanti + `174`–`963 Hz`), offline ambient soundscapes, and a **Brain Portal & Readiness Check-In**.
- **Mind Games (`/games`)** — Memory Grid (4×4 spatial recall), Stroop Reflex (12-round selective attention with reaction time), and Digit Span (working-memory recall) with persistent high scores.
- **Focus Audio Engine** — Synthesizes brown noise, soft rainfall, canopy harmonic drone, canopy breeze, hearth crackle, Alpha (10 Hz) & Theta (6 Hz) stereo binaural waves, and soft white masking completely offline via Web Audio API, with volume preview tone. Optional compact 80 px Spotify player bar is included inside Focus Sessions only.
- **Ranked ELO & Duels** — Competitive leaderboard (start 1000, K-factor 24, 30 s cooldown, 20 matches/day cap) with 12 seeded demo rivals (`ForestKing`/`CanopyQueen` etc.) and real-time duel lifecycle endpoints.
- **Security & Account Controls** — Opaque HttpOnly `SameSite=Lax` sessions (SHA-256 hashed at rest), bcrypt password hashing, CSRF double-submit with auto-refresh, brute-force lockout (10 fails / 15 min), CSP headers, rate limiting, Cloudflare Turnstile CAPTCHA (env-gated canonical Siteverify), RFC 6238 TOTP 2FA with 8 recovery codes & AES-256-GCM secret encryption, Phone OTP verification (Twilio REST adapter + explicit `dev_preview` locally), essential-cookies notice, data export, and account deletion.
- **Admin Console** — Role-gated overview, user directory, safe role updates (no self-demotion), system diagnostics, and activity feed.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 8, Zustand 5, React Router 7, Tailwind CSS 3, Three.js / React Three Fiber / Drei, Framer Motion, Radix UI, Lucide icons |
| **Backend** | Node.js 22+, Express 4 (12 route modules, 22 services), `bcryptjs`, `cors`, `nodemailer`, `pg` |
| **Database** | SQLite (`node:sqlite`, WAL mode, default — 27 tables, 15 migrations) · PostgreSQL 16 + pgvector (opt-in — 28 tables, 17 migrations) |
| **AI & Retrieval** | Local Ollama (`lfm3-vl:latest`), optional OpenAI-compatible endpoint, 81-entry knowledge base (pgvector → Python lexical → local lexical fallback) |
| **Testing & QA** | Vitest (frontend + server), Playwright E2E, custom phase/security/stress/recovery checks, ESLint |
| **Packaging** | One-click Windows launchers, local Docker Compose (port 8090), production Docker Compose (Nginx + Node + PostgreSQL/pgvector) |

---

## Quick Start

### Option 1: One-Click Local Launcher (Windows, SQLite)
Double-click `Start-Timberloop.cmd` or run:
```bash
node 04-FRONTEND/app/scripts/launch.mjs
```
- Web app: `http://127.0.0.1:5173`
- API server: `http://127.0.0.1:3001`
- Automatically starts Ollama if installed and forces SQLite mode so it works without Docker.

### Option 2: Docker Compose (Local, Port 8090)
Double-click `Start-Timberloop-Docker.cmd` or run:
```bash
docker compose -f 12-DEVOPS/Docker/docker-compose.yml up -d --build
```
- Web app: `http://localhost:8090`

### Option 3: Manual Development
```bash
# 1. Seed SQLite database (admin, demo, and 12 ranked rivals)
cd 04-FRONTEND/server
node scripts/seed.js

# 2. Start API + Vite dev server
cd ../app/config
npm run dev
```

### Seeded Local Accounts
| Role | Email | Password |
|---|---|---|
| **Demo User** | `demo@timberloop.app` | `password123` |
| **Admin** | `admin@timberloop.app` | `Admin@12345` |

---

## Project Structure

```text
FOCUS-FORGE-WEB-APP/
├── Start-Timberloop.cmd          # One-click local launcher (SQLite + optional Ollama)
├── Start-Timberloop-Docker.cmd   # One-click local Docker stack launcher (port 8090)
├── 04-FRONTEND/
│   ├── app/                      # React 18 + Vite 8 SPA (pages, components, stores, tests)
│   └── server/                   # Express 4 API (12 route modules, 22 services, migrations, tests)
├── 07-AI/
│   ├── Knowledge/knowledge.json  # 81 curated coaching knowledge-base entries
│   └── Retrieval/                # Python lexical retriever fallback
├── 12-DEVOPS/Docker/             # Local (SQLite) and production (PostgreSQL) Compose stacks
└── 14-DOCUMENTATION/
    ├── PROJECT_REPORT.md         # Master academic project report (all chapters, SRS, FTR, tests)
    └── Implementation/           # Raw source evidence index
```

---

## Optional Environment Variables (`04-FRONTEND/server/.env`)

Copy `04-FRONTEND/server/.env.example` to `.env`:

- `USE_POSTGRES=true` — enable PostgreSQL 16 + pgvector instead of SQLite.
- `OLLAMA_BASE_URL` / `OLLAMA_MODEL` — local AI endpoint (default `http://localhost:11434`, `lfm3-vl:latest`).
- `OMNIROUTE_*` / `NEMOTRON_*` — optional OpenAI-compatible AI provider.
- `TURNSTILE_SECRET` / `TURNSTILE_HOSTNAMES` / `TURNSTILE_ENFORCE` — Cloudflare Turnstile bot verification (with `VITE_TURNSTILE_SITE_KEY` on frontend).
- `FF_MFA_ENCRYPTION_KEY` — AES-256-GCM key for encrypting TOTP 2FA secrets at rest (required in production when using 2FA).
- `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` — optional SMS delivery for Phone OTP (outside production uses explicit `dev_preview` mode when unset).
- `FF_SMTP_*` / `FF_MAIL_FROM` — optional SMTP for verification and password-reset emails (required in production).

---

## Running Tests & Build

```bash
# Server unit tests (20 files, Vitest)
cd 04-FRONTEND/server && npm test

# Frontend unit tests (18 files, Vitest)
cd 04-FRONTEND/app/config && npm run test

# Frontend production build
cd 04-FRONTEND/app/config && npm run build

# Phase / security / stress / SIGKILL recovery checks
cd 04-FRONTEND/server && node scripts/phase-tests.mjs

# Playwright E2E suite (requires running API + Vite)
cd 04-FRONTEND/app && node scripts/e2e-full.mjs
```

Latest verified test runs (2026-12-24):
- **Server Vitest:** 20/20 files passed (119 passed, 10 skipped requiring offline PostgreSQL, 0 failed)
- **Frontend Vitest:** 18/18 files passed (84 passed, 0 failed)
- **Production build:** 2,844 modules transformed (6.92 s)

---

## Documentation

- [Master Project Report](14-DOCUMENTATION/PROJECT_REPORT.md) — full academic report including MVP, IEEE 830 SRS, FTR, DFDs, state diagrams, algorithms, four-level test cases (`UT`/`IT`/`VT`/`ST`), risk register, and evidence registers.
- [Raw Source Evidence Index](14-DOCUMENTATION/Implementation/Timberloop_Report_Evidence.md) — verified file, route, table, species, and dependency inventories.

---

## Privacy & Honest Implementation Notes

- **Webcam Gaze Feedback:** MediaPipe face-landmark tracking runs **locally in the browser**; frames are never uploaded to the server by the gaze UI. The backend `POST /api/webcam/verify` endpoint returns a mock confidence score.
- **Phone OTP:** Uses Twilio when `TWILIO_*` env vars are set; outside production it falls back to an explicit `dev_preview` code shown in the UI (refused with HTTP 503 in production if unconfigured).
- **Spotify Player:** Uses Spotify's official compact 80 px player bar inside Focus Sessions only due to DRM restrictions.

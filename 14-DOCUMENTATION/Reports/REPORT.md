# Focus Forge / Timberloop — Consolidated Project Report

> **2026-09-30 ENGINEERING UPDATE — AI retrieval pipeline repaired and verified.**
> The previously reported "pgvector installed / HNSW created" state was false (embedding column
> was TEXT, no extension, no index, 0 rows). It is now real: `pgvector/pgvector:pg16` container
> (extension 0.8.6), `knowledge_embeddings` with `VECTOR(384) NOT NULL` + HNSW `vector_cosine_ops`
> index, 70/70 knowledge entries indexed (deterministic local embedder, `server/embeddings.js`),
> hybrid retrieval (0.6×dense cosine + 0.4×sparse IDF, top-1 dense rescue) at **MRR@5 0.366 /
> Hit@5 46.9%** vs the legacy python lexical baseline 0.389 (96-case eval), ~5ms retrieval latency,
> 100% junk/unrelated rejection. Server API fully repaired (broken DB facade, async crash
> containment, malformed-input hardening) and verified end-to-end over HTTP. 16 new retrieval
> tests pass; smoke suite (26 checks) passes; production build passes.
> Evidence: `qa-tmp/` scripts + `server/test/retrieval.test.js`. Backup of pre-change state:
> `../FF-BACKUP-20260930-123224/`.

> This is the consolidated report for **Focus Forge** (working/brand name; historical/Timberloop).
> It combines all README and documentation content from across the project into one document.
> The authoritative factual data source is `01-REPORT-DATA/REPORT-DATA.md`.
>
> **Generated:** September 2026
> **Status:** Comprehensive project report covering architecture, features, setup, DevOps, and research.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Getting Started](#2-getting-started)
3. [Folder Structure](#3-folder-structure)
4. [Tech Stack & Frameworks](#4-tech-stack--frameworks)
5. [Features](#5-features)
6. [Architecture](#6-architecture)
7. [Database](#7-database)
8. [AI / Chatbot](#8-ai--chatbot)
9. [Security](#9-security)
10. [Deployment & DevOps](#10-deployment--devops)
11. [Testing](#11-testing)
12. [Professor Question Bank (AI)](#12-professor-question-bank-ai)
13. [References & Research](#13-references--research)
14. [Appendices](#14-appendices)

---

## 1. Project Overview

**Focus Forge** is a browser-based, gamified focus/productivity application. Users run timed focus sessions; a virtual tree grows as they stay on-task. Leaving the app immediately fails the session (the "wither" mechanic is defined in the forest store but not invoked by the current session flow). Completed sessions build a persistent personal forest.

On top of the core mechanic, Focus Forge adds:
- Competitive ranked sessions
- Revision Olympics events
- Music playback
- An expanded cosmetic library
- An interactive 3D forest
- An AI focus/study chatbot
- Monk Mode (distraction blocking)
- Webcam-based session monitoring

### 1.1 Core Value Loop

```
Start a focus session
    → Tree grows during the session
    → Complete (tree planted in forest + XP earned)  OR  Fail (session recorded to stats, no tree planted, no reward)
    → Earn XP
    → Unlock new species in Shop
    → Plant that species in next session
```

### 1.2 What Makes It Different

It pairs a focus timer with a persistent, shared 3D forest and an XP economy that unlocks cosmetic-only rewards — no pay-to-win, no power-ups. The forest becomes a shareable artifact of sustained attention.

> **NOTE:** This is the *intended* value loop. For the precisely verified current implementation status of each feature, see [01-REPORT-DATA/REPORT-DATA.md](01-REPORT-DATA/REPORT-DATA.md).

---

## 2. Getting Started

### 2.1 Prerequisites

- **Node.js v26+** (recommended; uses built-in `node:sqlite` — no native SQLite dependency to compile)
- **npm**
- **Python 3** (for the AI hybrid retriever; no external ML/embedding dependency)
- An **OmniRoute / OpenAI-compatible** model server at `http://localhost:20128/v1` (for live AI coaching; optional — falls back to retrieval-only)

### 2.2 Quick Start

```bash
# 1. Frontend dependencies
cd 04-FRONTEND
npm install

# 2. Backend dependencies
cd server
npm install

# 3. Configure AI model (optional)
cat > server/.env << EOF
OMNIROUTE_API_KEY=your_key_here
OMNIROUTE_BASE_URL=http://localhost:20128/v1
OMNIROUTE_MODEL=auto
EOF

# 4. Start backend (port 3001) — terminal A
node server/index.js

# 5. Start frontend (port 5173) — terminal B
npx vite
```

> **Note:** `package.json` has no `dev`/`vite` script (scripts are stale Postgres-era). Use `npx vite` directly. `npm run dev` will fail.

App runs at `http://localhost:5173`.

### 2.3 Ports

| Service | Port | Notes |
|---|---|---|
| Vite dev server | 5173 | Frontend + `/api` proxy to backend |
| Express backend | 3001 | API server (configurable via `PORT`) |
| OmniRoute AI | 20128 | Local model server (optional external) |

### 2.4 Environment Variables

| Variable | Location | Default | Purpose |
|---|---|---|---|
| `PORT` | Server env | 3001 | Backend listen port |
| `FF_DB_PATH` | Server env | `server/data/focusforge.db` | SQLite database path |
| `FF_CORS` | Server env | `http://localhost:5199` | Allowed CORS origins |
| `OMNIROUTE_API_KEY` | Server `.env` | none | AI model API key |
| `OMNIROUTE_BASE_URL` | Server `.env` | `http://localhost:20128/v1` | AI model base URL |
| `OMNIROUTE_MODEL` | Server `.env` | `auto` | AI model identifier |
| `VITE_PROXY_TARGET` | Vite env | `http://localhost:3079` | Vite proxy target (obsolete — server runs on 3001) |

Frontend variables exposed to the Vite client must start with `VITE_`. Secrets (API keys, DB credentials) must never be committed to the frontend bundle.

---

## 3. Folder Structure

The repository root contains **20 folders**:

| Folder | Purpose |
|---|---|
| `01-REPORT-DATA/` | Project report, research, presentable documents |
| `02-PRODUCT/` | Features, roadmap, UX flows, product decisions |
| `03-DESIGN/` | Design system, tokens, components, assets |
| `04-FRONTEND/` | React application (Vite + Tailwind + Zustand + R3F) + embedded Express server |
| `05-BACKEND/` | Planned PostgreSQL backend scaffold (API, services, auth) |
| `06-DATABASE/` | PostgreSQL schema, migrations, seed data (scaffold) |
| `07-AI/` | AI chat, semantic retriever, knowledge base, training |
| `08-INTEGRATIONS/` | External API integration stubs |
| `09-FRAMEWORKS/` | Framework documentation |
| `10-CONFIG/` | Configuration docs |
| `11-SECURITY/` | Security rules, threat models, auth docs |
| `12-TESTING/` | Test scripts and evidence |
| `13-DEVOPS/` | CI/CD, Docker, deployment, environment |
| `14-DOCUMENTATION/` | Architecture, setup, presentation docs |
| `15-RULE-BOOK/` | Coding rules, team rules |
| `16-ARCHIVE/` | Deprecated/archived code |
| `node_modules/` | Root dependencies |
| `.agents/` | Agent skills |
| `.github/` | GitHub Actions CI/CD config |
| `scripts/` | Project scripts |

### 3.1 Frontend Detail (`04-FRONTEND/`)

| Path | Purpose |
|---|---|
| `Pages/` | 16 page components (Auth, Dashboard, Session, Forest, Shop, Statistics, Ranked, Chatbot, Settings, Account, Faqs, About, Privacy, Webcam, Home, NotFound) |
| `Components/` | 17 reusable components (Terrarium, TreeArt, Forest3D, ForestGrid, Navbar, PresenceCam, NotificationSystem, etc.) |
| `State/` | 14 Zustand stores + API client (accountsStore, userStore, sessionStore, forestStore, shopStore, statsStore, chatStore, etc.) |
| `CSS/` | 5 stylesheets (design-system, index, styles, styles-legacy, tree-scene) |
| `server/` | Express backend (index.js, db.js, migrate.js, retriever.js, scripts/, data/history etc.) |
| `scripts/` | smoke.mjs store-integration test |

### 3.2 AI Detail (`07-AI/`)

| File | Purpose |
|---|---|
| `knowledge.json` | 70-entry knowledge base (9 domains) with content, evidence levels, and cautions |
| `semantic_retriever.py` | Hybrid lexical retriever (TF-IDF words + char n-grams + overlap) |
| `train_model.py` | Model training script |
| `verify_retriever.py` | Retriever verification |
| `AI-Training/ai_chatbot.py` | OpenAI-compatible API bridge |
| `Agents/` | Phase 4A training specification |

---

## 4. Tech Stack & Frameworks

### 4.1 Frontend

| Layer | Technology | Notes |
|---|---|---|
| Framework | React 18+ | JSX components |
| Build | Vite | Plugin React; dev port 5173 |
| CSS | Tailwind CSS | PostCSS pipeline |
| State | Zustand | `persist` middleware; 7 active stores |
| 3D | Three.js + React Three Fiber + Drei | `Forest3D.jsx` |
| Routing | React Router | v7-style routes in `App.jsx` |
| Icons | Lucide | `lucide-react` |

### 4.2 Backend (Runnable)

| Layer | Technology | Notes |
|---|---|---|
| Runtime | Node.js v26.5.0 | ESM modules |
| Framework | Express | Port 3001 |
| Database | SQLite (`node:sqlite`/`DatabaseSync`) | WAL, FK ON, busy_timeout 5000 |
| Hashing | bcryptjs | 12 salt rounds |
| Sessions | HttpOnly cookie + SHA-256 token hash | 7-day TTL |
| AI | Python subprocess + OmniRoute/OpenAI API | Retrieval + generation |

### 4.3 AI / Retrieval

| Layer | Technology | Notes |
|---|---|---|
| Retriever | Python `semantic_retriever.py` | TF-IDF + trigram retrieval over `knowledge.json` (70 entries) |
| Fallback | None in running system | Hybrid scorer has no external model dependency (docstring: "avoids adding an embedding API dependency") |
| Generator | OmniRoute / OpenAI-compatible | `auto` model; temp 0.7; max_tokens 1000; 15s timeout |
| Knowledge | `knowledge.json` | 70 entries across 9 domains |

### 4.4 Backend Dependencies (server/package.json)

`express`, `cors`, `body-parser`, `bcryptjs`; `node:sqlite` (built-in).

---

## 5. Features

| Feature | Status | Notes |
|---|---|---|
| Registration / Login / Logout | **Implemented** | bcrypt + cookie sessions |
| Auth persistence | **Implemented** | Cookie (7-day TTL) + localStorage stores |
| Focus timer | **Implemented** | Local state machine (start/pause/complete/fail) |
| Preset + custom durations | **Implemented** | 15/25/45/60/90/120 presets |
| XPMaturation / reward tiers | **Implemented** | Full 30 XP + 10 cosmetics; partial 15 XP |
| Tree planting | **Implemented** | Local forest grid, outcome-based stage |
| 3D forest | **Implemented** | React Three Fiber |
| Shop (154 species) | **Implemented** | Local per-species XP cost |
| Statistics | **Implemented** | Total/completed/minutes/trees/XP |
| AI Coach | **PARTIAL** | API structure implemented; live generation depends on configured provider |
| Semantic retrieval | **PARTIAL** | Retrieval path implemented; provider unavailable in test environment |
| Webcam presence | **Prototype** | Frame capture; mock scoring (no real ML) |
| Ranked 1v1 | **Prototype** | Backend leaderboard + match record; frontend placeholder |
| Spotify | **UI only** | Static iframe embed; no OAuth |
| Monk Mode | **PARTIAL** | Server config/enforce routes implemented; browser-level blocking not verified |
| Notifications | **Not implemented** | Component exists; no push API |
| Levels | **Not implemented** | No level calculation |
| Streaks | **Not implemented** | No consecutive-day tracking |
| Offline sync | **PARTIAL** | API/schema implemented; client queue flow unverified |

> Full per-feature evidence table: see [01-REPORT-DATA/REPORT-DATA.md §C](01-REPORT-DATA/REPORT-DATA.md).

---

## 6. Architecture

### 6.1 System Overview (Current Runable)

```
Browser (React SPA, port 5173)
   │  /api (same-origin via Vite proxy)
   ▼
Express Server (port 3001) ── SQLite (node:sqlite, WAL)
   │
   ├── Auth (register/login/logout) — bcrypt + HttpOnly cookie
   ├── Session API (start/complete/fail)
   ├── Forest API (list/plant)
   ├── Shop API (inventory/buy, idempotent)
   ├── Ranked API (leaderboard/match)
   ├── Chat API (conversations/messages)
   ├── Webcam API (frame verify)
   └── AI: Python subprocess (retrieval) + OmniRoute (generation)
```

### 6.2 Frontend Architecture

```
main.jsx
  └─ App.jsx (React Router)
       ├─ HomePage          /
       ├─ AuthPage          /auth
       ├─ DashboardPage     /dashboard
       ├─ SessionPage       /session
       ├─ ForestPage        /forest
       ├─ ShopPage          /shop
       ├─ StatisticsPage    /statistics
       ├─ RankedPage        /ranked
       ├─ ChatbotPage       /chat
       ├─ SettingsPage      /settings
       ├─ AccountPage       /account
       └─ ... (Faqs, About, Privacy, NotFound)
       └─ Store layer: Zustand (accounts, user, session, forest, shop, stats, chat)

Data flow:
  Auth/Chat/Webcam → backend API (api.js, credentials:include)
  Session/Tree/Shop/Stats/Forest → Zustand stores (primary UI), backed by API endpoints when server is reachable
```

### 6.3 Backend Architecture

```
server/index.js (1,273 lines, 32 declarations — 28 resource operations + 4 middleware hooks)
  Middleware: CORS → body-parser (30MB webcam only) → requireAuth → rateLimit → CSRF
  Handlers:
    auth:  register / login / logout
    user:  me
    focus: session start / complete / fail / active
    forest: trees / tree
    shop:   inventory / catalog / buy
    ranked: leaderboard / match
    chat:   conversation / conversations / :id / message
    webcam: verify (mock scoring)
    stats:  summary / daily
    offline: sync/offline-session
    monk-mode: config GET/PUT / enforce
    audit: trail
    goals:  CRUD routes
    roadmaps: CRUD routes
  Helpers: db.js (clampInt, withTransaction, close), migrate.js (9 versions), retriever.js (Python bridge + pgvector)
  AI:      completeChat() → OmniRoute API; KB/local-retriever fallback
```

---

## 7. Database

### 7.1 Engine

- **SQLite** via Node.js built-in `node:sqlite` (`DatabaseSync`)
- `PRAGMA journal_mode = WAL`
- `PRAGMA foreign_keys = ON`
- `PRAGMA busy_timeout = 5000`
- Location: `04-FRONTEND/server/data/focusforge.db`

### 7.2 Tables (22)

The SQLite schema defines 22 tables: 21 application tables plus `schema_migrations` for migration history.

| Table | Purpose |
|---|---|
| `users` | User accounts (email, password_hash, username) |
| `accounts` | Balances (xp, cosmetic_currency, wither, daily_xp), 1:1 with users |
| `sessions` | Auth sessions (token_hash, expires_at, revoked_at) |
| `focus_sessions` | Focus session records (status, outcome, rewards, active/requested seconds) |
| `trees` | Planted trees (species, stage, position, scale, seed, alive) |
| `shop_purchases` | Species unlocks (item_id, cost, idempotency_key) |
| `ranked_matches` | Ranked match records (opponent, outcome, xp_delta) |
| `ratings` | ELO ratings per user (rating, wins, losses, draws) |
| `chat_conversations` | Chat threads |
| `chat_messages` | Chat messages (role, content, model) |
| `auth_attempts` | Brute-force lockout tracking (email, IP, success) |
| `offline_sync_logs` | Idempotency-keyed offline session replay |
| `monk_mode_configs` | Monk Mode distraction-blocking configuration |
| `audit_events` | Sensitive-action audit trail |
| `integrity_events` | Focus-integrity / anti-cheat events |
| `knowledge_embeddings` | Knowledge base embeddings for AI retrieval |
| `goals` | User goals (title, category, priority, status, target_date) |
| `roadmaps` | Roadmaps linked to goals |
| `roadmap_nodes` | Roadmap nodes with dependencies |
| `roadmap_dependencies` | Node dependency edges |
| `milestones` | Roadmap milestones |
| `schema_migrations` | Applied migration version history |

All child tables use `ON DELETE CASCADE` back to their parent. Key indexes exist on email, user_id, created_at, token_hash, and relationship columns.

---

## 8. AI / Chatbot

### 8.1 Architecture

```
User → ChatbotPage → chatStore.send()
  → POST /api/chat/message
    → Load conversation history
    → retrieveKnowledge(query, 3) → Python subprocess → retrieval over 70-entry knowledge.json
    → Build system prompt + KB context + history
    → POST OmniRoute /chat/completions (model=auto, temp=0.7, max_tokens=500, 30s timeout)
    → Parse reply (or fall back to KB-only)
  → Persist user + assistant messages
  → Return { reply, model }
```

### 8.2 Knowledge Base

- `07-AI/knowledge.json` — 70 entries across 9 actual domains:
  `coach_behavior, focus, habits, learning, motivation, procrastination, sleep, study_planning, wellbeing`
- Retrieval = TF-IDF + trigram keyword matching over content (local, no embedding model dependency)
- Server retriever (`server/retriever.js`) mirrors this; generative fallback when the model is unavailable
- Top results returned above the configured relevance threshold

### 8.3 Conversations

- Persisted in `chat_conversations` + `chat_messages`
- Per-user scoped
- History loaded fresh on each request

### 8.4 Model Configuration

Stored in `server/.env` (git-ignored):
```
OMNIROUTE_API_KEY=...
OMNIROUTE_BASE_URL=http://localhost:20128/v1
OMNIROUTE_MODEL=auto
```

If the model is unavailable, the coach falls back to retrieval-only answers with an honest availability message.

---

## 9. Security

### 9.1 Implemented

- **Password hashing:** bcryptjs, 12 salt rounds
- **Sessions:** HttpOnly cookie (`ff_session`), SameSite=Lax, 7-day TTL; SHA-256 token hash in DB; revocation on logout
- **Parameterized SQL:** all queries via `db.prepare().run/get/all()` — no injection
- **CORS:** configurable origins, credentials enabled
- **Account isolation:** all queries scoped by `user_id`
- **Input bounds:** `clampInt`, manual trim/slice validation
- **Transactions:** `BEGIN IMMEDIATE` for concurrent write safety
- **Body limit:** 30MB (webcam frames)

### 9.2 Gaps

- CSRF double-submit implemented but live browser behavior untested
- Rate limiting implemented (per-route buckets) but tuning/attack resistance untested
- Security headers implemented (CSP, X-Frame-Options, etc.) but exact emitted headers need HTTP capture
- `secure: false` on cookie (dev-only; flip behind TLS)
- No input-validation library (manual validation used)
- TLS/secrets/backups not demonstrated locally (required for production deployment)
- No penetration testing performed

---

## 10. Deployment & DevOps

### 10.1 CI/CD

No CI/CD workflow file (`.github/workflows/ci.yml`) was found in the repository. Quality gates (lint, tests, production build) are executed manually via npm scripts. CI/CD automation is planned but not yet configured.

**Supply-chain security (manual):**
- `package-lock.json` committed for hermetic installs via `npm ci`
- Dependencies managed via npm

### 10.2 Docker (planned architecture)

| Service | Base Image | Ports |
|---|---|---|
| Frontend (prod) | `nginxinc/nginx-unprivileged:alpine` | 8080 |
| Backend (prod) | `node:20-alpine` | reverse-proxied (3000) |
| PostgreSQL (prod) | `postgres:16-alpine` | internal (5432) |
| Frontend (dev) | `node:20-alpine` | 5173 |
| Backend (dev) | `node:20-alpine` | 3000 |
| PostgreSQL (dev) | `postgres:16-alpine` | 5432 (loopback) |

Non-root users throughout; health checks via `wget`/`pg_isready`.

> **Note:** The Docker production architecture targets PostgreSQL (port 3000). The current runnable system uses SQLite (port 3001). These are two different architectures in the repo.

### 10.3 Production Runbook Highlights

- Reverse proxy: Nginx (unprivileged), port 8080
- **TLS is mandatory** for `__Host-` cookies (RFC 6265bis)
- Security headers: `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, CSP, `server_tokens off`
- DB backups, zero-downtime rollouts, log rotation (`max-size: 50m`, `max-file: 5`)

---

## 11. Testing

### 11.1 Smoke Test (`04-FRONTEND/scripts/smoke.mjs`)

- Node-based, no server required
- Stubs `localStorage`, `document`, `crypto`
- Defines 26 checks covering species catalog, auth flow, session lifecycle, reward economy, tree planting, forest grid
- All 26 asserted checks passed (verified via `npm run test:smoke`)
- Species catalog: 154 entries (verified against `State/species.js`)

### 11.2 Python E2E (`12-TESTING/E2E/`)

- `e2e_local_auth.py` — cookie-session auth flow (current)
- `e2e_test.py` — Bearer-era flow (historical)
- `smoke.py` — basic endpoint checks

> **Note:** The smoke test passes (26/26 checks). The species catalog has 154 entries.

### 11.3 Gaps

- No browser E2E tests (Playwright/Cypress)
- No load/performance/security tests
- Backend server test suite has a SQLite locking issue (see evidence package); frontend tests pass

---

## 12. Professor Question Bank (AI)

The full professor-facing Q&A bank — built from the **actual codebase**, each answer stating implementation status (`Implemented` / `Prototype` / `Future` / `TBD`) — is maintained at [`07-AI/README.md`](07-AI/README.md).

Categories covered:
- **A. Project Overview** (16 questions)
- Additional categories on architecture, sessions, trees, gamification, ranked, AI, webcam, Monk Mode, Spotify, database, security, deployment, testing

> This is the primary reference for writing exam/defense answers about the project's true implementation state.

---

## 13. References & Research

Reference materials and research papers live in `01-REPORT-DATA/References/`. The authoritative factual foundation for the report is `01-REPORT-DATA/REPORT-DATA.md`.

---

## 14. Appendices

### 14.1 Feature Status Legend

| Status | Meaning |
|---|---|
| **Implemented** | Code proves it works |
| **Partial** | Partly implemented |
| **UI only** | Interface exists, no logic |
| **Prototype** | Foundation exists, not production |
| **Not implemented** | Absent from code |

### 14.2 Known Discrepancies (Frontend vs Backend)

| Aspect | Frontend | Backend |
|---|---|---|
| Session flow | Local (Zustand) | Endpoints exist, not wired |
| Shop pricing | Exponential (500×1.05^n) | Flat per-species cost |
| Forest | Local 6×6 grid (`GRID_PLOTS=6`) | DB forest, unused by UI |
| DB engine | — | SQLite (runnable) vs Postgres (scaffold) |

*For the complete, evidence-backed analysis, see `01-REPORT-DATA/REPORT-DATA.md`.*
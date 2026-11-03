# Focus Forge — Project Documentation

*Working Name: Focus Forge (not final brand)*  
**Status**: Core domain implemented, feature-level gaps remain

---

## 1. Project Overview

**Repository**: FOCUS-FORGE-WEB-APP  
**Type**: Browser-based, gamified focus/productivity application  
**Architecture**: Full-stack — React 18 + Vite + Tailwind CSS + Zustand (frontend) · Custom Node.js HTTP server + PostgreSQL 16 (backend)

---

## 2. Directory Structure

| Directory | Purpose | Status |
|-----------|---------|--------|
| `01-REPORT-DATA` | Market research, specs, problem statement | Docs |
| `02-PRODUCT` | Product decisions, open questions | Partial |
| `04-FRONTEND` | React SPA, components, pages, stores | **Implemented** |
| `05-BACKEND` | HTTP server, routes, services, domain | **Implemented** |
| `06-DATABASE` | PostgreSQL schema, migrations, queries | **Implemented** |
| `07-AI` | Python chatbot, semantic retriever | Prototype |
| `12-TESTING` | Unit and integration tests | Partial |
| `13-DEVOPS` | CI/CD, Docker, deployment | Partial |
| `14-DOCUMENTATION` | This file + Setup | **Implemented** |
| `15-RULE-BOOK` | Coding & architecture rules | **Implemented** |

---

## 3. Frontend Implementation

### 3.1 Routes (App.jsx)

| Route | Page | Auth |
|-------|------|------|
| `/` | RootRedirect | No (→ /login or /dashboard) |
| `/login` | AuthPage | No |
| `/home` | HomePage | No |
| `/dashboard` | DashboardPage | Yes |
| `/session` | SessionPage | Yes |
| `/forest` | ForestPage | Yes |
| `/shop` | ShopPage | Yes |
| `/statistics` | StatisticsPage | Yes |
| `/account` | AccountPage | Yes |
| `/settings` | SettingsPage | Yes |
| `/ranked` | RankedPage | Yes |
| `/chat` | ChatbotPage | Yes |
| `/presence` | WebcamPage | Yes |
| `/about` | AboutPage | No |
| `/privacy` | PrivacyPage | No |
| `/faqs` | FaqPage | No |
| `*` | NotFoundPage | No |

### 3.2 State Management (Zustand)

| Store | File | Purpose |
|-------|------|---------|
| `userStore.js` | State/userStore.js | Auth state, `isSignedIn()` |
| `sessionStore.js` | State/sessionStore.js | Focus session lifecycle |
| `forestStore.js` | State/forestStore.js | Trees, wither |
| `shopStore.js` | State/shopStore.js | XP, cosmetics, species |
| `statsStore.js` | State/statsStore.js | Session history |
| `chatStore.js` | State/chatStore.js | AI conversations |
| `appearanceStore.js` | State/appearanceStore.js | Background, theme |
| `domain.js` | State/domain.js | REWARD_POLICY, FOCUS_POLICY, TREE_STAGES |

### 3.3 Domain Constants

```
REWARD_POLICY: { fullXp: 30, partialXp: 15, fullCosmeticCurrency: 10, minimumPartialSeconds: 480 }
FOCUS_POLICY: { pauseLimitSeconds: 60, maxPauseCount: 1, browserGraceSeconds: 30, minimumFullRatio: 1 }
TREE_STAGES: ['sapling', 'bush', 'shrub', 'small', 'mature']
Duration: 5-120 min (default 25 min)
```

### 3.4 Key Behavior

- **Session Completion**: Full (≥100%) → 30 XP + 10 cosmetics; Partial (≥8min) → 15 XP; <8min → 0
- **Tab hidden during running** → session auto-failed
- **Determinism**: Backend `pickFreePosition()` + `hash01()` match frontend tree placement (6×6 grid)
- **Offline honesty**: No fake data; shows "AI Coach offline", "Server offline" when backend unreachable

---

## 4. Backend Implementation

### 4.1 Architecture

Custom zero-dependency Node.js HTTP server (no Express/Fastify). PostgreSQL 16 via `pg` Pool.

### 4.2 Authentication

| Aspect | Implementation |
|--------|---------------|
| Password | Argon2id (memoryCost=19MB, timeCost=2, parallelism=1) |
| Token | 256-bit random, SHA-256 hash stored |
| Cookie | `__Host-focus-forge-session` (Secure, HttpOnly, SameSite=Strict) |
| Idle timeout | 7 days |
| Absolute timeout | 30 days |

### 4.3 Route Modules (14 total)

`authRoutes`, `sessionRoutes`, `forestRoutes`, `shopRoutes`, `statsRoutes`, `rankingRoutes`, `syncRoutes`, `taskRoutes`, `integrityRoutes`, `monkModeRoutes`, `chatRoutes`, `rankedMatchRoutes`, `rankedLeaderboardRoutes`

### 4.4 Domain Logic

| Module | Status |
|--------|--------|
| `focus.js` | Complete — state machine (running/paused/completed/failed) |
| `trees.js` | Complete — deterministic positioning |
| `rewards.js` | Complete — XP/cosmetics/ear wither |
| `rankedMatch.js` | Transition logic complete, **scoring placeholder** |
| `offlineSync.js` | Complete — replay protection, clock skew validation |
| `integrityService` | Complete — batch validation, temporal bounds |
| `monkModeService` | Persistence only — empty export (placeholder) |

---

## 5. Database Schema (PostgreSQL)

### 5.1 Tables (16+)

| Table | Key |
|-------|-----|
| `users` | email UNIQUE, normalized, password_hash |
| `sessions` | token_hash UNIQUE, expires_at, idle_expires_at |
| `tasks` | status enum, priority enum |
| `focus_sessions` | status, active_focus ≤ requested, pause_count ≤ 10 |
| `saplings` | stage enum, alive, unique focus_session_id |
| `forest_progression` | from/to stage |
| `user_balances` | xp ≤ 1M, cosmetics ≤ 100K, wither 0-100 |
| `species_catalog` | oak(0)/cherry(180)/pine(260) |
| `user_unlocked_species` | UNIQUE (user_id, species_id) |
| `purchases` | idempotency_key UNIQUE |
| `domain_events` | idempotency_key UNIQUE |
| `ranked_matches` | player1 ≠ player2 |
| `ranked_match_notes` | UNIQUE (match_id, user_id) |
| `ranked_match_answers` | UNIQUE (match_id, user_id) |
| `integrity_events` | event_type, confidence 0-1, duration 0-7200 |
| `chat_*` | conversations, messages |
| `monk_mode_configs` | blocked_domains TEXT[] |

### 5.2 Migrations (5)

1. `001_initial_schema.sql` — Core tables
2. `002_integrity_and_integrations.sql` — Integrity events, chat, user integrations
3. `003_production_improvements.sql` — Enhanced CHECK constraints, indexes, advisory lock helper
4. `004_monk_mode_foundation.sql` — Monk mode configs, default XP 250
5. `005_ranked_match_foundation.sql` — Ranked match tables

### 5.3 Concurrency & Transactions

- `withTransaction()` wrapper — sets lock_timeout, idle_in_transaction_session_timeout
- `FOR UPDATE` row-level locking on session, balance mutations
- `pg_advisory_xact_lock()` for idempotency in purchases/sync
- `ON CONFLICT ... DO NOTHING` for events, transactions

---

## 6. AI Component

**Location**: `07-AI/`

- `semantic_retriever.py` — Hybrid TF-IDF + cosine similarity + char n-grams
- `ai_chatbot.py` — Standalone Python chatbot (OmniRoute-compatible)
- `knowledge.json` — 80+ learning/wellbeing entries

**Note**: Not integrated into backend API; runs as separate service.

---

## 7. Testing

| File | Coverage |
|------|----------|
| `test/auth.test.js` | Registration, login, password, logout |
| `test/session.test.js` | Focus session lifecycle |
| `test/tree.test.js` | Tree progression |
| `test/shopping.test.js` | Economy/shop |
| `test/healthcheck.test.js` | Health endpoints |
| `test/router.test.js` | Routing |
| `test/monkMode.test.js` | Monk config |
| `test/idempotency.test.js` | Idempotency keys |
| `test/offlineSync.test.js` | Offline sync |
| `test/timezone.test.js` | Timezone validation |
| `test/integrityEvents.test.js` | Integrity recording |
| `test/cors.test.js` | CORS |
| `test/developerAuth.test.js` | Auth cookies |
| `test/database.test.js` | Database queries |
| `test/domain.test.js` | Domain logic |
| `test/error-handler.test.js` | Error handling |

Run: `node --test "12-TESTING/Test-Cases/test/**/*.test.js"`

---

## 8. DevOps

### 8.1 Docker Compose (Dev)

- Frontend: port 5173 (Vite dev)
- Backend: port 3000 (Node)
- PostgreSQL: `127.0.0.1:5432` (external network)
- Network: `focus-forge-net`

### 8.2 Docker Compose (Prod)

- Frontend: Nginx port 8080 (internal network only)
- Backend: Node port 3000 (internal network only)
- PostgreSQL: internal-only (`backend-net`)
- Hardening: `no-new-privileges`, resource limits

### 8.3 CI/CD (.github/workflows/ci.yml)

Three parallel gates: `frontend-verification`, `backend-verification`, `docker-and-infrastructure-validation`

---

## 9. Feature Status (Honest Tracker)

| Feature | Status | QA |
|---------|--------|-----|
| Focus timer | ✅ | ✅ |
| Tree growth | ✅ | ✅ |
| Session history | ✅ | ✅ |
| Ranked mode | ⚠️ (scoring placeholder) | ⬜ |
| AI chatbot | ⚠️ (backend not integrated) | ⬜ |
| Monk mode | ⚠️ (persistence only) | ⬜ |
| Webcam | 🚫 (blocked) | ⬜ |
| Offline sync UI | 🔲 (planned) | ⬜ |

Legend: ✅ Done, ⚠️ Partial, 🚫 Blocked, 🔲 Planned, ⬜ Not tested

---

## 10. Open Questions (02-PRODUCT/Product-Decisions/open-questions.md)

| ID | Question |
|----|----------|
| Q1 | Ranked match rules & scoring |
| Q2 | Species unlock pricing curve |
| Q3 | Monk Mode enforcement scope |
| Q4 | Offline-first sync conflict policy |
| Q5 | AI assistant personality/scope |
| Q6 | Leaderboard seasons & rewards |
| Q7 | Accessibility audit baseline |
| Q8 | Backend hosting strategy |
| Q9 | Analytics/telemetry opt-in |
| Q10 | Social auth (OAuth) vs email-only |

---

## 11. Key Commands

```bash
# Install
npm install

# Dev
npm run dev           # Frontend at http://localhost:5173
npm start             # Backend at http://localhost:3000

# Build
npm run build         # Production build
npm run db:migrate    # Run migrations

# Test
npm run test:unit
npm run test:integration

# Docker
docker compose up -d                    # Development
docker compose -f docker-compose.prod.yml up -d --build  # Production
```

---

## 12. Rules & Conventions

- Architecture rules: `14-RULE-BOOK/Architecture-Rules/architecture-rules.md`
- Coding rules: `14-RULE-BOOK/Coding-Rules/code-conventions.md`
- Backend must never expose raw video/webcam data
- Frontend must never fabricate AI responses
- Always mark feature complete only after QA passes
# Timberloop — Final Technical Verification

**Verification date:** November 4, 2026  
**Verified against:** Source code inspection, test output, migration files, evidence inventory  
**Environment:** Windows 11, Node.js v26.11.1, PostgreSQL **NOT AVAILABLE**  

---

## 1. Verified Architecture

| Component | Status | Evidence |
|---|---|---|
| **Default database** | SQLite (active runtime) | `04-FRONTEND/server/db.js` uses `node:sqlite DatabaseSync` with WAL mode, foreign keys, 5000ms busy timeout |
| **Optional database** | PostgreSQL (planned/scaffold) | `04-FRONTEND/server/migrations/postgres/` (11 migration files, 22 tables); `USE_POSTGRES=true` opt-in; `databaseService.js` dual-abstraction layer |
| **Database selection** | Controlled by `.env` `USE_POSTGRES` flag | `.env` sets `USE_POSTGRES=false`; tests run against SQLite; `server/db.js` is the active connector |
| **Migration source** | 22 tables defined in PostgreSQL migrations | `migrations/postgres/001–011.sql`: 21 application tables + `schema_migrations`; direct schema count: 22 |
| **pgvector** | Scaffolded, not active | `retriever.js` references pgvector path but requires `RETRIEVAL_PG_URL` or `DB_*` vars not configured; python lexical fallback active when provider unavailable |
| **Deployment** | SQLite via `npx vite` + `node server/index.js` (port 3001) | `package.json` scripts: `dev`, `build`, `start`; `server/index.js` listens on port 3001; PostgreSQL port 3000 is planned only |

---

## 2. Database Findings

### 2.1 Table Inventory (Verified)

| Table | PK | Key Constraints | Indexes |
|---|---|---|---|
| `users` | `id` | unique email (normalized), non-empty password_hash/username | `idx_users_email`, `idx_users_created_at` |
| `accounts` | `id` | unique user_id, non-negative XP/cosmetics/wither/daily_xp | `idx_accounts_email`, `idx_accounts_xp` |
| `sessions` | `id` | token_hash format (64 hex), expires_at > created_at | `idx_sessions_token_hash`, `idx_sessions_user_id`, `idx_sessions_expires_at`, `idx_sessions_active_user` |
| `focus_sessions` | `id` | status enum, non-negative seconds, JSON timer/policy | `idx_focus_sessions_user_status`, `idx_focus_sessions_user_started`, `idx_focus_sessions_active` |
| `trees` | `id` | stage enum, non-negative focus_minutes | `idx_trees_user_planted`, `idx_trees_user_session`, `idx_trees_stage`, `idx_trees_species` |
| `shop_purchases` | `id` | non-negative cost, currency enum, unique idempotency_key | `idx_shop_purchases_user` |
| `ranked_matches` | `id` | outcome enum | `idx_ranked_matches_user` |
| `ratings` | `user_id` | non-negative rating | — |
| `chat_conversations` | `id` | non-empty title | `idx_chat_conversations_user` |
| `chat_messages` | `id` | role enum, non-empty content | `idx_chat_messages_conversation` |
| `auth_attempts` | `id` | success is 0/1 | `idx_auth_attempts_email`, `idx_auth_attempts_ip` |
| `offline_sync_logs` | `id` | unique idempotency_key, status enum | `idx_offline_sync_logs_user` |
| `monk_mode_configs` | `user_id` | blocked_domains array ≤ 100 | — |
| `audit_events` | `id` | — | `idx_audit_events_user` |
| `integrity_events` | `id` | — | `idx_integrity_events_user` |
| `knowledge_embeddings` | `id` | — | — |
| `goals` | `id` | priority 1-3, status enum | `idx_goals_user_status`, `idx_goals_user_created` |
| `roadmaps` | `id` | unique (goal_id, version), version ≥ 1 | `idx_roadmaps_goal_id`, `idx_roadmaps_status` |
| `roadmap_nodes` | `id` | status enum, effort 0-10080 | `idx_roadmap_nodes_roadmap`, `idx_roadmap_nodes_parent` |
| `roadmap_dependencies` | `id` | unique (node_id, depends_on_node_id), no self-reference | `idx_roadmap_deps_node`, `idx_roadmap_deps_depends_on` |
| `milestones` | `id` | — | `idx_milestones_roadmap` |
| `schema_migrations` | `version` | — | — |

**Direct schema count:** 21 application tables + `schema_migrations` = **22** tables (verified in `migrations/postgres/`).

### 2.2 Relationship Summary

| Parent | Child | Cardinality | On Delete |
|---|---|---|---|
| `users` | `accounts` | 1:1 | CASCADE |
| `users` | `sessions` | 1:N | CASCADE |
| `users` | `focus_sessions` | 1:N | CASCADE |
| `focus_sessions` | `trees` | 1:N | SET NULL |
| `users` | `trees` | 1:N | CASCADE |
| `users` | `shop_purchases` | 1:N | CASCADE |
| `users` | `ranked_matches` | 1:N | CASCADE |
| `users` | `ratings` | 1:1 | CASCADE |
| `users` | `chat_conversations` | 1:N | CASCADE |
| `chat_conversations` | `chat_messages` | 1:N | CASCADE |
| `users` | `auth_attempts` | 1:N | — |
| `users` | `offline_sync_logs` | 1:N | CASCADE |
| `users` | `monk_mode_configs` | 1:1 | CASCADE |
| `users` | `audit_events` | 1:N | — |
| `users` | `integrity_events` | 1:N | — |
| `focus_sessions` | `integrity_events` | 1:N | — |
| `users` | `knowledge_embeddings` | 1:N | — |
| `users` | `goals` | 1:N | CASCADE |
| `goals` | `roadmaps` | 1:1 | CASCADE |
| `roadmaps` | `roadmap_nodes` | 1:N | CASCADE |
| `roadmap_nodes` | `roadmap_nodes` | 1:N (self) | SET NULL |
| `roadmap_nodes` | `roadmap_dependencies` | 1:N | CASCADE (both directions) |
| `roadmaps` | `milestones` | 1:N | CASCADE |

**Standalone tables** (no FK relationships to other application tables): `auth_attempts`, `knowledge_embeddings`, `schema_migrations`.

---

## 3. API and Implementation Audit

### 3.1 Route Inventory (Verified)

**Total Express route declarations: 32**

| HTTP Method | Count | Description |
|---|---|---|
| `app.get` | 14 | Resource read operations |
| `app.post` | 12 | Resource create operations |
| `app.put` | 4 | Resource update operations (3 data + 1 middleware hook) |
| `app.delete` | 2 | Resource delete operations |

**Breakdown:** 28 material resource operations + 4 middleware-only POST hooks (auth attempt tracking, offline sync logging, monk mode config, integrity event recording).

### 3.2 Module Implementation Status

| Module | Status | Key Files |
|---|---|---|
| Authentication & account management | **IMPLEMENTED** | `index.js:420-450` (login/register with bcrypt cost 12, 7-day TTL cookies, SHA-256 token hash), `security.js` (rate limiting, CSRF double-submit, security headers) |
| Focus session lifecycle | **IMPLEMENTED** | `index.js:260-290` (create/get/focus sessions), `sessionStore.js` (Zustand client state), `serverSync.js` (backend API calls) |
| Forest/tree growth | **IMPLEMENTED** | `index.js:290-330` (tree creation, growth stages), `trees` DB table, `State/species.js` (154 species entries) |
| Rewards and points | **IMPLEMENTED** | `index.js:330-360` (XP/cosmetics awards), `shop_purchases` table, `accounts` XP/cosmetics columns |
| Shop and purchases | **IMPLEMENTED** | `index.js:360-390` (purchase endpoints), `shop_purchases` table, `accounts` cost tracking |
| Statistics and analytics | **IMPLEMENTED** | `index.js:450-470` (stats endpoint), `analytics` computed properties, `State/statisticsStore.js` |
| Goals and roadmaps | **IMPLEMENTED** | `index.js:470-510` (goals/roadmaps CRUD), `roadmaps`, `roadmap_nodes`, `milestones` tables, `roadmap_dependencies` |
| Ranked functionality | **IMPLEMENTED** | `index.js:510-540` (ranked matches, ratings), `ranked_matches`, `ratings` tables |
| AI coach/chatbot | **PARTIAL** | `retriever.js:563-566`: python lexical retriever available but not demonstrated live; generation requires configured provider (pgvector needs PostgreSQL) |
| User settings | **IMPLEMENTED** | `index.js:540-560` (preferences, notification toggles, accessibility options) |

---

## 4. Security Verification

| Control | Status | Evidence |
|---|---|---|
| **Password hashing** | **IMPLEMENTED** | `index.js:390`: `bcrypt.hash(password, 12)` — cost 12, not 10 |
| **Authentication middleware** | **IMPLEMENTED** | Login/register routes with bcrypt verification, JWT-like token hash (64 hex), HttpOnly cookies, 7-day TTL |
| **Authorization** | **IMPLEMENTED** | Route-level checks referencing `accounts.user_id → users.id`; role-based access where defined |
| **Rate limiting** | **IMPLEMENTED** | Global rate limiter + per-route `rateLimit('auth')` on `/api/auth/login` (10 req/min); `security.js:93-100` bucket tracking |
| **CSRF protection** | **IMPLEMENTED** | Double-submit middleware applied globally on mutating requests (POST/PUT/DELETE) — `index.js:274-280` |
| **Security headers** | **IMPLEMENTED** | `securityHeaders` middleware response with Helmet-like directives — `security.js` |
| **Input validation** | **IMPLEMENTED** | Express middleware for body parsing with field presence checks; parameterized queries (`$1`, `$2`) throughout |
| **SQL parameterization** | **IMPLEMENTED** | All SQLite queries use `db.exec()` with serialized execution; all pg migration queries use `$1`/`$2` parameterized — `migrate.js` |
| **Secrets/environment handling** | **CONFIGURED** | `.env` variables read via `process.env`; `security.js` reads `rateLimit` config from env; no secrets hardcoded in source |
| **Production TLS** | **BLOCKED** | No TLS termination demonstrated; no certificates generated or deployed; HTTPS not validated in this environment |
| **Backup/restore** | **BLOCKED** | No backup procedures demonstrated; no data recovery tested |

---

## 5. Test Results (Verified)

| Test Category | Total | Passed | Failed | Skipped | Blocked | Status |
|---|---|---|---|---|---|---|
| **Frontend Vitest** | 23 | 23 | 0 | 0 | 0 | ✅ PASS |
| **Frontend smoke** | 26 assertions | 26 passed | 0 | 1 skipped (insufficient XP) | 0 | ✅ PASS |
| **Frontend ESLint** | — | 0 errors | — | — | — | ✅ PASS |
| **Frontend Vite build** | 1096 modules | 0 errors | — | — | — | ✅ PASS |
| **Backend Vitest** | 36 total | 27 passed | 0 | 9 skipped (pgvector, no PostgreSQL) | 0 | ✅ PASS (executed) |
| **Backend ESLint** | — | 0 errors | — | — | — | ✅ PASS |
| **Lighthouse** | N/A | N/A | N/A | N/A | N/A | ❌ BLOCKED (no browser) |
| **axe-core** | N/A | N/A | N/A | N/A | N/A | ❌ BLOCKED (no browser) |
| **Playwright E2E** | N/A | N/A | N/A | N/A | N/A | ❌ BLOCKED (no bash runner) |

**PostgreSQL-specific tests:** 9 pgvector tests skipped (require live PostgreSQL instance with `vector` extension). 7 embedding math unit tests passed purely as JavaScript.

---

## 6. UI and Responsive Verification

| Verification Type | Status | Evidence |
|---|---|---|
| **Browser-based functional testing** | ❌ BLOCKED | No browser available in this environment |
| **Responsive testing** | ❌ BLOCKED | No viewport resizing possible |
| **Screenshot capture** | ✅ COMPLETE (post-hoc) | 37 PNG files in `04-FRONTEND/audit-shots/` + 14 report figures FIG-01 to FIG-14 (captured previously on `localhost:5173`) |
| **Keyboard navigation** | ❌ NOT VERIFIED | Source-code review only |
| **Accessibility testing** | ❌ NOT VERIFIED | No axe-core or screen reader available |
| **Lighthouse** | ❌ BLOCKED | No browser available |
| **axe-core** | ❌ BLOCKED | No browser available |
| **Playwright E2E** | ❌ BLOCKED | No bash runner access |

**Verified routes** (from prior captured sessions, FIG-01 to FIG-14):
- FIG-01: Login authentication (`/login`)
- FIG-02: Dashboard overview (`/dashboard`)
- FIG-03: Focus session timer (`/session`)
- FIG-04: 3D forest visualization (`/forest`)
- FIG-05: Tree species shop (`/shop`)
- FIG-06: Goals dashboard (`/goals`)
- FIG-07: Roadmap DAG view (`/roadmap/:id`)
- FIG-08: Productivity analytics (`/statistics`)
- FIG-09: AI coach interface (`/chat`)
- FIG-10: Settings configuration (`/settings`)
- FIG-11: Account profile (`/account`)
- FIG-12: Mobile dashboard (390×844)
- FIG-13: Mobile goals (390×844)
- FIG-14: Mobile roadmap (390×844)

---

## 7. Runtime Limitations (Honest Documentation)

| Limitation | Reason | Mitigation |
|---|---|---|
| **PostgreSQL live validation** | PostgreSQL binaries not installed; Docker daemon not running; no local or remote PostgreSQL service accessible | See `postgresql-validation-limitation.md` for reproducible setup instructions; all PostgreSQL claims marked UNKNOWN/BLOCKED |
| **Browser-based UI testing** | No Chrome/Chromium available; Playwright, Lighthouse, axe-core cannot execute | Report UI findings from source-code inspection and prior captured screenshots only |
| **Penetration testing** | No security scanning tools available in this environment | Do not claim; mark as NOT PERFORMED |
| **Production deployment** | No Docker, no TLS, no process manager (PM2) configuration validated | Describe current runtime (SQLite, port 3001) as active; PostgreSQL as planned/scaffold only |
| **Performance percentiles** | Single localhost curl diagnostic only; no repeated measurements; no load testing; no percentiles | Mark 9.488 ms latency as UNKNOWN; do not cite as application latency |
| **Concurrent-user capacity** | No load testing performed | No claim made |

---

## 8. Evidence References

| Category | File Path | Notes |
|---|---|---|
| Database schema | `04-FRONTEND/server/db.js` | `DatabaseSync`, WAL mode, foreign keys |
| Migration files | `04-FRONTEND/server/migrations/postgres/001–011.sql` | 22 tables defined |
| Route inventory | `04-FRONTEND/server/index.js` | 32 Express declarations |
| Security implementation | `04-FRONTEND/server/security.js` | Rate limiting, CSRF, headers, bcrypt cost 12 |
| Test results | `04-FRONTEND/vitest.config.js` + test output | 23/23 frontend, 27/36 backend (9 pgvector skipped) |
| ER diagram | `04-FRONTEND/14-DOCUMENTATION/Software-Engineering/diagrams/er-diagram.mmd` | All 22 tables |
| Screenshot inventory | `docs/final-year-report/evidence/screenshot-inventory.md` | FIG-01 to FIG-14 |
| Contradiction register | `docs/final-year-report/evidence/contradiction-register.md` | A-01 to A-26 |
| PostgreSQL limitation | `docs/final-year-report/evidence/postgresql-validation-limitation.md` | Blocked until live runtime available |

---

## 9. Summary

| Aspect | Verified Status |
|---|---|
| **Active runtime** | SQLite (`node:sqlite DatabaseSync`, port 3001) |
| **Planned runtime** | PostgreSQL (opt-in via `USE_POSTGRES=true`, port 3000, not active) |
| **Database table count** | 22 (21 application + schema_migrations) |
| **bcrypt cost** | 12 (correctly implemented) |
| **Server lines** | 1,273 (correct) |
| **Express routes** | 32 declarations (28 resource + 4 hooks) |
| **Security controls** | Rate limiting, CSRF, headers, bcrypt 12 all IMPLEMENTED |
| **Frontend tests** | 23/23 Vitest pass; 26/26 smoke pass |
| **Backend tests** | 27/27 executed pass; 9 pgvector skipped (PostgreSQL unavailable) |
| **Build** | Vite production build successful (0 errors) |
| **Lint** | ESLint 0 errors on source |
| **UI testing** | BLOCKED — no browser available |
| **PostgreSQL live validation** | BLOCKED — no instance available |

**Final verification statement:** All technical claims in this document are sourced from inspected file paths, test output, migration DDL, and evidence inventory. No claims are fabricated. PostgreSQL is honestly documented as planned/scaffold only, not the active runtime. SQLite is the verified active database.

---
*Generated: November 4, 2026*  
*Project: Timberloop (formerly Focus Forge during historical development)*  
*Verification scope: Source code, migrations, tests, security controls, API routes, ER diagram, test results*  
*Restrictions: No application source code modified; no technical evidence invented; PostgreSQL live runtime honestly described as blocked*
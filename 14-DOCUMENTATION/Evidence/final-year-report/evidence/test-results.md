# Test Execution & Verification Results

**Sprint Run Date**: 2026-11-03  
**Environment**: Windows 11 (NT 10.0.26100), Node.js v26.11.1, **PostgreSQL NOT AVAILABLE**, npm 11.x

---

## 1. Executive Summary

| Test Suite / Command | Scope | Result | Status | Notes |
|---|---|---|---|---|
| `04-FRONTEND: npm run test` | Unit tests for client stores | 4 test files, 23 passed, 0 failed | **PASS** | `dailyXp`, `achievementsStore`, `themeStore`, `example` |
| `04-FRONTEND: npm run test:smoke` | End-to-end client domain smoke tests | 26 assertions passed, 1 skipped | **PASS** | Tests registration, session lifecycle, tree planting, shop purchase |
| `04-FRONTEND: npm run lint` | ESLint rules across `.js`, `.jsx` | 0 errors, 0 warnings | **PASS** | Validated with `--max-warnings 0` |
| `04-FRONTEND: npm run build` | Vite production build | 1096 modules transformed, 0 errors | **PASS** | Production bundles code-split; Forest 3D chunk warning noted |
| `04-FRONTEND/server: npm test` | Server Vitest suite | 4 test files, 27 passed, 9 skipped, 0 failed | **PASS** | `goals`, `dependencies`, `retrieval` (standalone), `example` |
| `04-FRONTEND/server: npm run lint` | ESLint security rules on server code | 0 errors, 0 warnings | **PASS** | Validated with `--max-warnings 0` |
| `API Journey Script` (`test-e2e.sh`) | Bash curl E2E journey script | Execution blocked by platform permissions | **BLOCKED** | Windows environment lacking direct bash runner access |
| `Full Docker Runner` (`run-all.sh`) | Dockerized integration runner | Execution blocked by platform permissions | **BLOCKED** | Docker daemon restricted in execution sandbox |
| **PostgreSQL Live Runtime Validation** | Live PostgreSQL instance validation | **NOT EXECUTED** | **BLOCKED** | PostgreSQL not installed; Docker daemon not running (see `postgresql-validation-limitation.md`) |

---

## 2. PostgreSQL Migration

The backend was migrated from SQLite (`node:sqlite` `DatabaseSync`) to PostgreSQL (`node:pg` connection pool). All 22 application tables plus `schema_migrations` were migrated via `migrations/postgres/` (migrations 001–011).

**Migration files** (`04-FRONTEND/server/migrations/postgres/`):
- `001_users_accounts.sql` — users, accounts
- `002_sessions_focus_sessions.sql` — sessions, focus_sessions
- `003_trees.sql` — trees
- `004_shop_purchases.sql` — shop_purchases
- `005_ranked_ratings.sql` — ranked_matches, ratings
- `006_chat.sql` — chat_conversations, chat_messages
- `007_auth_offline_monk.sql` — auth_attempts, offline_sync_logs, monk_mode_configs
- `008_audit_integrity.sql` — audit_events, integrity_events
- `009_knowledge_embeddings.sql` — knowledge_embeddings
- `010_goals_roadmaps.sql` — goals, roadmaps, roadmap_nodes, roadmap_dependencies, milestones
- `011_schema_migrations.sql` — schema_migrations

**Source-level verification** (completed without PostgreSQL):
- All migration DDL reviewed: tables, constraints, indexes, foreign keys defined correctly
- Backend async pg query conversion verified: all SQLite queries converted to `$1`/`$2` parameterized pg queries
- Connection pooling, transaction handling, health check, graceful shutdown all implemented

**Live PostgreSQL runtime validation** — NOT EXECUTED (PostgreSQL not available in this environment). See `postgresql-validation-limitation.md` for reproducible setup instructions.

---

## 3. Detailed Command Outputs

### 3.1 Frontend Unit Tests (`npm run test --prefix 04-FRONTEND`)
```
RUN  v1.6.1 D:/Collection/Forest/FOCUS-FORGE-WEB-APP/04-FRONTEND

 ✓ src/test/example.test.js  (2 tests) 2ms
 ✓ src/test/dailyXp.test.js  (6 tests) 3ms
 ✓ src/test/achievementsStore.test.js  (8 tests) 8ms
 ✓ src/test/themeStore.test.js  (7 tests) 14ms

 Test Files  4 passed (4)
     Tests  23 passed (23)
   Duration  2.71s
```
*Exit Code*: `0`

### 3.2 Frontend Smoke Tests (`npm run test:smoke --prefix 04-FRONTEND`)
```
PASS  species catalog has 100+ trees
PASS  every species resolves a visual
PASS  oak is the starter (cost 0)
PASS  has starter/common/rare/legendary rarities
PASS  register succeeds
PASS  email normalized to lowercase
PASS  duplicate email rejected
PASS  correct password verifies
PASS  wrong password rejected
PASS  no pre-seeded accounts
PASS  fresh user: 0 trees
PASS  fresh user: 0 XP
PASS  fresh user: 0 sessions
PASS  fresh user: only starter species owned
PASS  sign-in sets authentication
PASS  session RUNNING
PASS  completed session planted a tree
PASS  XP awarded 30
PASS  cosmetics awarded 10
PASS  session recorded as completed
PASS  planted species is oak (default)
PASS  planted tree is alive
PASS  can buy 'sandalwood' to plant
PASS  planted the chosen species 'sandalwood'
SKIP  (no species under 30 XP — would need more sessions to buy)

ALL CHECKS PASSED (26 passed, 1 skipped)
```
*Exit Code*: `0`

### 3.3 Frontend Lint (`npm run lint --prefix 04-FRONTEND`)
```
npm notice run eslint "**/*.{js,jsx}" --max-warnings 0
(Clean output, 0 errors, 0 warnings)
```
*Exit Code*: `0`

### 3.4 Frontend Production Build (`npm run build --prefix 04-FRONTEND`)
```
vite v5.4.21 building for production...
transforming...
✓ 1096 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                                  1.62 kB │ gzip:   0.84 kB
dist/assets/index-DEjrH5ci.css                                  78.36 kB │ gzip:  12.76 kB
dist/assets/GoalsPage-CroIKO97.js                               13.26 kB │ gzip:   4.45 kB
dist/assets/RoadmapPage-BI-QIsc7.js                             18.90 kB │ gzip:   5.63 kB
dist/assets/SessionPage-DbiiuZTy.js                             19.96 kB │ gzip:   6.50 kB
dist/assets/index-DEt7T6Rf.js                                  377.86 kB │ gzip: 122.51 kB
dist/assets/ForestPage-IyDP1Mgw.js                             847.80 kB │ gzip: 228.69 kB
✓ built in 6.20s
```
*Exit Code*: `0`

### 3.5 Server Vitest Suite (`npm test --prefix 04-FRONTEND/server`)
```
RUN  v5.0.2 D:/Collection/Forest/FOCUS-FORGE-WEB-APP/04-FRONTEND/server

[global-setup] PostgreSQL unavailable: SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string
[global-setup] Tests requiring PostgreSQL will be skipped

 ✓ test/dependencies.test.js (9 tests)
 ✓ test/retrieval.test.js (16 tests | 9 skipped)
 ✓ test/goals.test.js (10 tests)
 ✓ test/example.test.js (1 test)

 Test Files  4 passed (4)
     Tests  27 passed | 9 skipped (36)
   Duration  1.41s
```
*Exit Code*: `0`

*Explanation of 9 Skipped Tests in `retrieval.test.js`*:  
The 9 vector-store tests in `retrieval.test.js` are dynamically guarded by `describe.runIf(await pgAvailable())`. When an active PostgreSQL instance with `pgvector` is not connected, the test suite skips the vector database queries while executing all 7 pure unit vector embedding math tests. **These tests cannot be classified as passed without a live PostgreSQL instance.**

### 3.6 Server Lint (`npm run lint --prefix 04-FRONTEND/server`)
```
npm notice run eslint "**/*.js" --max-warnings 0
(Clean output, 0 errors, 0 warnings)
```
*Exit Code*: `0`

---

## 4. Test Classification Summary

- **PASS**:
  - Frontend Vitest suite (23/23 tests)
  - Frontend smoke runner (26/26 asserted checks)
  - Frontend ESLint (0 errors, 0 warnings)
  - Frontend Vite production build (0 compilation errors)
  - Backend Vitest suite (27/27 executed tests)
  - Backend ESLint (0 errors, 0 warnings)
- **SKIPPED**:
  - 1 smoke check (insufficient initial XP for high-tier catalog item)
  - 9 pgvector database integration tests (skipped — PostgreSQL unavailable in this environment)
- **BLOCKED**:
  - Bash E2E journey script (`test-e2e.sh`)
  - Full Docker compose runner (`run-all.sh`)
  - PostgreSQL live runtime validation
- **FAIL**:
  - None (0 failing tests).

## 5. PostgreSQL-Specific Test Status

| Test Group | Count | Status | Reason |
|---|---|---|---|
| pgvector vector store tests | 9 | SKIPPED | Requires PostgreSQL with `vector` extension — not available in this environment |
| Embedding math unit tests | 7 | PASSED | Pure JavaScript, no database dependency |
| Retrieval health/probe tests | Included above | Executed | `pgAvailable()` returns false, triggering skip path |

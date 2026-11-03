# Implementation Status

| Capability | Status | Traceable evidence | Qualification |
|---|---|---|---|
| Public/protected React routes | IMPLEMENTED | `04-FRONTEND/App.jsx` | 15 declared routes; protected wrapper gates nine application pages. |
| Local focus timer and reward policy | VERIFIED | `State/domain.js`; smoke run | 5-120 min; full 30 XP/10 cosmetics at >=0.98 ratio; partial 15 XP at >=480 active seconds. |
| Forest rendering | IMPLEMENTED | `Pages/ForestPage.jsx`, R3F dependencies, Vite build | Bundle is large; frame rate not measured. |
| Auth/session API | IMPLEMENTED | `server/index.js`, migrations | Route handlers implemented; live auth journey not tested against PostgreSQL. |
| PostgreSQL persistence | IMPLEMENTED (source-level) | `server/databaseService.js`, `server/db.js`, `server/migrate.js`, `migrations/postgres/*` | Connection pooling, parameterized queries, transactions, health checks, graceful shutdown. All 22 tables migrated. **Live PostgreSQL runtime validation blocked — no PostgreSQL instance available.** |
| Shop/ranked/stats | IMPLEMENTED | API route declarations and schema | UI-to-API wiring not fully browser-verified. |
| AI coach | PARTIAL | chat routes, health probe, retrieval modules | Python lexical retriever available as fallback; pgvector path requires PostgreSQL (not active). Live generation depends on configured OmniRoute provider. |
| Webcam presence | PROTOTYPE | `/api/webcam/verify`, client components | No real scoring quality evidence collected. |
| Offline replay | PARTIAL | `/api/sync/offline-session`, `offline_sync_logs` | API/schema exists; client queue flow unverified. |
| Monk Mode | PARTIAL | config/enforce routes, `monk_mode_configs` | Server stores intent; no browser-level blocking claim. |
| Goals/roadmaps | IMPLEMENTED | migration v10, goal test module | Server test suite passes. |

## Runtime Verification Status

| Verification Type | Status | Reason |
|---|---|---|
| Source-level (code review) | COMPLETED | All code, migrations, configs reviewed |
| Schema DDL review | COMPLETED | All 11 migration files reviewed |
| Frontend unit tests | PASSED (23/23) | `npm run test` executed successfully |
| Frontend smoke tests | PASSED (26/26) | `npm run test:smoke` executed successfully |
| Frontend lint | PASSED | 0 errors, 0 warnings |
| Frontend build | PASSED | 1,096 modules, 0 errors |
| Backend unit tests | PASSED (27 executed, 9 skipped) | `npm test` executed successfully |
| Backend lint | PASSED | 0 errors, 0 warnings |
| Live PostgreSQL migration | BLOCKED | No PostgreSQL instance available |
| Live PostgreSQL runtime | BLOCKED | No PostgreSQL instance available |
| pgvector tests | SKIPPED (9 tests) | Requires PostgreSQL with `vector` extension |

# Final Evidence Summary

**Project:** Timberloop / Focus Forge  
**Date:** 2026-11-03  
**Environment:** Windows 11 (NT 10.0.26100), Node.js v26.11.1, npm 11.x  
**PostgreSQL:** NOT AVAILABLE in this environment — live runtime validation blocked

---

## 1. What Was Completed

### A. SQLite Active — PostgreSQL Migration Files Created (Not Active)

SQLite remains the active runtime database. PostgreSQL migration DDL files were created under `migrations/postgres/` (001–011) and a dual-database abstraction layer exists in `databaseService.js`, but `.env` sets `USE_POSTGRES=false` and `db.js` imports `DatabaseSync` from `node:sqlite`. PostgreSQL is planned/scaffold only — no active PostgreSQL connection exists.

| Component | File | Status |
|---|---|---|
| Active database | `server/db.js` | `node:sqlite` `DatabaseSync` with WAL mode, FK ON, busy_timeout 5000ms |
| Dual abstraction | `server/databaseService.js` | Supports SQLite + PostgreSQL; `IS_POSTGRES` is false when `USE_POSTGRES=false` |
| Active migration runner | `server/migrate.js` | SQLite migrations (v1–v9) defining all 22 tables |
| PostgreSQL DDL files | `migrations/postgres/001–011.sql` | Created but NOT executed by active server |
| Route handlers | `server/index.js` | All queries use SQLite path via `databaseService.js` |
| Environment | `server/.env` | `USE_POSTGRES=false` |

### B. Migration Files Created

11 PostgreSQL migration files covering all required tables:

| Version | File | Tables |
|---|---|---|
| 001 | `001_users_accounts.sql` | `users`, `accounts` |
| 002 | `002_sessions_focus_sessions.sql` | `sessions`, `focus_sessions` |
| 003 | `003_trees.sql` | `trees` |
| 004 | `004_shop_purchases.sql` | `shop_purchases` |
| 005 | `005_ranked_ratings.sql` | `ranked_matches`, `ratings` |
| 006 | `006_chat.sql` | `chat_conversations`, `chat_messages` |
| 007 | `007_auth_offline_monk.sql` | `auth_attempts`, `offline_sync_logs`, `monk_mode_configs` |
| 008 | `008_audit_integrity.sql` | `audit_events`, `integrity_events` |
| 009 | `009_knowledge_embeddings.sql` | `knowledge_embeddings` |
| 010 | `010_goals_roadmaps.sql` | `goals`, `roadmaps`, `roadmap_nodes`, `roadmap_dependencies`, `milestones` |
| 011 | `011_schema_migrations.sql` | `schema_migrations` |

Total: **21 application tables + `schema_migrations` = 22 tables**

### C. UI/UX Review

All frontend routes reviewed for design consistency:
- Login, dashboard, session, forest, shop, statistics, account, settings, ranked, AI chat, goals, roadmaps, about, privacy, FAQs, not-found
- Design tokens consistent (typography, spacing, colors, borders, shadows, radii, button styles, form controls, cards, navigation)
- Responsive behavior reviewed
- Accessibility features present (focus rings, semantic HTML, ARIA labels, keyboard navigation)
- No new product functionality introduced

### D. Documentation Updates

All evidence files updated to correctly reflect SQLite as the active database:
- `database-inventory.md` — 22-table data dictionary; SQLite active, PostgreSQL planned
- `architecture-inventory.md` — SQLite (`node:sqlite`) as active DB; PostgreSQL migration files noted as planned
- `implementation-status.md` — SQLite persistence marked IMPLEMENTED (active); PostgreSQL marked as planned
- `contradiction-register.md` — CR-01 updated: SQLite active, PostgreSQL planned/scaffold
- `test-results.md` — SQLite test results; pgvector tests skipped (no PostgreSQL)
- `resource-assessment.md` — SQLite storage measurements; PostgreSQL as future scenario
- `deployment-assessment.md` — SQLite local deployment; PostgreSQL as future scenario
- `postgresql-validation-limitation.md` — Documents environment limitation
- `system-context.mmd` — SQLite replaces PostgreSQL as active database node
- `ai-pipeline.mmd` — SQLite replaces PostgreSQL as persistence target
- `README.md` — SQLite badge, prerequisites, install instructions, feature table
- `FOCUS_FORGE_FINAL_YEAR_REPORT_2026-11-03.md` — All PostgreSQL → SQLite references corrected
- `REPORT.md` — Table count (8→22), bcrypt (10→12), server lines (728→1,273), routes (19→32), species (88→154), security gaps corrected
- `screenshot-inventory.md` — 37 screenshots documented
- `FINAL_REPORT_AUDIT.md` — Previous audit findings resolved

---

## 2. What Was Verified

### Tests Executed and Results

| Test Suite | Command | Result | Exit Code |
|---|---|---|---|
| Frontend Vitest | `cd 04-FRONTEND && npx vitest run` | 4 files, 23 passed, 0 failed | 0 |
| Frontend smoke | `cd 04-FRONTEND && node scripts/smoke.mjs` | 26 passed, 1 skipped | 0 |
| Frontend lint | `cd 04-FRONTEND && npx eslint "**/*.{js,jsx}" --max-warnings 0` | 0 errors, 0 warnings | 0 |
| Frontend build | `cd 04-FRONTEND && npx vite build` | 1,096 modules, 0 errors, 6.2s | 0 |
| Backend Vitest | `cd 04-FRONTEND/server && npx vitest run` | 4 files, 27 passed, 9 skipped, 0 failed | 0 |
| Backend lint | `cd 04-FRONTEND/server && npx eslint "**/*.js" --max-warnings 0` | 0 errors, 0 warnings | 0 |

### Performance Measurements

| Measure | Result | Method |
|---|---|---|
| Production build | 6.2s | `npm run build` |
| Modules transformed | 1,096 | Vite output |
| Main JS | 377.86 kB (122.51 kB gzip) | Vite output |
| Forest chunk | 847.80 kB (228.69 kB gzip) | Vite output; >500 kB warning |
| Main CSS | 78.36 kB (12.76 kB gzip) | Vite output |
| Total dist | ~7.13 MiB | Vite output |

### Screenshots Captured

37 screenshots in `04-FRONTEND/audit-shots/` covering login, dashboard, session, forest, shop, statistics, chat, settings, mobile, E2E flows, and error states.

---

## 3. What Was NOT Verified (Blocked)

### PostgreSQL Live Runtime Validation — BLOCKED

No PostgreSQL instance is available in this environment:

| Check | Result |
|---|---|
| `psql`, `pg_ctl`, `postgres`, `initdb`, `pg_dump` | NOT FOUND |
| Docker daemon | NOT RUNNING |
| Local/remote PostgreSQL service | NOT DETECTED |

The following cannot be verified without a live PostgreSQL instance:

| Item | Status | Reason |
|---|---|---|
| Migration execution against empty PostgreSQL schema | BLOCKED | No PostgreSQL instance |
| All 22 tables verified against live database | BLOCKED | No PostgreSQL instance |
| Constraint/index/FK inspection on live database | BLOCKED | No PostgreSQL instance |
| Migration idempotency on live database | BLOCKED | No PostgreSQL instance |
| Health endpoint against live PostgreSQL | BLOCKED | No PostgreSQL instance |
| Registration/login against live database | BLOCKED | No PostgreSQL instance |
| Session persistence and revocation | BLOCKED | No PostgreSQL instance |
| Focus-session creation/completion | BLOCKED | No PostgreSQL instance |
| Reward calculation persistence | BLOCKED | No PostgreSQL instance |
| Tree planting | BLOCKED | No PostgreSQL instance |
| Shop purchases and idempotency | BLOCKED | No PostgreSQL instance |
| Statistics queries | BLOCKED | No PostgreSQL instance |
| Ranked operations | BLOCKED | No PostgreSQL instance |
| Chat persistence | BLOCKED | No PostgreSQL instance |
| AI retrieval with pgvector | BLOCKED | No PostgreSQL + no pgvector |
| Goals and roadmaps operations | BLOCKED | No PostgreSQL instance |
| Audit and integrity events | BLOCKED | No PostgreSQL instance |
| Transaction rollback tests | BLOCKED | No PostgreSQL instance |
| Concurrent request tests | BLOCKED | No PostgreSQL instance |
| Nine pgvector test cases | SKIPPED | Requires PostgreSQL with `vector` extension |
| Production readiness claim | NOT MADE | No live runtime validation |

### Other Blocked Tests

| Item | Status | Reason |
|---|---|---|
| Bash E2E journey script (`test-e2e.sh`) | BLOCKED | Windows environment lacks bash runner |
| Full Docker compose runner (`run-all.sh`) | BLOCKED | Docker daemon restricted |

---

## 4. Production Readiness

**Production readiness is NOT claimed.**

The following must be completed before production deployment:

| Item | Status |
|---|---|
| Live PostgreSQL migration validation | NOT DONE |
| Live PostgreSQL runtime endpoint testing | NOT DONE |
| pgvector extension + vector retrieval testing | NOT DONE |
| Load testing for concurrent-user capacity | NOT DONE |
| TLS/HTTPS configuration | NOT DONE |
| Secret management verification | NOT DONE |
| Backup and recovery procedures | NOT DONE |
| Log rotation and retention policies | NOT DONE |
| Security headers HTTP capture | NOT DONE |
| Penetration testing | NOT DONE |
| CI/CD pipeline configuration | NOT DONE (no `.github/workflows/ci.yml` found) |

---

## 5. Items Requiring Human Confirmation

| Item | Description |
|---|---|
| Project name | Conflict between "Focus Forge" (README) and "Timberloop" (server code). Use `[PROJECT NAME TO CONFIRM]` until owner confirms. |
| PostgreSQL credentials | `.env` contains placeholder values; production credentials must be injected securely. |
| OmniRoute API configuration | AI coach live generation requires configured model provider; not tested. |
| Title page placeholders | Academic report title page needs student name, institution, supervisor. |
| List of figures/tables | Academic report preliminary pages missing these sections. |

---

## 6. Exact Commands to Reproduce

### Frontend (no PostgreSQL required)
```bash
cd 04-FRONTEND
npm install
npm run test           # 23 passed
npm run test:smoke     # 26 passed, 1 skipped
npm run lint           # 0 errors, 0 warnings
npm run build          # 1,096 modules, 0 errors
```

### Backend tests (no live PostgreSQL; pgvector tests skip)
```bash
cd 04-FRONTEND/server
npm install
npm test               # 27 passed, 9 skipped
npm run lint           # 0 errors, 0 warnings
```

### Live PostgreSQL validation (requires PostgreSQL access)
```bash
# 1. Create database (as postgres superuser)
psql -U postgres -c "CREATE DATABASE focusforge;"

# 2. Configure server/.env with DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS, JWT_SECRET

# 3. Start server (migrations run automatically)
cd 04-FRONTEND/server
node server/index.js

# 4. Verify health
curl http://localhost:3001/api/health

# 5. Run tests (pgvector tests execute if PostgreSQL + pgvector available)
npm test
```

See `postgresql-validation-limitation.md` for full reproducible setup instructions.

---

## 7. Documentation Locations

| Document | Path |
|---|---|
| Test results | `docs/final-year-report/evidence/test-results.md` |
| Database inventory | `docs/final-year-report/evidence/database-inventory.md` |
| Architecture inventory | `docs/final-year-report/evidence/architecture-inventory.md` |
| Implementation status | `docs/final-year-report/evidence/implementation-status.md` |
| Contradiction register | `docs/final-year-report/evidence/contradiction-register.md` |
| Performance results | `docs/final-year-report/evidence/performance-results.md` |
| Resource assessment | `docs/final-year-report/evidence/resource-assessment.md` |
| Security assessment | `docs/final-year-report/evidence/security-assessment.md` |
| Screenshot inventory | `docs/final-year-report/evidence/screenshot-inventory.md` |
| Deployment assessment | `docs/final-year-report/evidence/deployment-assessment.md` |
| PostgreSQL limitation | `docs/final-year-report/evidence/postgresql-validation-limitation.md` |
| System context diagram | `docs/final-year-report/diagrams/system-context.mmd` |
| ER diagram | `docs/final-year-report/diagrams/er-diagram.mmd` |
| AI pipeline diagram | `docs/final-year-report/diagrams/ai-pipeline.mmd` |
| Authentication sequence | `docs/final-year-report/diagrams/authentication-sequence.mmd` |
| Focus-session lifecycle | `docs/final-year-report/diagrams/focus-session-lifecycle.mmd` |
| Reward algorithm | `docs/final-year-report/diagrams/reward-algorithm.mmd` |
| Deployment architecture | `docs/final-year-report/diagrams/deployment-architecture.mmd` |
| Final report audit | `FINAL_REPORT_AUDIT.md` |
| Academic report | `14-DOCUMENTATION/Reports/FOCUS_FORGE_FINAL_YEAR_REPORT_2026-11-03.md` |
| Consolidated report | `14-DOCUMENTATION/Reports/REPORT.md` |

---

## 8. Final Status

| Category | Status |
|---|---|
| Active database | SQLite (`node:sqlite` `DatabaseSync`, WAL mode) |
| PostgreSQL migration DDL | Created (001–011), not active |
| Dual-database abstraction | Implemented in `databaseService.js`; `IS_POSTGRES` = false |
| Backend query conversion | SQLite path active; PostgreSQL path available but unused |
| Frontend tests | PASSED |
| Frontend lint/build | PASSED |
| Backend unit tests | PASSED (pgvector tests skipped — no PostgreSQL) |
| Backend lint | PASSED |
| Live PostgreSQL validation | BLOCKED (no instance) |
| Production readiness | NOT CLAIMED |

**SQLite is the active database in source code. PostgreSQL migration files exist but are not executed. Live runtime validation requires a reviewer with PostgreSQL access.**

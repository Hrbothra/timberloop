# Deployment Assessment

## 1. Environment Limitation

**PostgreSQL is not available in this execution environment.** No live PostgreSQL deployment, migration execution against a real instance, or runtime validation could be performed. All deployment figures below are engineering estimates, not measured values.

See `postgresql-validation-limitation.md` for reproducible setup instructions for a reviewer with PostgreSQL access.

## 2. Deployment Scenarios (ESTIMATED)

| Scenario | CPU/RAM | Disk | Database | Notes |
|---|---|---|---|---|
| **Minimum local development** | 2 cores, 4 GiB RAM | 2 GiB free | PostgreSQL 15+ | Node, Vite, PostgreSQL, browser, IDE; depends heavily on browser/IDE memory. |
| **Small deployment** | 2 vCPU, 4-8 GiB RAM | 20-50 GiB persistent | PostgreSQL (managed or self-hosted) | Single Node/PostgreSQL instance, backups and log retention; no concurrency guarantee. |
| **Growth-oriented deployment** | 4+ vCPU app tier, 8-16 GiB RAM | 100 GiB+ with monitoring | Managed PostgreSQL + object storage | Requires load testing, horizontal design, backup RPO/RTO, model-provider sizing before capacity commitments. |

## 3. Infrastructure Requirements

### Frontend hosting
- Static file hosting (Vite build output, ~7.13 MiB dist)
- CDN recommended for global asset delivery
- Node.js v26+ for build process

### Backend hosting
- Node.js v26+ runtime
- Express 4 server on configurable port (default 3001)
- Environment variables: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `JWT_SECRET`, `OMNIROUTE_*` (optional)
- CORS origins configurable via `FF_CORS`

### Database hosting
- PostgreSQL 15+ server
- `pgvector` extension optional (for vector similarity search)
- Database `focusforge` must exist before first server start
- Migrations run automatically on server startup via `server/migrate.js`

### Static asset storage
- Frontend build assets served statically (~7.13 MiB)
- No user-uploaded media storage currently implemented (webcam frames are transient, not stored)

### Backup storage
- PostgreSQL logical backups (`pg_dump`) recommended
- Backup retention policy not yet defined
- No automated backup mechanism implemented

### Logs and audit-event retention
- Structured JSON logging to stdout (via `security.js` `log()`)
- Audit events stored in PostgreSQL `audit_events` table
- Integrity events stored in `integrity_events` table
- No log rotation or retention policy implemented

### AI provider requirements
- Optional OmniRoute / OpenAI-compatible model server
- Environment variables: `OMNIROUTE_API_KEY`, `OMNIROUTE_BASE_URL`, `OMNIROUTE_MODEL`
- Local Python semantic retriever fallback available when provider unavailable

### Network requirements
- Backend: port 3001 (configurable via `PORT`)
- Frontend: port 5173 (Vite dev) or static hosting
- PostgreSQL: port 5432 (configurable via `DB_PORT`)
- CORS: configurable origins via `FF_CORS`

### Monitoring and maintenance
- Health endpoint: `GET /api/health` returns database status, retriever status, model provider status
- Database health check: `SELECT 1` via `healthCheck()`
- Pool statistics: `getDbStats()` returns totalCount, idleCount, waitingCount, max
- No external monitoring integration (Prometheus, Datadog, etc.) implemented

## 4. Deployment Dependencies

| Dependency | Version | Required? | Notes |
|---|---|---|---|
| Node.js | v26+ | Yes | Runtime for Express server and Vite build |
| npm | v11+ | Yes | Package management |
| PostgreSQL | 15+ | Yes | Primary application database |
| pgvector extension | — | Optional | Required for vector similarity search in `knowledge_embeddings` |
| Python 3 | — | Optional | Semantic retriever fallback when pgvector unavailable |
| OmniRoute/OpenAI-compatible server | — | Optional | Live AI coach generation; local fallback available without it |

## 5. Measured vs. Estimated

**Measured values:**
- Frontend production build: 1,096 modules, ~7.13 MiB dist, 6.2s build time
- Frontend tests: 23 passed, 4 files
- Backend tests: 27 passed, 9 skipped (pgvector), 4 files
- Lint: 0 errors, 0 warnings (frontend and server)

**Estimated values (NOT measured):**
- All CPU/RAM/disk figures in deployment scenarios
- Concurrent-user capacity (no load testing performed)
- Database size in production (depends on usage)
- API response latency (no production network/CDN testing)

## 6. Setup Instructions (Reviewer with PostgreSQL)

See `postgresql-validation-limitation.md`, Section 3, for step-by-step instructions to create the database, configure the server, run migrations, and verify runtime endpoints against a live PostgreSQL instance.

## 7. Production Readiness

**Production readiness is NOT claimed.** The following items require completion before production deployment:

- [ ] Live PostgreSQL migration validation against empty schema
- [ ] Live PostgreSQL runtime endpoint testing
- [ ] pgvector extension installation and vector retrieval testing
- [ ] Load testing for concurrent-user capacity
- [ ] TLS/HTTPS configuration
- [ ] Secret management (environment variables, not hardcoded)
- [ ] Backup and recovery procedures
- [ ] Log rotation and retention policies
- [ ] Security headers HTTP capture and verification
- [ ] Penetration testing
- [ ] CI/CD pipeline configuration (`.github/workflows/ci.yml` not found)

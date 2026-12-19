# Production readiness plan

## Scope and assumptions

- **Product:** Timberloop / Focus Forge helps students and knowledge workers build focus habits through timed sessions, server-authoritative rewards, a persistent forest, and supporting planning and statistics features. The AI coach and webcam checks are optional features; the current webcam score is documented in code as a mock.
- **Stack:** React 18 and Vite frontend; Express 4 backend; SQLite is the documented/default local store with PostgreSQL adapter and migrations; npm lockfiles are in `04-FRONTEND` and `04-FRONTEND/server`. Docker Compose and GitHub Actions are intended deployment and CI paths.
- **Required features:** Account registration/login/logout and sessions; focus sessions and rewards; forest and shop; statistics and ranked data; goals/roadmaps; optional coach/webcam features clearly represented according to their implementation status. Production requirements also include secure auth/session handling, ownership checks, bounded input, operational health, CI, backups, and deployment hardening.
- **Users/compliance:** Small public consumer SaaS handling account data. No payments or regulated data are assumed. Email delivery will use SMTP with credentials supplied by deployment. Hosting provider, launch volume, retention policy, and applicable privacy jurisdiction remain unspecified; confirm before changing provider-dependent or retention behavior.
- **Structure requirement:** Every maintained project subfolder must contain useful code or explanatory text. Empty/generated dependencies, build output, database volumes, caches, and test artifacts are excluded from source-folder checks. Route and service modules must have explicit boundaries and focused test seams.

## Discovery summary

- Primary runnable app and API are under `04-FRONTEND`; the API entry point is `04-FRONTEND/server/index.js`. `04-FRONTEND/server/databaseService.js` selects SQLite or PostgreSQL via `USE_POSTGRES`; product brief and README describe SQLite, while deployment docs describe PostgreSQL.
- UI code lives in `04-FRONTEND/{Pages,Components,State}` and `04-FRONTEND/src`; server routes are mostly in the entry point, with goals and roadmaps split into route modules. The API persists user, session, reward, forest, chat, and planning data.
- Existing tests include frontend Vitest tests and server Vitest tests. The repo also contains smoke, API, Playwright, webcam, and security scripts, though CI does not invoke the declared test commands consistently.
- GitHub Actions is in `.github/workflows/ci.yml`; frontend and backend container/deployment files are under `04-FRONTEND` and `13-DEVOPS` / `12-DEVOPS`. Several workflow and Compose paths point to locations that are absent in this checkout.
- Working tree discovery found **1,853** existing changed/untracked paths on branch `audit/phase5-fixes`. These are treated as user-owned; the plan is the only file added in this step. No tests or builds were run during discovery.

## Prioritized checklist

### Security findings (severity ranked)

- [x] **High — Registration reveals account existence.** Production requires SMTP-backed verification; duplicate and new registration responses are generic and do not create an authenticated session before verification.
- [x] **High — Bearer tokens are returned by default.** Register/login now omit bearer tokens by default; explicit exposure is limited to non-production when `FF_EXPOSE_BEARER=on`.
- [x] **High — Auth bootstrap lacked CSRF protection.** Register/login now reject foreign `Origin` values and cross-site Fetch Metadata while allowing configured origins, same-origin requests, and non-browser clients without those headers.
- [x] **High — No email verification or password recovery flow is present.** SMTP delivery, generic responses, and expiring hashed single-use tokens are implemented. Deployment still needs SMTP credentials and sender-domain setup.
- [x] **High — Request IDs were caller-controlled and request logs included query strings.** Request IDs are now generated server-side; request logs omit query strings and user IDs. `trust proxy` remains fixed at one hop and needs deployment confirmation.
- [x] **Medium — Production CORS fell back to development origins.** Development origins are now the default only outside production; same-origin production requests remain allowed.
- [x] **Medium — Login timing was not equalized for unknown accounts.** Unknown users now receive a dummy bcrypt comparison and the same 401 response as invalid passwords.
- [ ] **Medium — Input validation is inconsistent.** Auth email, username, and password lengths are now bounded, but multiple other route payloads are manually coerced or partially checked; no consistent boundary schema is evident. Add bounded schemas to public and expensive endpoints, including IDs, arrays, strings, and numeric ranges.
- [ ] **Medium — Rate limits are process-local.** `04-FRONTEND/server/security.js` stores limiter state in memory, so limits reset on restart and are not shared across replicas. Choose a shared store or explicitly constrain deployment to one instance until distributed limiting is configured.
- [x] **Medium — Webcam endpoint accepts 30 MB request bodies.** The parser is limited to 2 MB, decoded frames to 1.5 MB, and the route is rate-limited. The mock is clearly identified.
- [ ] **Medium — CSP permits inline styles.** Broad HTTPS connections were removed and provider/frame needs were narrowed. `style-src 'unsafe-inline'` remains for current app styling and needs a nonce/hash migration.
- [ ] **Low — Security controls and session policy are only partly evidenced.** Session rows have hashed tokens, revocation, and a seven-day expiry; no idle expiry or rotation on privilege change is evident. Define and test session lifetime and rotation policy.

### Correctness and missing features

- [x] Reconcile the active SQLite/PostgreSQL configuration with product and deployment documentation; local development uses SQLite and production requires PostgreSQL.
- [ ] Verify ownership checks and transaction boundaries on every mutation, especially shop purchases, session completion, ranked matches, goals, roadmaps, and offline replay.
- [ ] Replace mock webcam confidence with an honest unsupported/experimental result or a real model only after product approval; the current code derives confidence from frame size.
- [ ] Clarify whether AI coach, ranked competition, offline replay, and Monk Mode are launch requirements. Current docs disagree about their implementation status; offline sync currently records accepted payloads without replaying them.
- [ ] Decide account verification, password reset, deletion, and data-retention behavior. These require user-facing and email-provider decisions before implementation.

### Test gaps

- [x] Add route-level integration coverage for auth, session/reward, ownership, shop, and failure paths. Goals and roadmap focused route tests are in the server suite.
- [x] Add explicit security tests for auth response behavior, CSRF rejection, rate limits, oversized bodies, and cross-account ID access. Multi-replica limiter behavior remains untested because the deployment uses one instance.
- [ ] Add startup/configuration tests for missing or weak production secrets, invalid CORS, and database/readiness failures.
- [x] Align CI with real scripts: frontend and server lint/tests, builds, API/security smoke checks, browser journeys, and folder audit.
- [x] Add dependency audits to pull requests, with pinned immutable action references and lockfile coverage. Secret scanning remains open.

### Operations and delivery gaps

- [x] Repair CI working directories and cache paths to match the active project layout and scripts.
- [x] Repair production Compose and Dockerfile paths.
- [x] Make health/readiness fail when the database is unavailable.
- [x] Align startup validation with the selected database mode; production requires PostgreSQL, HTTPS app URL, and SMTP configuration.
- [x] Ensure backend container is non-root, has graceful shutdown, bounded service timeouts, and versioned migrations at startup.
- [x] Document backup and isolated restore verification for PostgreSQL.
- [ ] Add request/error metrics or tracing hooks, redact sensitive fields, and write basic alerting guidance.

### Execution phases (after approval)

1. **Security:** implemented and verified, with inline-style CSP and distributed rate limiting remaining open.
2. **Correctness:** database-mode consistency, ownership/transaction audit and fixes, health/readiness behavior, webhook/model handling only where behavior is defined.
3. **Missing features:** implement only launch-confirmed account recovery/verification or other feature scope after email/product decisions; document deferred prototypes accurately.
4. **Tests:** route integration and explicit security/failure-path coverage; repair CI test commands.
5. **Observability:** structured redacted logs, reliable request IDs, metrics/tracing hooks, readiness and alerting guidance.
6. **Performance:** profile evidence-based hotspots and address the documented large forest bundle if it remains material.
7. **Docs and delivery:** implemented for current single-instance Compose topology, README, runbook, and `SECURITY.md`.

For each approved phase, run the available typecheck, lint, tests, and production build, fix regressions, record command output, and make one commit on the current feature branch. Do not deploy or touch production data or credentials.

## Needs human review

- Confirm hosting provider and trusted reverse-proxy topology before setting production proxy/CORS behavior.
- Choose an email provider and sender domain before enabling verification or password reset.
- Confirm data retention/deletion requirements and privacy jurisdiction for student-facing accounts and optional webcam frames.
- Confirm whether webcam presence checks may remain a mock or should be disabled until a real model is approved.
- Confirm the launch feature set for AI coaching, ranked competition, offline replay, and Monk Mode where current docs conflict.

## Additional project-wide structure work

- [ ] Add a folder-content audit that checks maintained directories and excludes generated/runtime data.
- [ ] Add meaningful README or module files to intentional empty/asset-only source, test, integration, and documentation folders; remove obsolete empty placeholders only when they are not used by tooling or deployment.
- [ ] Split the Express entry point into cohesive app setup, middleware, route, and service modules with dependency injection so logic can be unit-tested without booting PostgreSQL or external AI/SMTP services.
- [ ] Align module boundaries with test types: pure unit tests for domain/services, route integration tests with isolated SQLite fixtures, and browser/E2E tests for primary user journeys.

## Phase 1 status

- **Implemented:** default bearer-token suppression, auth origin checks, auth endpoint rate limiting, bounded registration fields, generic/equalized login failures, server-generated request IDs, and request-log query redaction. Added unit coverage for origin checks and request IDs.
- **Verified:** server lint passed; server suite passed (51 tests, 9 PostgreSQL-dependent skips); isolated security tests passed (3 tests).
- **Blocked or partial:** registration still reveals duplicate emails pending email verification; rate limits remain process-local; CSP hardening needs an asset/provider inventory. The broader security smoke passed 12/21 checks, with remaining failures in existing session/schema/route behavior. Frontend lint, tests, and build also fail on pre-existing changed files; no changes were made to those files.
- **Commit:** not created. `server/index.js` and many unrelated files were already staged before Phase 1. Committing the file would include those unrelated changes; the isolated commit could not be constructed safely from the staged baseline.

## Production-readiness execution update (2026-12-16)

The phases above were executed across the active app at `04-FRONTEND` and the repository deployment, testing, and documentation paths. This update supersedes the earlier discovery snapshot and Phase 1-only status.

- **Security/authentication: implemented and verified.** Email verification and password reset use SMTP credentials, one-hour hashed single-use tokens, generic recovery responses, and session revocation on password reset. Production requires SMTP, HTTPS `APP_BASE_URL`, and PostgreSQL. Bearer tokens remain disabled by default; cookie auth, CSRF/origin checks, request IDs, redacted request logs, hardened CORS/CSP, bounded webcam input, session ID validation, bounded chat text, account-scoped replay keys, and chat/shop/auth rate limits are covered. The isolated security smoke passed 20/20 checks. Limiter state remains process-local; supported Compose topology is one API instance.
- **Correctness/data: implemented, with limits.** SQLite/PostgreSQL migrations are versioned and tested where available; SQL placeholder conversion preserves repeated indexes; health returns not-ready when the database is down; session reward and ownership paths have regression coverage. Offline sync records accepted payloads but does not replay session activity. Webcam checks remain an explicitly identified mock.
- **Missing account features: implemented.** Registration verification, resend, forgot-password, reset-password, and an email action page are wired through the SMTP service. Account deletion, retention schedule, and privacy jurisdiction are still product/legal decisions and are not implemented.
- **Testing/CI: implemented and verified locally.** CI runs lint, unit tests, builds, dependency audits, folder audit, API integration, browser journeys, and container configuration/build steps. Frontend suite: 59/59; server suite: 59 passed, 9 PostgreSQL-dependent skipped; security smoke: 20/20; API journey: 9 checks; browser QA: 10 checks; folder audit passed. Docker Desktop was unavailable locally, so PostgreSQL integration and container image builds need CI or a Docker-enabled host for final confirmation.
- **Operations/docs: implemented.** Compose paths, backend/frontend images, Node runtime, health checks, graceful shutdown, SMTP/PostgreSQL configuration, backup and restore runbook, `.env.example`, `README.md`, and `SECURITY.md` were aligned with the active app. No deployment was performed.
- **Structure/modularity: improved and audited.** Maintained folders now contain code or purpose-specific documentation; the folder audit passes. Auth, goal, and roadmap routes and several services have explicit module/test seams; frontend domain behavior and server services have focused unit tests. `server/index.js` still contains many route handlers, so full route extraction/high cohesion remains incomplete.
- **Performance: addressed at build configuration level.** The frontend build passes and large dependencies are split into chunks. No production traffic profile exists, so runtime profiling and capacity tuning remain open.
- **Still open for launch:** shared rate-limit storage before multiple API replicas; database-backed CI coverage when PostgreSQL is available; account deletion/retention/privacy decisions; SMTP sender domain and deployment secrets; proxy/TLS/DNS settings for the selected host; metrics/alert delivery and incident response; final product decisions on AI provider data handling, mock webcam UI, ranked features, and offline replay. These are recorded in `SECURITY.md` and the deployment runbook where applicable.

**Final local verification:** frontend lint, tests, and production build passed; server lint and tests passed; dependency audits reported zero known vulnerabilities; API, browser, security, Compose configuration, and folder-content checks passed. Docker image builds and PostgreSQL-specific tests could not run on this host. No commit was created because the checkout contains extensive pre-existing staged changes; staging was left untouched.

## PostgreSQL validation update (2026-12-18)

PostgreSQL now runs locally and the app uses it (`USE_POSTGRES=true` in `04-FRONTEND/server/.env`). The database is `timberloop` in the Docker container `focus-forge-postgres` (`pgvector/pgvector:pg16`), mapped to host port 55432 because a local `postgres.exe` service uses 5432.

- All 14 migrations applied cleanly; `/api/health` reports `db: up`, `retriever: up`, `retrieverBackend: pgvector`, 81 knowledge vectors.
- Server tests: 68/68 pass, including the 9 pgvector tests that were skipped before. `npm test` now loads `server/.env` connection defaults, and `test/globalSetup.js` creates the `timberloop_test` database when it is missing.
- The CI backend job passes the database variables to `npm test`, so the same PostgreSQL suite runs against the `pgvector/pgvector:pg16` service.
- API journey: 9/9 pass; browser QA: 14/14 pass; frontend lint passes; frontend tests: 59/59 pass; frontend build passes.
- The browser QA script now also checks the skip-to-content link, the 768px dashboard layout, milestone SVG icons, and the 320px account heatmap.
- `reindexKnowledgeBase()` waits for an in-flight init before it restarts, so the first server test run on a fresh test database passes.
- The frontend lint script runs ESLint from `04-FRONTEND/app`, so `src/` and `entry/` are inside the config base path; lint passes.

## Feature upgrade (2026-12-18)

- **AI Coach goal context:** `GET /api/coach/context` returns the user's active and paused goals with roadmap progress and the next unfinished step. `/api/chat/message` adds this as a `User context` system message for the model, and the local coach fallback answers goal, next-step, and priority questions from this real data. `ChatbotPage` shows the goals the coach can see as links to each roadmap.
- **Goals progress:** goal list and detail responses now include `node_count` and `completed_node_count`, so the Goals page shows step progress such as `2/4 steps · 50%`.
- **Coverage:** new server tests cover context formatting and goal-aware fallback replies (server suite 77/77); API journey 14/14; browser QA 16/16.

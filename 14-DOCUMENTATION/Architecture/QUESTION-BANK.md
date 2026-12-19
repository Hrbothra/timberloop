# Timberloop Question Bank

> Searchable Q&A grounded in the actual codebase at `D:\Collection\Forest\FOCUS-FORGE-WEB-APP`.
> Each answer states its implementation status: **Implemented** (in prod code), **Prototype** (backend/foundation wired but UI not connected), **Future** (designed/planned but not built), or **Discrepancy** (known mismatch between layers).
>
> File paths are relative to the repo root. `see:` links point to exact lines.

---

## A. Authentication & Accounts

**Q1. How are users authenticated?**
Local email+password only. Passwords are hashed with Argon2id (memoryCost 19 MiB, timeCost 2) in `05-BACKEND\Authentication\auth.js:52-57,182-198`. No OAuth, no Clerk, no NextAuth. A `POST /api/auth/register` and `POST /api/auth/login` exist (`05-BACKEND\API\routes\authRoutes.js:20,30`). Status: Implemented. `see: 05-BACKEND\Authentication\auth.js:52`

**Q2. How are sessions stored and transported?**
Server-side sessions in PostgreSQL (`06-DATABASE\Migrations\001_initial_schema.sql:27-51`). Only the SHA-256 hash of the session token is persisted — raw tokens are never stored (`05-BACKEND\Authentication\auth.js:207-216`). Cookies are HttpOnly, SameSite=Strict, and `__Host-` prefixed in production (`05-BACKEND\Authentication\auth.js:314-339`). Status: Implemented. `see: 06-DATABASE\Migrations\001_initial_schema.sql:27`

**Q3. Is there OAuth / Google / SSO login?**
No. The auth module has no OAuth provider integration; only Argon2id password auth. The frontend `userStore.js` confirms a zero-mock, register/sign-in-only flow with no social buttons (`04-FRONTEND\State\userStore.js:1-25`). Status: Future. `see: 05-BACKEND\Authentication\auth.js:374`

**Q4. What is the remember-me behaviour?**
"Remember me" is a Zustand storage toggle: when checked, identity persists to `localStorage`; when unchecked, it uses `sessionStorage` (cleared on tab close) (`04-FRONTEND\State\userStore.js:29-68`). Note: the server session always lasts 30 days regardless of this flag. Status: Implemented (with a caveat — token stored in frontend memory via `api.js:36`, not the cookie). `see: 04-FRONTEND\State\userStore.js:29`

**Q5. Is there password validation?**
Yes. Minimum 12 characters, max 128, not whitespace-only (`05-BACKEND\Authentication\auth.js:36-37,154-180`). The DB also enforces `password_hash <> ''` (`06-DATABASE\Migrations\001_initial_schema.sql:16`). Status: Implemented. `see: 05-BACKEND\Authentication\auth.js:154`

---

## B. Focus Sessions (Core Timer)

**Q6. How does the focus timer work?**
The frontend `sessionStore.js` runs the timer **fully locally** via `setInterval` (`04-FRONTEND\State\sessionStore.js:62,130-140`). It does **not** call the backend session endpoints (`POST /api/sessions`, `/api/sessions/:id/complete`, etc. at `05-BACKEND\API\routes\sessionRoutes.js:10,50`) during a live session — those exist but are unused. Status: Implemented (frontend only, backend API dormant). `see: 04-FRONTEND\State\sessionStore.js:56`

**Q7. What are the timer limits?**
Duration is clamped to 5–120 minutes, default 25 (`04-FRONTEND\State\domain.js:27-29`). Pause policy: max 1 pause, 60-second limit per pause (`04-FRONTEND\State\domain.js:19-24`, mirrored in backend `focus.js:8-14`). Status: Implemented. `see: 04-FRONTEND\State\domain.js:27`

**Q8. How does page-visibility abandonment work?**
When the tab is hidden while running, the session is auto-failed via `visibilitychange` (`04-FRONTEND\State\sessionStore.js:186-190`). Status: Implemented. `see: 04-FRONTEND\State\sessionStore.js:186`

**Q9. What happens on session completion?**
On the last tick, `_complete()` fires (`04-FRONTEND\State\sessionStore.js:142-171`): grants XP/cosmetics via `shopStore.applyReward`, plants a tree via `forestStore.addTree`, and records history via `statsStore.recordSession`. The reward math is `rewardEligibilityFor` in `domain.js:79-85` — full=30 XP / 10 cosmetics, partial=15 XP, none=0. Status: Implemented (locally). `see: 04-FRONTEND\State\sessionStore.js:142`

**Q10. Is there server-authoritative time?**
The backend `focus.js` domain has full server-authoritative logic (`activeFocusSeconds`, `server_authoritative: true` at `05-BACKEND\Business-Logic\domain\focus.js:53`), and the DB stores `server_authoritative BOOLEAN` (`06-DATABASE\Migrations\001_initial_schema.sql:123`). But the frontend never calls the session complete endpoint — it settles results locally. Status: Discrepancy (backend ready, frontend bypasses). `see: 05-BACKEND\Business-Logic\domain\focus.js:53`

---

## C. Forest & Tree Growth

**Q11. How many tree life stages are there, and what are they?**
Five: sapling → bush → shrub → small → mature. Frontend `domain.js:33-39` and backend `trees.js:11` both define `TREE_STAGES`. Status: Implemented. `see: 04-FRONTEND\State\domain.js:33`

**Q12. What are the tree growth thresholds?**
**DISCREPANCY.** The three layer definitions disagree:
- Backend `trees.js` (authoritative, server-side): `bush: 0.32, shrub: 0.64, small: 1` (`05-BACKEND\Business-Logic\domain\trees.js:13-18`)
- Frontend `domain.js` `stageForProgress` (per-session visual progress): `0.2 / 0.45 / 0.7 / 0.95` (`04-FRONTEND\State\domain.js:90-97`)
- Frontend `forestStore.addTree` (planted stage by outcome): completed→`small`, partial→`bush`, failed→`sapling` (`04-FRONTEND\State\forestStore.js:73`)

These serve different purposes (server authoritative vs. local preview) but the magic numbers are not consistent. Status: Discrepancy. `see: 05-BACKEND\Business-Logic\domain\trees.js:13`

**Q13. How are trees placed in the 3D forest?**
Deterministic coordinates using a seeded `hash01` jitter over a 6×6 grid. Both frontend `forestStore.js:36-52` and backend `trees.js:34-73` implement matching `pickFreePosition` logic (`GRID_PLOTS = 6`). Rotation and scale are also seeded. Status: Implemented (mirrored, but only frontend trees are currently rendered). `see: 04-FRONTEND\State\forestStore.js:36`

**Q14. Is there a tree maturity animation / transition?**
Frontend `forestStore.growTree` increments a tree to the next stage in `TREE_STAGES` (`04-FRONTEND\State\forestStore.js:100-109`). Backend `trees.js` has `advanceTreeStage` (`05-BACKEND\Business-Logic\domain\trees.js:181-215`) but it is not wired to a route. Status: Discrepancy (frontend can advance; backend has logic but no API). `see: 04-FRONTEND\State\forestStore.js:100`

---

## D. Economy, Shop & Cosmetics

**Q15. What currencies exist?**
Two tracked on the user: XP and cosmetic currency. Both are earned from focus sessions (`05-BACKEND\Business-Logic\domain\rewards.js:2,23-27`), stored in `user_balances` (`06-DATABASE\Migrations\001_initial_schema.sql:215-226`), and mirrored in frontend `shopStore:27-29`. Status: Implemented. `see: 05-BACKEND\Business-Logic\domain\rewards.js:2`

**Q16. How are cosmetics spent?**
**DISCREPANCY.** The frontend `shopStore.js` only sells **species unlocks** (tree types), purchasable with XP (`04-FRONTEND\State\shopStore.js:31-41, SHOP_COLLECTION at species.js:182-191`). The `cosmetics` balance is tracked but **never spent** — there are no cosmetic items (skins, backgrounds, etc.) in `SHOP_COLLECTION`. The backend `economy.js` is not present in the domain folder. Status: Discrepancy (currency tracked, nothing buys it). `see: 04-FRONTEND\State\shopStore.js:31`

**Q17. What species are available in the shop, and what do they cost?**
~110 species in `species.js:51-154`, decorated for shop at `species.js:182-191`. All cost XP (no cosmetics currency). Oak is free (starter). Costs range 0–190 XP. Rarities used: `common`, `rare`, `legendary`, `starter`. Status: Implemented (frontend catalog). `see: 04-FRONTEND\State\species.js:182`

**Q18. Does the database rarity constraint match the frontend species?**
**DISCREPANCY.** The DB `species_catalog` CHECK constraint only allows `rarity IN ('starter', 'rare', 'legendary')` (`06-DATABASE\Migrations\001_initial_schema.sql:242`), but the frontend `species.js` uses `rarity: 'common'` extensively (e.g., acacia, neem, mango). If seeded, `common` species would violate the constraint. Status: Discrepancy. `see: 06-DATABASE\Migrations\001_initial_schema.sql:242`

**Q19. How are purchases audited?**
Every purchase and currency change is logged: `purchases` table (`001_initial_schema.sql:268-282`) and `currency_transactions` table (`001_initial_schema.sql:287-301`) with idempotency keys. Status: Implemented. `see: 06-DATABASE\Migrations\001_initial_schema.sql:287`

**Q20. What is the wither mechanic?**
Failed sessions add +8 wither (out of 100 max); completed sessions repair -8 (`rewards.js:49-63`); `applyForestConsequence` is the single source. Frontend `forestStore` mirrors this at `forestStore.js:73-74,92`. The `wither` value lives on `user_balances` (`001_initial_schema.sql:219`) and is clamped 0–100. A tree is marked `alive: false` on failure (`forestStore.js:89`). Status: Implemented. `see: 05-BACKEND\Business-Logic\domain\rewards.js:49`

---

## E. Ranked Mode & Leaderboard

**Q21. Is ranked mode live?**
**DISCREPANCY.** The backend has full foundation: a `005_ranked_match_foundation.sql` migration, `rankedMatchRoutes.js` with 8 endpoints (`05-BACKEND\API\routes\rankedMatchRoutes.js:1-83`), `rankedMatchService.js`, and frontend `RankedPage.jsx`. However, the ranking calculation model itself is not implemented — `005` creates tables but the match scoring/seeding logic is placeholder. Status: Prototype (backend wired, frontend connected, scoring TBD). `see: 05-BACKEND\API\routes\rankedMatchRoutes.js:11`

**Q22. Does the leaderboard work?**
Yes. `GET /api/rankings` and `GET /api/ranked/leaderboard` serve a live leaderboard from `user_balances.xp` (`05-BACKEND\API\routes\rankingRoutes.js:20-21`, `06-DATABASE\Migrations\001_initial_schema.sql:228`). The frontend `RankedPage.jsx` consumes it. Status: Implemented. `see: 05-BACKEND\API\routes\rankingRoutes.js:20`

**Q23. How does ranked matchmaking work?**
**DISCREPANCERY.** The backend has `rankedMatchRoutes.js` with match CRUD (`POST /api/ranked/matches`, question/answer endpoints at lines 11–72), but the matchmaking queue, opponent selection, and question-generation logic are not implemented — these are placeholder stubs. The `07-AI` layer is intended to generate questions but is not wired in. Status: Future. `see: 05-BACKEND\API\routes\rankedMatchRoutes.js:11`

---

## F. Chatbot / AI Coach

**Q24. How is the chatbot wired to the AI?**
**DISCREPANCY.** The frontend `chatStore.js` expects `r.data.assistantMessage` in the response shape (`04-FRONTEND\State\chatStore.js:82`), but the backend `chatRoutes.js` defines `POST /api/chat/messages` → `addMessage` handler (`05-BACKEND\API\routes\chatRoutes.js:40-41`) without an implementation in the route file (it delegates to a service whose response shape is unverified). The AI provider abstraction `07-AI\Providers\provider-abstract.js:1` currently only exports `PROVIDERS = { local, openrouter, claude }` with `CURRENT = local` — a one-liner with no actual LLM call. Status: Prototype/Discrepancy. `see: 07-AI\Providers\provider-abstract.js:1`

**Q25. What AI providers are configured?**
Three stubs declared: `local` (free), `openrouter` (free), `claude` (paid). `CURRENT = local` (`07-AI\Providers\provider-abstract.js:1`). No embedding model, no retriever integration in the route. The `07-AI` folder has a Python semantic retriever script referenced conceptually but not invoked by the Node backend. Status: Future. `see: 07-AI\Providers\provider-abstract.js:1`

**Q26. Does the AI coach have knowledge of the codebase (RAG)?**
The `07-AI` folder contains a Python semantic retriever, but it is not imported or called by the backend's `chatRoutes.js`. The chatbot has no vector store, no embeddings, and no context retrieval wired in. Status: Future. `see: 05-BACKEND\API\routes\chatRoutes.js:40`

---

## G. Forest Visualization & 3D

**Q27. Is the 3D forest rendered?**
The 3D canvas component exists and consumes `forestStore.trees` (`04-FRONTEND\State\forestStore.js:60`), reading `speciesId`, `stage`, `position`, `rotationY`, `scale` from each tree (`forestStore.js:79-90`). Only oak has a GLB asset (`04-FRONTEND\public\assets\trees\oak-lifecycle.glb`), but tree growth stages within the GLB are not visually verified against the stage thresholds. Status: Implemented (3D render, single species asset). `see: 04-FRONTEND\State\forestStore.js:68`

**Q28. Is there an SVG fallback rendering?**
Yes — `species.js:165-179` `speciesVisual()` returns structured visual data (canopy family, sway, foliage/trunk themes, leafSize) intended for an SVG renderer (`TreeArt`). The renderer itself is not confirmed present. Status: Implemented (data layer) / Future (renderer). `see: 04-FRONTEND\State\species.js:165`

---

## H. Statistics & Analytics

**Q29. What statistics are tracked?**
Sessions, XP, wither, and forest history are stored via `focus_sessions`, `user_balances`, and `tree_progression_history` tables (`06-DATABASE\Migrations\001_initial_schema.sql:103,215,191`). The backend `statistics.js` domain and `statsRoutes.js` (`GET /api/statistics`) compute aggregates. Frontend `statsStore.js` caches history. Status: Implemented (foundation). `see: 05-BACKEND\API\routes\statsRoutes.js:10`

**Q30. Is there user-facing analytics or telemetry?**
No client-side telemetry (no posthog, amplitude, or segment). The `integrityRoutes.js` (`05-BACKEND\API\routes\integrityRoutes.js:10`) logs integrity/vitals server-side via `POST /api/integrity/events`. Status: Implemented (server-side only). `see: 05-BACKEND\API\routes\integrityRoutes.js:10`

---

## I. Monk Mode / Blocker

**Q31. Is the website-blocking enforcement live?**
**DISCREPANCY.** The backend has `monkModeRoutes.js` (`GET/PUT /api/monk-mode/config` at `05-BACKEND\API\routes\monkModeRoutes.js:9,14`) and `monkModeService.js`, plus `004_monk_mode_foundation.sql`. The config can be saved, but the actual **blocking enforcement** (intercepting browser navigation to blacklisted sites) is not implemented — there is no browser extension or proxy-level blocking wired. Status: Prototype. `see: 05-BACKEND\API\routes\monkModeRoutes.js:9`

---

## J. Offline & Sync

**Q32. Is offline mode supported?**
The frontend timer is **inherently offline** — it runs on `setInterval` with no network dependency (`04-FRONTEND\State\sessionStore.js:62`). `useForestStore` and `useShopStore` persist via Zustand `persist`. Status: Implemented (timer offline by design). `see: 04-FRONTEND\State\sessionStore.js:62`

**Q33. What happens when the user reconnects?**
**DISCREPANCY.** The backend has `POST /api/sync/offline-session` (`05-BACKEND\API\routes\syncRoutes.js:9`) and an `offline_sync_logs` table (`06-DATABASE\Migrations\001_initial_schema.sql:329`), plus `offlineSyncService.js`. However, the frontend `sessionStore` never calls the sync endpoint — it records sessions locally in `statsStore` and does not queue them for upload. The reconnect/sync reconciliation logic is not wired. Status: Future. `see: 05-BACKEND\API\routes\syncRoutes.js:9`

---

## K. Database & Schema

**Q34. What database is used?**
PostgreSQL 16 (`12-DEVOPS\Docker\docker-compose.yml:60`, `docker-compose.prod.yml:65`). Node.js connects via the `pg` pool (`07-AI`... no — backend uses `pg` directly; see `05-BACKEND` deps). Migrations run via `node 06-DATABASE/migrate.js` (`04-FRONTEND\package.json:17`). Status: Implemented. `see: 06-DATABASE\Migrations/001_initial_schema.sql:1`

**Q35. Are there foreign-key enforcements?**
Yes — all core tables have `ON DELETE CASCADE` or `RESTRICT` on user_id, session_id, task_id, tree_id references. E.g., `sessions_user_id_fk` cascades (`001_initial_schema.sql:36-38`), `saplings_focus_session_id_fk` cascades (`001_initial_schema.sql:172-174`). Status: Implemented. `see: 06-DATABASE\Migrations\001_initial_schema.sql:36`

**Q36. Are there row-level security policies?**
Yes — `006_rls_policies.sql` exists and is applied after the base schema. It scopes all queries to `auth.uid()`. Status: Implemented. `see: 06-DATABASE\Migrations\006_rls_policies.sql`

---

## L. Routing & Navigation

**Q37. Where is WebcamPage used?**
**DISCREPANCY.** `WebcamPage.jsx` exists in `04-FRONTEND\Pages` but is **not** imported or linked in `App.jsx` (`04-FRONTEND\App.jsx:1-99`). It is an orphaned page with no route. Status: Discrepancy. `see: 04-FRONTEND\App.jsx:8-25`

**Q38. What is the root redirect logic?**
Unauthenticated → `/login`; authenticated → `/dashboard` (`04-FRONTEND\App.jsx:49-52,65`). `/home` is accessible without auth; `/login` and `/home` suppress the navbar (`App.jsx:31`). Status: Implemented. `see: 04-FRONTEND\App.jsx:50`

**Q39. Are routes code-split?**
Yes — all protected and secondary routes use `lazy(() => import(...))` with `<Suspense>` (`04-FRONTEND\App.jsx:7-25`). Only `AuthPage` is eagerly loaded. Status: Implemented. `see: 04-FRONTEND\App.jsx:12`

---

## M. DevOps & Hosting

**Q40. How is the app containerized?**
Multi-stage Docker: frontend builds in `node:20-alpine` then serves via `nginxinc/nginx-unprivileged:alpine` on port 8080 (`04-FRONTEND\Dockerfile:1-43`); backend builds in `node:20-alpine` with `dumb-init` as PID 1 (`13-DEVOPS\Docker\Dockerfile.backend:1-50`); dev variants exist too. All run as non-root (`USER node` / `USER nginx`). Status: Implemented. `see: 04-FRONTEND\Dockerfile:5`

**Q41. What does docker-compose.yml provide?**
Local dev stack: `frontend` (Vite dev server :5173, mounts source), `backend` (:3000, depends on postgres), `postgres:16-alpine` bound to loopback only (`:5432`). Healthchecks on all three (`12-DEVOPS\Docker\docker-compose.yml:1-86`). Status: Implemented. `see: 12-DEVOPS\Docker\docker-compose.yml:58`

**Q42. What does the production compose file do?**
`docker-compose.prod.yml` mirrors networks: `frontend-net` (Nginx ↔ API) and `backend-net` (API ↔ Postgres, `internal: true` so the DB is unreachable from the frontend network) (`12-DEVOPS\Docker\docker-compose.prod.yml:92-99`). Only port 8080 is exposed to host; backend and postgres have **no** host ports. Status: Implemented. `see: 12-DEVOPS\Docker\docker-compose.prod.yml:96`

**Q43. How is the reverse proxy (Nginx) configured?**
`04-FRONTEND\nginx.conf:1-65` — serves static `/assets/` with 1-year immutable cache, proxies `/api/` to the backend container with Upgrade/Connection headers (for SSE/future WS), and falls back to `index.html` for SPA routing. Strong security headers including a restrictive CSP. Status: Implemented. `see: 04-FRONTEND\nginx.conf:33`

**Q44. What environment variables are needed?**
Defined in `10-CONFIG\.env.example` (`10-CONFIG\.env.example:1-63`), split into public (`VITE_*` — embedded at build, visible in browser) and private (server). Key vars: `VITE_API_URL`, `DATABASE_URL`, `POSTGRES_*`, `DB_POOL_MAX`, `DB_SSL`. Status: Implemented. `see: 10-CONFIG\.env.example:15`

**Q45. What is the dev-server proxy target?**
Vite proxies `/api` to `http://localhost:3001` (`04-FRONTEND\vite.config.js:26` `VITE_PROXY_TARGET`). The backend compose maps the API to port 3000 (`12-DEVOPS\Docker\docker-compose.yml:36`). This is a **port mismatch** — the proxy points at 3001 but the backend listens on 3000 unless overridden. Status: Discrepancy. `see: 04-FRONTEND\vite.config.js:26`

**Q46. Are there integration tests?**
Yes — `package.json` script `test:integration:docker` runs via `scripts/run-integration-with-docker.js` against an ephemeral Postgres (`12-DEVOPS\Docker\docker-compose.integration.yml:1-16`, port 5433, tmpfs). Status: Implemented. `see: 12-DEVOPS\Docker\docker-compose.integration.yml:1`

---

## N. Security

**Q47. How are passwords stored?**
Argon2id with centralized parameters (`auth.js:52-57`). The DB enforces `password_hash <> ''` but has no length/complexity CHECK. Status: Implemented. `see: 05-BACKEND\Authentication\auth.js:52`

**Q48. How are session tokens secured?**
Raw tokens are never persisted — only SHA-256 hashes (`auth.js:214-216`). Sessions have both idle (7-day) and absolute (30-day) expiries (`auth.js:42-44`). Cookies use `Secure`, `HttpOnly`, `SameSite=Strict`, and `__Host-` prefix in production (`auth.js:324-334`). Status: Implemented. `see: 05-BACKEND\Authentication\auth.js:332`

**Q49. What security headers are set?**
Nginx sets `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (camera/mic/etc. disabled), and a restrictive CSP (`04-FRONTEND\nginx.conf:21-29`). The CSP allows `'unsafe-inline'` for CSS (Tailwind) but restricts scripts/img styles. Status: Implemented. `see: 04-FRONTEND\nginx.conf:21`

**Q50. Is HTTPS required?**
In production (`NODE_ENV=production`), the `__Host-` cookie prefix is only valid over HTTPS, and the cookie is set with `Secure` (`auth.js:332-334`). The `.env.example` notes HTTPS is mandatory (`10-CONFIG\.env.example:62`). Locally, HTTP is used (port forwarding). Status: Implemented (production-enforced). `see: 05-BACKEND\Authentication\auth.js:319`

**Q51. Are API requests rate-limited?**
No. The backend `server.js` has no rate-limiting middleware — only body-size limiting (1 MB) and a custom router (`05-BACKEND\API\server.js:356-377`). Status: Future. `see: 05-BACKEND\API\server.js:46`

---

## O. SEO & Metadata

**Q52. Is there a robots.txt?**
No `robots.txt` exists anywhere in the repo. Status: Future. `see:` (none found)

**Q53. Is there a sitemap?**
No `sitemap.xml` exists. Status: Future. `see:` (none found)

**Q54. What SEO metadata is in the HTML?**
`04-FRONTEND\index.html:1-14` has a `<title>` ("Focus Forge"), a `<meta name="viewport">`, and a `<meta name="description">` ("Focus Forge — grow your forest, forge your focus."). A branding comment notes the working name. There are **no** Open Graph (`og:*`) tags, **no** Twitter Card tags, **no** canonical link, and **no** JSON-LD structured data. Status: Future (minimal only). `see: 04-FRONTEND\index.html:7`

**Q55. Is there a web app manifest?**
No `manifest.json` or `.webmanifest` file exists in `04-FRONTEND/public` (only `oak-lifecycle.glb`). Status: Future. `see:` (none found)

---

## P. Performance & Build

**Q56. Is the frontend a SPA?**
Yes — Vite builds to `dist` (`vite.config.js:31-34`), served as static files behind Nginx with SPA fallback (`nginx.conf:58-64`). Status: Implemented. `see: 04-FRONTEND\vite.config.js:31`

**Q57. Are assets cached?**
Hashed assets under `/assets/` get 1-year immutable cache (`nginx.conf:50-56`); `index.html` is no-cache (`nginx.conf:63`). Status: Implemented. `see: 04-FRONTEND\nginx.conf:51`

**Q58. Are there font files?**
No custom fonts are shipped — the UI uses system fonts via Tailwind. Status: Implemented (system fonts). `see: 04-FRONTEND\tailwind.config.js`

**Q59. Are dependencies pinned?**
The frontend has no `package-lock.json` committed (the Dockerfile copies it: `04-FRONTEND\Dockerfile:15`, but the file isn't in the listed structure). The backend uses `npm ci --omit=dev` (`13-DEVOPS\Docker\Dockerfile.backend:18`). Status: Discrepancy (Dockerfile assumes lockfile that may not be committed). `see: 04-FRONTEND\Dockerfile:15`

---

## Q. Configuration & Env

**Q60. How many layers exist, and what is each?**
`01-REPORT-DATA`, `02-PRODUCT`, `03-DESIGN`, `04-FRONTEND`, `05-BACKEND`, `06-DATABASE`, `07-AI`, `08-INTEGRATIONS`, `09-FRAMEWORKS` (appears twice as `09-RESOURCES`), `10-CONFIG` (and `11-SECURITY`), `12-DEVOPS`, `13-DOCUMENTATION` (appears twice as `12-TESTING`, `13-DOCUMENTATION`), `14-DOCUMENTATION`, `15-DEBUGGING`, `15-RULE-BOOK`, `16-ARCHIVE`. The doubled-numbered folders (`09-FRAMEWORKS` vs `09-RESOURCES`, `12-TESTING`/`13-DOCUMENTATION` vs `12-DEVOPS`/`13-DOCUMENTATION`) indicate a partially reorganized repo. Status: Discrepancy (folder numbering duplicated). `see:` (repo root structure)

**Q61. Is there an AGENTS.md or kilo.json?**
Per environment: yes, at `.kilo/command/*.md`, `.kilo/agent/*.md`, `kilo.json`, and `AGENTS.md` (`Environment Details`). These configure Kilo agent behavior, not the app. Status: Implemented. `see: kilo.json`

---

## R. AI & Machine Learning

**Q62. What is the AI stack?**
`07-AI/Providers/provider-abstract.js:1` declares three providers (`local`, `openrouter`, `claude`) but `CURRENT = local` with no implementation. There is a Python semantic retriever referenced in `07-AI` conceptually but no embeddings service, no vector DB, and no import chain from the Node backend. Status: Future. `see: 07-AI\Providers\provider-abstract.js:1`

**Q63. Is there any ML model serving?**
No. No TF/ONNX/PyTorch dependencies in `package.json` (`04-FRONTEND\package.json:26-35` — deps are just `argon2`, `motion`, `pg`). No model artifacts in `07-AI`. Status: Future. `see: 04-FRONTEND\package.json:26`

---

## S. Testing

**Q64. How are tests run?**
`package.json:9-13` — `npm run test` runs `node --test` against `11-TESTING/Test-Cases/test/**/*.test.js`; integration tests separate; coverage via `--experimental-test-coverage`. Status: Implemented (test scaffold exists). `see: 04-FRONTEND\package.json:9`

**Q65. Are tests actually populated?**
The test file glob `11-TESTING/Test-Cases/test/**/*.test.js` exists as a script target, but whether actual test cases are written is not confirmed. Status: Future (scaffold only). `see: 04-FRONTEND\package.json:9`

---

## T. Integrations

**Q66. Is there a Spotify integration?**
No. No Spotify client ID/secret in `.env.example`, no Spotify route in `server.js` imports (`05-BACKEND\API\server.js:23-35`). Status: Future. `see: 10-CONFIG\.env.example`

**Q67. Are there third-party analytics?**
No (see Q30). No posthog, amplitude, mixpanel, or Plausible. Status: Future. `see:` (none)

---

## U. Infrastructure Networking Notes

**Q68. Can the frontend reach the database?**
No — in prod compose, Postgres is on `backend-net` (internal: true) and the frontend is on `frontend-net`; the backend joins both (`docker-compose.prod.yml:54-55`). The frontend container only sits on `frontend-net`. Status: Implemented (network-isolated). `see: 12-DEVOPS\Docker\docker-compose.prod.yml:54`

**Q69. What happens if the backend is unreachable?**
The Vite proxy targets `localhost:3001` (`vite.config.js:26`) but the backend listens on 3000 (per compose). In production, Nginx proxies `/api` to the backend container on its internal port. Status: Discrepancy (dev proxy port mismatch). `see: 04-FRONTEND\vite.config.js:26`

---

## V. App Identity & Naming

**Q70. Is the app name consistent?**
**DISCREPANCY.** The working directory and several docs say "Timberloop," but the app's own HTML title and env config say "Focus Forge" (`index.html:7`, `10-CONFIG\.env.example:19`). The npm package is named `forest-forge` (`04-FRONTEND\package.json:2`). Status: Discrepancy. `see: 04-FRONTEND\index.html:7`

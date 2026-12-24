# Threat model: Timberloop
<!-- threat-model-format: 1 -->
<!-- Draft written 2026-12-21. Owners have not reviewed it yet. -->

## System
Timberloop is a focus timer web app. A React single-page app calls an Express JSON API. The API stores data in SQLite (local default) or PostgreSQL 16 with pgvector (production). The AI coach calls a local Ollama model or an optional OpenAI-compatible provider. Production runs Nginx in front of the API and publishes only the Nginx port. Tests, docs and legacy folders do not ship.

## Principals
- P1 Anonymous internet user: has no session. Controls request bodies, query strings, headers and paths to the public auth routes and the frontend.
- P2 Signed-in user (member): has a session cookie for one account. Controls request bodies and query strings on user routes, camera frames, chat text, goal and roadmap content, and client-side game claims.
- P3 Admin: a member with role `admin`. Controls admin API requests (user list, role changes, activity).
- P4 Operator: owns deployment settings, environment variables, database and SMTP credentials, and the Docker/Nginx configuration. Trusted.

## Assets
- A1 Account access: a session or password that belongs to another user.
- A2 Private user data: goals, roadmaps, chat history, focus history, forest, statistics.
- A3 Economy and rank: XP, cosmetic points, species ownership, ratings and leaderboard position.
- A4 Service integrity and availability: API process, database, AI quota and logs.
- A5 Infrastructure secrets: database password, SMTP password, model provider key, session data.

## Wanted
- W1 Auth or authorization bypass: an anonymous or regular user reads or writes another user's data or reaches an admin route. Where: S1, S2, S3.
- W2 Reward or economy manipulation: XP, cosmetic currency, species ownership or rating changed by a client claim instead of a server-checked action. Where: S2.
- W3 Session and account lifecycle defects: a revoked or expired session still accepted, reset tokens reusable, role escalation. Where: S1, S3.
- W4 Injection: SQL, HTML/script, command or prompt injection that reaches another user or a server action. Where: S1, S2, S3, S4, S5.
- W5 Secret or internal detail exposure in production responses, builds or container images. Where: S1, S6.
- W6 Abuse limits: missing or bypassed rate limits, brute force, or resource exhaustion with concrete damage. Where: S2, S4.

## Not wanted
- N1 A report about the mock webcam score as a biometric flaw. Reason: the response states it is a mock and no image is stored. Source: `04-FRONTEND/server/index.js` `/api/webcam/verify`.
- N2 Demo credentials in local seed data. Reason: documented local-only seed; production seeding is blocked by `scripts/seed.js`. Source: `README.md`, `04-FRONTEND/server/scripts/seed.js`.

## Validation
- V1 A finding names the request path, the principal, the code path and the concrete data or state the attacker gains.
- V2 Use bounded local checks only: unit tests, security smoke against a throwaway SQLite database, and phase tests. Do not probe a deployed endpoint or production data.

## Surfaces
### S1 Authentication and session API
- paths: `04-FRONTEND/server/routes/auth.js`, `04-FRONTEND/server/security.js`
- reached by: P1, P2
- input: email, password, tokens, cookies, headers
- invariants:
  - I1 Passwords are stored only as bcrypt hashes. Enforced: `04-FRONTEND/server/routes/auth.js` `router.post('/register')`.
  - I2 Session tokens are stored as SHA-256 hashes and checked for expiry and revocation. Enforced: `04-FRONTEND/server/index.js` `requireAuth`.
  - I3 Mutating requests need a matching CSRF cookie and header, except the auth bootstrap routes. Enforced: `04-FRONTEND/server/index.js` global CSRF middleware, `04-FRONTEND/server/security.js` `csrfProtect`.
  - I4 Failed logins are limited per email and per IP. Enforced: `04-FRONTEND/server/routes/auth.js` `router.post('/login')`, `04-FRONTEND/server/security.js` `rateLimit`.
  - I5 Rate limits keep counting when the shared store fails, and refuse the request if the local fallback also fails. Enforced: `04-FRONTEND/server/security.js` `rateLimit`.
- sinks: session creation, account creation, email links, session revocation.

### S2 User data API (sessions, forest, shop, ranked, stats, sync, monk mode)
- paths: `04-FRONTEND/server/index.js`, `04-FRONTEND/server/services/validation.js`
- reached by: P2
- input: JSON bodies, query strings, path ids, base64 camera frames
- invariants:
  - I6 Every route except `/api/health` and auth bootstrap requires a valid session. Enforced: `04-FRONTEND/server/index.js` `requireAuth`.
  - I7 Rows are filtered by the session user's id. Enforced: `04-FRONTEND/server/index.js` session, forest, shop, chat and stats handlers.
  - I8 Session rewards are computed on the server and capped at 300 XP per UTC day. Enforced: `04-FRONTEND/server/index.js` `/api/session/complete` `DAILY_XP_CAP`.
  - I9 Tree planting requires an owned species and uses the linked session outcome; one tree per session. Enforced: `04-FRONTEND/server/index.js` `POST /api/forest/tree`.
  - I10 Self-reported ranked results change no XP and no rating. Only server-verified duels settle rating and XP, after the server finds a completed focus session inside the duel window. Enforced: `04-FRONTEND/server/routes/ranked.js` `POST /api/ranked/match`, `POST /api/ranked/duels/:id/complete`, `04-FRONTEND/server/services/rankedService.js` `settleVerifiedDuel`.
  - I11 Request bodies are bounded (100 KB default, 2 MB webcam route, 1 MB Nginx). Enforced: `04-FRONTEND/server/index.js` body parsers, `04-FRONTEND/deploy/nginx/nginx.conf`.
- sinks: database writes, XP and cosmetic balances, tree rows, ranked rows, audit log.

### S3 Goals, roadmaps and admin API
- paths: `04-FRONTEND/server/routes/goals.js`, `04-FRONTEND/server/routes/roadmaps.js`, `04-FRONTEND/server/routes/admin.js`, `04-FRONTEND/server/services/goalService.js`, `04-FRONTEND/server/services/roadmapService.js`, `04-FRONTEND/server/services/roadmapAi.js`
- reached by: P2, P3
- input: goal fields, roadmap nodes, dependencies, query strings
- invariants:
  - I12 Goal and roadmap queries scope by `req.user.id`. Enforced: `04-FRONTEND/server/services/goalService.js`, `04-FRONTEND/server/services/roadmapService.js`.
  - I13 Admin routes require `role = 'admin'`, block self-demotion and keep at least one admin. Enforced: `04-FRONTEND/server/routes/admin.js` `requireAdmin`, `PATCH /users/:id`.
  - I14 Roadmap dependencies reject self, duplicate, cross-roadmap and circular edges. Enforced: `04-FRONTEND/server/services/roadmapService.js` `addDependency`.
- sinks: AI model call for roadmap generation, admin role update, audit log.

### S4 AI coach and knowledge retrieval
- paths: `04-FRONTEND/server/index.js`, `04-FRONTEND/server/retriever.js`, `04-FRONTEND/server/services/ollamaChat.js`, `04-FRONTEND/server/services/coachFallback.js`, `04-FRONTEND/server/services/coachPrompt.js`
- reached by: P2
- input: chat message text (4,000 characters or fewer), conversation id
- invariants:
  - I15 Chat conversations and messages are scoped to the owner. Enforced: `04-FRONTEND/server/index.js` chat handlers.
  - I16 Retrieval input is capped at 512 characters and the reply is saved with its model label. Enforced: `04-FRONTEND/server/retriever.js` `retrieveKnowledge`, `04-FRONTEND/server/index.js` `/api/chat/message`.
  - I17 Raw knowledge text is not pasted when the model is down. Enforced: `04-FRONTEND/server/services/coachFallback.js` `buildFallbackCoachReply`.
  - I18 Chat has a 40/min limit per user. Enforced: `04-FRONTEND/server/security.js` `RATE_LIMIT_BUCKETS.chat`.
- sinks: outbound model HTTP calls, model output returned to the user, chat_message rows.

### S5 Browser client
- paths: `04-FRONTEND/app/src/**`, `04-FRONTEND/app/entry/**`, `04-FRONTEND/app/config/vite.config.js`
- reached by: P1, P2, P3
- input: API JSON responses, localStorage state, user input rendered in the UI
- invariants:
  - I19 User text is rendered through React escaping; no raw HTML injection sink is used. Enforced: `04-FRONTEND/app/src/**` (no `dangerouslySetInnerHTML`).
  - I20 Production builds ship no source maps unless explicitly requested. Enforced: `04-FRONTEND/app/config/vite.config.js` `build.sourcemap`.
  - I21 API calls send the CSRF header from the readable cookie. Enforced: `04-FRONTEND/app/src/State/api.js`.
- sinks: DOM rendering, localStorage persistence, file export.

### S6 Deployment and release
- paths: `13-DEVOPS/Docker/**`, `12-DEVOPS/Docker/**`, `04-FRONTEND/deploy/**`, `.github/workflows/**`
- reached by: P4, P1 (through published ports)
- input: environment variables, container config, build inputs
- invariants:
  - I22 Production requires `USE_POSTGRES=true`, an HTTPS `APP_BASE_URL` and SMTP settings. Enforced: `04-FRONTEND/server/config.js` `loadConfig`.
  - I23 Nginx sends CSP, HSTS and security headers on static responses. Enforced: `04-FRONTEND/deploy/nginx/snippets/timberloop-security.conf`.
  - I24 The production backend image runs as the non-root `node` user, and only Nginx publishes a host port. Enforced: `13-DEVOPS/Docker/Dockerfile.backend`, `12-DEVOPS/Docker/docker-compose.prod.yml`.
  - I25 Demo seeding refuses to run with `NODE_ENV=production`. Enforced: `04-FRONTEND/server/scripts/seed.js`.
- sinks: image build, container start, reverse proxy, CI workflow.

## Global invariants
- G1 No security decision relies on client-supplied reward amounts, species ids or match results. Enforced: `04-FRONTEND/server/index.js` (`/api/session/complete`, `/api/forest/tree`, `/api/ranked/match`).
- G2 Database queries use parameter placeholders; ORDER BY columns come from a fixed allowlist. Enforced: `04-FRONTEND/server/index.js`, route modules, `04-FRONTEND/server/databaseService.js`.

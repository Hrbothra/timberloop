# Architecture Rules — Timberloop

> **Standing reference.** Governs module boundaries, data flow and codebase stability.
> Last updated: 2026-12-19

---

## 1. Current Runtime Map (frozen folder layout)

```
04-FRONTEND/
  app/
    entry/                 React entry: index.html, main.jsx, App.jsx
    src/
      Pages/               One file per route/page
      Components/<domain>/ Reusable UI grouped by domain (goals, roadmap, session, ui, account)
      State/               Zustand stores, domain helpers and api.js (single network boundary)
      Hooks/               Reusable React hooks
      Services/            Browser-side service helpers (focus integrity)
      Utils/               Pure helpers
      CSS/                 Global styles and tokens
    config/                package.json, vite/vitest/eslint/postcss/tailwind config
    env/                   Frontend env files (git-ignored)
    scripts/               dev.mjs, launch.mjs, QA scripts
  server/                  Express API on port 3001
    index.js               App setup and middleware wiring only
    routes/                auth, goals, roadmaps, admin, sessions, forest, shop,
                           ranked, chat, stats, account, misc
    scripts/               seed.js, security-smoke.mjs, phase-tests.mjs, backup-restore-test.mjs
    services/              goalService, roadmapService, roadmapAi, coachFallback,
                           coachContext, ollamaChat, coachPrompt, emailService,
                           authTokens, duelHub, rankedService, accountView,
                           auditLog, modelProvider, monitoring, http
    security.js            CSRF, headers, rate limits, logging
    retriever.js           Knowledge retrieval (pgvector → Python → local lexical)
    databaseService.js     SQLite/PostgreSQL abstraction (SQLite is the default)
    db.js, migrate.js      SQLite connection and schema migrations
    postgresMigrate.js + migrations/postgres/
    scripts/               seed.js, test/QA scripts
    data/                  SQLite database (git-ignored)

07-AI/Knowledge/knowledge.json           Coaching knowledge base
07-AI/Retrieval/semantic_retriever.py    Optional Python lexical retriever

12-DEVOPS/Docker/docker-compose.yml      Dedicated local Docker stack (port 8090)
12-DEVOPS/Docker/docker-compose.prod.yml Production stack
13-DEVOPS/Docker/Dockerfile.backend      Backend image (context: repo root)
04-FRONTEND/deploy/docker/Dockerfile     Frontend image (context: 04-FRONTEND)
04-FRONTEND/deploy/nginx/                Nginx config and security snippet
Start-Timberloop.cmd                     One-click local launcher
Start-Timberloop-Docker.cmd              One-click Docker launcher
```

SQLite is the default database. PostgreSQL is opt-in with `USE_POSTGRES=true`.

## 2. Layered Data Flow

```
Pages → Components → State stores (Zustand) → State/api.js
      → HTTP /api (Vite proxy in dev, Nginx proxy in Docker)
      → server/routes/* → server/services/* → databaseService.js → SQLite / PostgreSQL
```

- **One network boundary:** all frontend HTTP calls go through `04-FRONTEND/app/src/State/api.js`. Components and stores do not call `fetch` directly.
- **One response shape:** API methods return `{ ok, data }` or `{ ok: false, error }`.
- **Dependencies point inward:** routes validate input and call services; services hold business rules; database access stays in server modules.
- **Isolation:** the AI coach never reads webcam data; ranked play never reads chat history.

## 3. Module Boundaries (low coupling, high cohesion)

- One domain per file. A file should change for one reason.
- A new backend domain goes in `server/routes/<domain>.js` (with `server/services/<domain>.js` for logic), following the `auth`, `goals`, `roadmaps` and `admin` pattern.
- Do not add new endpoint groups inline to `server/index.js`. Existing inline routes may be extracted one domain at a time later.
- Shared helpers used by two or more domains live in `server/services/` (backend) or `app/src/Utils/` (frontend). Unrelated domains do not import each other.
- Frontend shared state uses a Zustand store in `app/src/State/`. Local UI state (modal open, input value) stays in the component with `useState`/`useReducer`.
- UI primitives live in `app/src/Components/ui/`; domain components stay inside their domain folder.
- The AI coach fallback (`services/coachFallback.js`), model calls (`services/ollamaChat.js`) and prompt (`services/coachPrompt.js`) remain separate modules.
- Configuration comes from env files or `.env` (git-ignored). Secrets never go into source code.

## 4. Stability Rules (stop codebase churn)

1. **The folder layout is frozen.** Do not reorganize, rename or move top-level folders as part of feature or bug work. A structure change needs its own explicit request.
2. **Make small, scoped changes.** Touch only the files the task needs. Do not reformat or rewrite unrelated files.
3. **Reuse before adding.** Use existing route/service/store/api patterns and the existing launchers before creating new files or duplicate scripts.
4. **No new dependencies** without a clear need and owner approval.
5. **Separate refactors from fixes.** A behavior-preserving refactor is its own change, never mixed into a feature or bug fix.
6. **Update the checks with the behavior.** When an API, UI flow or launcher changes, update the matching test (`app/scripts/e2e-full.mjs`, `server/test/*`, `server/scripts/phase-tests.mjs`).
7. **Verify the smallest thing that proves the change works.** Report what was checked and what was not.
8. **Commit only the files changed for the task**, with a short message that says why.
9. **Keep one report.** Every feature, fix, test, economy, dependency, Docker or architecture change updates `PROJECT_REPORT.md` in the same change(s). After code changes, run `node 00-SCRIPTS/update-report-metrics.mjs` to refresh the metrics block. Do not create separate report, audit or summary files.

## 5. Known Hotspot (handle carefully)

`04-FRONTEND/server/index.js` is now app wiring only (2026-12-21 pass 2 extracted the inline route groups into `routes/` modules). Keep it that way: add new domains as route modules. Shared helpers used by two or more routes live in `server/services/` (`accountView`, `auditLog`, `http`, `modelProvider`, `monitoring`).

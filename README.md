# Timberloop

Focus timer with a growing forest, goals, roadmaps and an AI focus coach.

Full project report (metrics, features, architecture, API, rewards, tests, performance, future scope): [PROJECT_REPORT.md](PROJECT_REPORT.md). Keep this one report updated after every change.

## Run the app (easiest)

### Option 1: One-click launcher (Windows, no Docker)

Double-click **`Start-Timberloop.cmd`** in the project folder.

It starts Ollama (when installed), the API on port 3001 and the web app on port 5173, then opens the browser. It uses the local SQLite database in `04-FRONTEND/server/data/timberloop.db`.

- Demo login: `demo@timberloop.app` / `password123`
- Admin login: `admin@timberloop.app` / `Admin@12345`
- On other systems run: `node 04-FRONTEND/app/scripts/launch.mjs`
- Press `Ctrl+C` in the launcher window to stop.

### Option 2: Dedicated Docker stack

Double-click **`Start-Timberloop-Docker.cmd`**, or run from the project folder:

```sh
docker compose -f 12-DEVOPS/Docker/docker-compose.yml up -d --build
```

The app opens at **http://localhost:8090**. The database is kept in the Docker volume `timberloop_data` and is seeded on the first start with the same demo and admin logins.

```sh
docker compose -f 12-DEVOPS/Docker/docker-compose.yml logs -f   # logs
docker compose -f 12-DEVOPS/Docker/docker-compose.yml down      # stop
```

Change the port with `TIMBERLOOP_PORT=8091` if port 8090 is busy.

### Option 3: Manual development start

Requirements: Node.js 22 or newer. Run this once if `node_modules` is missing:

```sh
cd 04-FRONTEND/app/config && npm ci && mv node_modules ../node_modules && cd ../..
cd 04-FRONTEND/server && npm ci && cd ../..
```

Then start:

```sh
cd 04-FRONTEND/app/config && node ../scripts/dev.mjs
```

## AI coach

The coach uses the local Ollama model `lfm3-vl:latest` by default (override with `OLLAMA_MODEL`). When Ollama is not running, the app answers with its built-in coach replies. It does not paste raw knowledge entries into the chat.

To use a real model, keep Ollama running:

```sh
ollama serve
ollama pull lfm3-vl:latest
```

The launcher starts Ollama for you when it is installed. The Docker stack tries to reach Ollama on the host; if that is not reachable, it uses the built-in replies.

## Production Docker

The production stack (Nginx + Node API + PostgreSQL) is `12-DEVOPS/Docker/docker-compose.prod.yml`. It needs a root `.env` file with the settings listed in [14-DOCUMENTATION/Deployment/production-runbook.md](14-DOCUMENTATION/Deployment/production-runbook.md).

## Codebase rules

Before changing code, read [15-RULE-BOOK/Architecture-Rules/architecture-rules.md](15-RULE-BOOK/Architecture-Rules/architecture-rules.md). The folder layout is frozen. Keep changes small and scoped, use the existing `routes/`, `services/`, `State/api.js` and store patterns, and do not mix refactors with fixes.

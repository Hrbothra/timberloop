# Architecture Inventory

## Frontend routes

| Path | Component | Access |
|---|---|---|
| `/` | `RootRedirect` | Public redirect |
| `/login` | `AuthPage` | Public |
| `/home`, `/about`, `/privacy`, `/faqs` | respective pages | Public |
| `/dashboard`, `/session`, `/forest`, `/shop`, `/statistics`, `/account`, `/settings`, `/ranked`, `/chat` | respective pages | Protected |
| `*` | `NotFoundPage` | Public |

## Component/dependency relationships

`main.jsx -> App.jsx -> route page -> Zustand store -> API client -> Express`. Forest pages additionally depend on React Three Fiber/Drei/Three; visual thumbnails use tree/species data. The server uses Express, bcryptjs, body-parser, CORS, cookie parsing, **PostgreSQL (`node:pg` connection pool)**, migration code, security/rate-limit middleware, and optional retrieval/model-provider modules.

## Environment/deployment

The active local service listens on port 3001 and the Vite development client normally uses 5173. Database connection is configured via `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` environment variables. The server logs CORS origins 5173/127.0.0.1:5173. Current package files identify Node.js, npm, and optional Python/provider configuration as prerequisites.

**SQLite is the sole active application database.** The server uses `node:sqlite` `DatabaseSync` (`04-FRONTEND/server/db.js`) with WAL mode, foreign keys enabled, and a busy timeout of 5000ms. PostgreSQL migration files exist under `04-FRONTEND/server/migrations/postgres/` (001–011) and a dual-database abstraction layer exists in `databaseService.js`, but `.env` sets `USE_POSTGRES=false`, so PostgreSQL is planned/scaffold only — not the active runtime. No active PostgreSQL connection remains in the current build.
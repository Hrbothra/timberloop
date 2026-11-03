# Docker Infrastructure & Container Architecture

> **Focus Forge DevOps**  
> **Component:** Containerization & Multi-Container Orchestration

---

## 1. Overview & Architecture

The Focus Forge container environment is built on lightweight, unprivileged Alpine base images with explicit separation between **development** and **production** configurations.

```
                  ┌──────────────────────────────────────────────┐
                  │                 User Browser                 │
                  └───────────────────────┬──────────────────────┘
                                          │ HTTP (Port 8080)
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│ Docker Network: frontend-net                                                    │
│                                                                                 │
│   ┌──────────────────────────────────┐          ┌───────────────────────────┐   │
│   │        focus-forge-frontend      │          │    focus-forge-backend    │   │
│   │   (nginxinc/nginx-unprivileged)  ├─────────►│       (node:20-alpine)    │   │
│   │  Serves SPA / Proxies /api/      │          │   HTTP Server (Port 3000) │   │
│   └──────────────────────────────────┘          └─────────────┬─────────────┘   │
└───────────────────────────────────────────────────────────────┼─────────────────┘
                                                                │
┌───────────────────────────────────────────────────────────────┼─────────────────┐
│ Docker Network: backend-net (Internal)                        │                 │
│                                                               ▼                 │
│                                                 ┌───────────────────────────┐   │
│                                                 │    focus-forge-postgres   │   │
│                                                 │    (postgres:16-alpine)   │   │
│                                                 │   Internal Port: 5432     │   │
│                                                 └───────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Container Inventory

| Service | Base Image | Non-Root User | Ports Exposed (Host) | Health Check |
|---|---|---|---|---|
| **Frontend (Prod)** | `nginxinc/nginx-unprivileged:alpine` | `nginx` (UID 101) | `8080:8080` (Configurable) | `wget http://127.0.0.1:8080/` |
| **Frontend (Dev)** | `node:20-alpine` | `node` (UID 1000) | `5173:5173` | `wget http://127.0.0.1:5173/` |
| **Backend (Prod)** | `node:20-alpine` | `node` (UID 1000) | *None* (Reverse-proxied) | `wget http://127.0.0.1:3000/api/health` |
| **Backend (Dev)** | `node:20-alpine` | `node` (UID 1000) | `3000:3000` | `wget http://127.0.0.1:3000/api/health` |
| **PostgreSQL (Prod)**| `postgres:16-alpine` | `postgres` (UID 70) | *None* (Internal network) | `pg_isready -U $$POSTGRES_USER` |
| **PostgreSQL (Dev)** | `postgres:16-alpine` | `postgres` (UID 70) | `127.0.0.1:5432:5432` (Loopback)| `pg_isready -U postgres` |

---

## 3. Dockerfiles

### 3.1 Backend Production Dockerfile (`12-DEVOPS/Docker/Dockerfile.backend`)
* **Multi-Stage Build**:
  1. `dependencies`: Installs native build dependencies (`python3`, `make`, `g++`) and compiles production npm packages (`argon2`, `pg`).
  2. `runner`: Copies compiled `node_modules` into a minimal runtime image, installs `dumb-init`, drops privileges to `USER node`, and starts the application via `dumb-init -- node 05-BACKEND/API/server.js`.
* **Signal Handling**: `dumb-init` runs as PID 1, ensuring kernel signals (`SIGTERM`, `SIGINT`) are forwarded to the Node process and child processes are reaped.

### 3.2 Backend Development Dockerfile (`12-DEVOPS/Docker/Dockerfile.backend.dev`)
* Fast development container running as `node` with development dependencies, enabling live source-code bind mounting.

### 3.3 Frontend Production Dockerfile (`04-FRONTEND/Dockerfile`)
* Multi-stage build producing static Vite assets in stage 1, copied with `--chown=nginx:nginx` into unprivileged Nginx in stage 2.

### 3.4 Frontend Development Dockerfile (`04-FRONTEND/Dockerfile.dev`)
* Mounts `./04-FRONTEND` for hot-module replacement (HMR) on port 5173.

---

## 4. Orchestration Modes

### 4.1 Development Mode (`docker-compose.yml`)

Used for local feature development with instant code reloading:

```bash
# Start all services in background
docker compose up -d

# View logs
docker compose logs -f backend

# Stop all services
docker compose down
```

* **Features**:
  * Source code bind mounts for frontend (`04-FRONTEND`) and backend (`05-BACKEND`, `06-DATABASE`).
  * Anonymous volumes protect container `node_modules`.
  * Database port `5432` is bound strictly to `127.0.0.1` for local GUI access (e.g. pgAdmin, DBeaver).
  * Database schema migrations in `06-DATABASE/Migrations` run automatically on initial startup.

### 4.2 Production Mode (`docker-compose.prod.yml`)

Hardened, isolated, least-privilege orchestration:

```bash
# Provide production environment variables
export POSTGRES_USER="focus_forge_prod"
export POSTGRES_PASSWORD="secure_production_password_here"
export POSTGRES_DB="focus_forge_prod"

# Start production stack
docker compose -f docker-compose.prod.yml up -d --build
```

* **Security Hardening**:
  * **Network Isolation**: Dual networks (`frontend-net` and `backend-net`). PostgreSQL is isolated strictly on `backend-net`.
  * **No Host Port Exposure for Database or Backend**: Traffic reaches the backend only through the unprivileged Nginx reverse proxy.
  * **Security Options**: `security_opt: [no-new-privileges:true]` enforced on all containers.
  * **Resource Constraints**: CPU and memory limits prevent denial-of-service or memory exhaustion.

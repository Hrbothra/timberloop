# Security Baseline — Focus Forge

> Phase: Infrastructure Hardening (Complete Baseline)  
> Status: Active Production Baseline  
> Scope: Docker, Nginx Reverse Proxy, PostgreSQL, CI/CD, Repository Hygiene, Cookies, and Network Boundaries

---

## 1. Container & Process Hardening

* **Non-Root Execution Across All Services**:
  * **Frontend**: The production web server image uses unprivileged Nginx (`nginxinc/nginx-unprivileged:alpine`) running explicitly as `USER nginx` (UID 101).
  * **Backend**: The production Node.js image (`12-DEVOPS/Docker/Dockerfile.backend`) runs explicitly as unprivileged `USER node` (UID 1000) inside `node:20-alpine`.
  * **Database**: PostgreSQL runs under the standard internal `postgres` user within `postgres:16-alpine`.
* **Signal Handling & Process Supervision**:
  * The backend container utilizes `dumb-init` as PID 1 to properly reap zombie processes and forward `SIGTERM`/`SIGINT` signals to the Node.js application process.
  * The Node.js HTTP server handles termination signals gracefully by stopping new incoming requests and cleanly draining active PostgreSQL pool connections (`closeDatabase()`) before exiting.
* **Asset & Configuration Permissions**:
  * Production Nginx configuration and static assets (`dist/`) are copied with explicit non-root ownership (`--chown=nginx:nginx`).
  * Backend source files and node modules are copied with explicit `--chown=node:node`.
* **Privilege De-escalation**:
  * Production Docker Compose applies `security_opt: [no-new-privileges:true]` across all containers to prevent privilege escalation via setuid/setgid binaries.

---

## 2. Nginx Reverse Proxy & Content Security Policy (CSP)

The production Nginx configuration (`04-FRONTEND/nginx.conf`) acts as the secure front door and reverse proxy:

* **Information Disclosure**:
  * `server_tokens off;` suppresses Nginx version information in HTTP response headers.
* **Clickjacking Protection**:
  * `X-Frame-Options "DENY"` blocks framing attacks.
  * `frame-ancestors 'none'` in CSP enforces framing prohibition in modern browsers.
* **MIME Sniffing Prevention**:
  * `X-Content-Type-Options "nosniff"` prevents user-agent MIME-type confusion attacks.
* **Referrer Information**:
  * `Referrer-Policy "strict-origin-when-cross-origin"` restricts referrer leakage across origins.
* **Cross-Origin Isolation**:
  * `Cross-Origin-Opener-Policy "same-origin"` isolates browsing contexts from cross-origin popups.
* **Browser Feature Governance**:
  * `Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()"` explicitly disables sensitive hardware APIs until formally reviewed.
* **Content Security Policy (Tailored for React + Three.js / R3F)**:
  * `default-src 'self'`: Default perimeter restricted to application origin.
  * `script-src 'self'`: Restricts script execution to bundled first-party assets.
  * `style-src 'self'`: Production CSS loads from bundled files; React inline styles use CSSOM, so no `'unsafe-inline'` is needed. The development-only server CSP keeps `'unsafe-inline'` because Vite injects raw `<style>` tags.
  * `img-src 'self' data: blob:`: Accommodates procedural canvas textures and Three.js image buffers.
  * `worker-src 'self' blob:`: Accommodates Web Workers for Three.js animations.
  * `font-src 'self' data:`: Permits bundled fonts (e.g. Montserrat woff2).
  * `connect-src 'self' http://localhost:3000 ws://localhost:5173`: Permits API requests to same-origin reverse proxy (`/api`) as well as local dev endpoints.
  * `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`.
* **Reverse Proxy Headers & Timeouts**:
  * Passes standard proxy headers (`X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `Host`, `X-Forwarded-Host`, `X-Forwarded-Port`).
  * Enforces `client_max_body_size 1M` matching backend validation limits.
  * Applies proxy timeouts: 5s connection timeout, 30s read/send timeout.

---

## 3. Network Architecture & Database Isolation

* **Dual-Network Segmentation (Production)**:
  * In `docker-compose.prod.yml`, the infrastructure is partitioned into two isolated Docker bridge networks:
    1. `frontend-net`: Bridges the public-facing Nginx web server and the Node.js backend.
    2. `backend-net`: An internal-only bridge network bridging the Node.js backend and PostgreSQL.
  * **Strict Database Isolation**: The database container is attached **only** to `backend-net`. The frontend container cannot communicate directly with PostgreSQL under any circumstances.
* **Zero External Database Port Exposure**:
  * In production, PostgreSQL does **not** map port 5432 to the host. Access to the database is possible only from within the internal `backend-net` Docker network.
  * In development (`docker-compose.yml`), host access is strictly bound to the loopback interface (`127.0.0.1:5432:5432`).

---

## 4. Authentication & Cookie Security Boundary

* **Host-Bound Session Cookies (`__Host-`)**:
  * Session tokens are stored in `__Host-focus-forge-session` cookies.
  * Compliance with RFC 6265bis:
    * `HttpOnly`: Prevents client-side script access (XSS mitigation).
    * `SameSite=Strict`: Prevents CSRF across external origins.
    * `Path=/`: Restricts scope to root path.
    * `Secure`: Enforced in production (`NODE_ENV=production`).
* **Server-Side Session Model**:
  * Raw session tokens are generated via `crypto.randomBytes(32)` and are **never** stored in PostgreSQL.
  * Only SHA-256 hashes of session tokens are persisted in the database.
  * Passwords are encrypted with Argon2id (19MB memory cost, 2 iterations).

---

## 5. Container Health Checks & Runtime Protection

* **Frontend**: Unprivileged Busybox `wget` probing `http://127.0.0.1:8080/`.
* **Backend**: Native Node.js HTTP probe against `http://127.0.0.1:3000/api/health` verifying database pool connectivity.
* **Database**: Native PostgreSQL `pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB`.
* **Resource Limits**: Production containers define strict CPU and memory limits to prevent denial-of-service or host resource exhaustion.

---

## 6. CI/CD Pipeline & Supply-Chain Hardening

* **Least-Privilege Token Permissions**:
  * GitHub Actions workflows (`.github/workflows/ci.yml`) enforce top-level `permissions: contents: read`.
* **Action Pinning**:
  * All external GitHub Actions are pinned to full-length commit SHAs to defend against tag mutation and upstream compromises:
    * `actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2`
    * `actions/setup-node@1d0ff469b62b6d0ad9b0af0fb3b1e40be53ce9b9 # v4.2.0`
* **Automated Quality Gates**:
  * Frontend: dependency install (`npm ci`), ESLint, production Vite build.
  * Backend: dependency install (`npm ci`), Prettier format check, ESLint, syntax build verification, full unit test suite (25 tests).
  * Infrastructure: Docker Compose syntax validation (`docker compose config`), Dockerfile build checks for both frontend and backend images.

---

## 7. Repository Hygiene & Secret Safeguards

* **`.gitignore` & `.dockerignore`**:
  * Environment files (`.env`, `.env.*`, `*.env`) and cryptographic keys (`*.pem`, `*.key`, `*.cert`) are strictly excluded from version control and Docker build contexts.
  * Large archive files (`*.zip`, `*.tar.gz`) and database dumps (`backups/`, `*.sql.gz`) are ignored.
* **Public vs. Private Environment Delineation**:
  * `VITE_*` variables are statically compiled into frontend client code and are public.
  * Backend secrets (`POSTGRES_PASSWORD`, `DATABASE_URL`) are strictly server-side and never prefixed with `VITE_`.

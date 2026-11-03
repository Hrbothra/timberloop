# Focus Forge — Production Deployment Runbook

> **Focus Forge DevOps**  
> **Status:** Active Production Deployment Guide

---

## 1. Production Architecture Overview

The production deployment is designed to be self-contained, low-overhead, and secure:

* **Ingress / Reverse Proxy**: Unprivileged Nginx (`04-FRONTEND/Dockerfile`) listening on port 8080.
* **Backend API**: Node.js HTTP server running on port 3000, accessible only via the internal `frontend-net` Docker network.
* **Database**: PostgreSQL 16 on port 5432, accessible only via the internal `backend-net` Docker network.
* **TLS Termination**: Assumed to happen at the edge load balancer, cloud proxy (e.g. Cloudflare, AWS ALB, Nginx Gateway), or host ingress terminating HTTPS.

---

## 2. Pre-Deployment Checklist

Before deploying to staging or production, verify every item:

- [ ] **1. Secrets Provisioned**:
  - `POSTGRES_USER` and `POSTGRES_PASSWORD` are strong, unique secrets (>= 32 random characters).
  - Secrets are passed via secure environment variables or vault, **never** committed to git.
- [ ] **2. Public vs Private Environment Separation**:
  - Only non-sensitive variables are prefixed with `VITE_` (e.g. `VITE_API_URL=/api`).
  - No database URLs or keys are present in frontend build files.
- [ ] **3. TLS / HTTPS Requirement**:
  - Focus Forge session cookies use the `__Host-focus-forge-session` naming convention with `SameSite=Strict` and `Secure`.
  - RFC 6265bis mandates that browsers will reject `__Host-` cookies if served over insecure plain HTTP. Therefore, **HTTPS is mandatory** for production domains.
- [ ] **4. Database Storage & Migrations**:
  - Ensure host Docker storage volume `postgres_data` is mounted on persistent, backed-up storage.
  - Initial schema migrations (`001_initial_schema.sql` and `002_forest_economy_events.sql`) execute automatically upon fresh volume creation.
- [ ] **5. CI Verification**:
  - GitHub Actions CI pipeline passes all frontend tests, backend unit tests, lints, and image builds.

---

## 3. Step-by-Step Production Deployment

### Step 1: Prepare Host & Environment
Create a secure `.env.production` file on the production host (chmod 600):

```bash
POSTGRES_USER=focus_forge_prod
POSTGRES_PASSWORD=your_super_strong_production_password_here
POSTGRES_DB=focus_forge_prod
FRONTEND_PORT=8080
```

### Step 2: Deploy Containers
Launch the stack using the production compose specification:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

### Step 3: Verify Deployment Health

Check container status and health checks:

```bash
docker compose -f docker-compose.prod.yml ps
```

Verify the backend health endpoint returns `healthy`:

```bash
curl -f http://127.0.0.1:8080/api/health
```

Expected response:
```json
{
  "status": "healthy",
  "database": {
    "ok": true,
    "latencyMs": 2
  },
  "uptime": 12.34,
  "timestamp": "2026-09-12T01:00:00.000Z"
}
```

### Step 4: Validate Security Headers

Verify that security headers are emitted properly by the Nginx reverse proxy:

```bash
curl -I http://127.0.0.1:8080/
```

Verify presence of:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy: ...`
- `Server` header does not reveal Nginx version (`server_tokens off;`).

---

## 4. Operational Maintenance

* **Database Backups**: Follow the runbook in `12-DEVOPS/Deployment/backup-and-recovery.md`.
* **Zero-Downtime Rollouts**: For zero-downtime container updates, use rolling recreation or blue-green container instances behind an upstream load balancer.
* **Log Rotation**: Configure Docker log rotation in `/etc/docker/daemon.json` (`max-size: "50m"`, `max-file: "5"`).

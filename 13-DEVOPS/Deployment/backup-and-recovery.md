# PostgreSQL Backup & Disaster Recovery Runbook

> **Focus Forge Infrastructure Operations**  
> **Status:** Active Operational Runbook  
> **Target Database:** PostgreSQL 16 (Focus Forge Core Domain & Sessions)

---

## 1. Storage Architecture & Persistence

Focus Forge uses PostgreSQL for server-side authentication sessions, user accounts, task tracking, focus metrics, and economy state.

* **Docker Volume (`postgres_data`)**:
  * Production data is stored in the Docker named volume `postgres_data` mapped to `/var/lib/postgresql/data`.
  * The named volume persists independently of container lifecycles (`docker compose down` retains the volume).
  * **Critical Caveat**: Volumes protect against container recreation, but **do NOT** protect against host filesystem corruption, accidental volume deletion (`docker volume prune` or `docker compose down -v`), or catastrophic VM loss.
  * Therefore, independent off-volume SQL backups are mandatory.

---

## 2. Recovery Objectives

* **Recovery Point Objective (RPO)**: <= 24 hours (daily automated backups) for baseline; <= 1 hour recommended for high-activity staging/production.
* **Recovery Time Objective (RTO)**: <= 15 minutes (restoring an uncompressed or gzipped SQL dump into a healthy container).

---

## 3. Operational Backup Procedures

### 3.1 Automated & Manual Backup Execution

Two backup helper scripts are provided in `scripts/`:

* **Linux / macOS / CI**: `scripts/backup-db.sh`
* **Windows / PowerShell**: `scripts/backup-db.ps1`

#### Execution Examples:

```bash
# Development container backup:
./scripts/backup-db.sh

# Production container backup with custom container and directory:
DB_CONTAINER=focus-forge-prod-postgres \
POSTGRES_USER=focus_forge_admin \
POSTGRES_DB=focus_forge_prod \
BACKUP_DIR=/mnt/secure-backups \
./scripts/backup-db.sh
```

```powershell
# PowerShell backup:
.\scripts\backup-db.ps1 -ContainerName "focus-forge-prod-postgres" -DbUser "postgres" -DbName "focus_forge"
```

### 3.2 Automated Scheduling (Cron & Task Scheduler)

To configure daily backups at 02:00 AM UTC via Linux cron:

```cron
0 2 * * * cd /opt/focus-forge && DB_CONTAINER=focus-forge-prod-postgres ./scripts/backup-db.sh >> /var/log/focus-forge-backup.log 2>&1
```

---

## 4. Disaster Recovery & Restoration Runbook

### Scenario A: Accidental Data Corruption or User Recovery

If the database is running but contains corrupted tables or accidental deletions:

1. Identify the most recent known-good backup file in `backups/`.
2. Execute the restore script:
   ```bash
   ./scripts/restore-db.sh ./backups/focus_forge_20260912_010000.sql.gz focus-forge-prod-postgres postgres focus_forge
   ```
3. Verify database health:
   ```bash
   docker exec -it focus-forge-prod-postgres pg_isready -U postgres -d focus_forge
   curl -i http://localhost:8080/api/health
   ```

### Scenario B: Catastrophic Host / Volume Loss

If the entire Docker volume is destroyed or the server is rebuilt:

1. Clone the repository and configure `.env.production` with secure credentials.
2. Launch the infrastructure using Docker Compose:
   ```bash
   docker compose -f docker-compose.prod.yml up -d
   ```
   *(PostgreSQL container starts and applies initial schema migrations from `06-DATABASE/Migrations`).*
3. Restore data from your off-site backup archive:
   ```bash
   ./scripts/restore-db.sh /path/to/offsite_backup.sql.gz focus-forge-prod-postgres postgres focus_forge
   ```
4. Verify backend health endpoint returns `healthy`:
   ```bash
   curl -f http://127.0.0.1:8080/api/health
   ```

---

## 5. Security Checklist for Backups

- [x] **File Permissions**: Backups contain password hashes (Argon2id) and session hashes. Ensure the backup storage directory has restricted permissions (`chmod 700`).
- [x] **Encryption at Rest**: Store off-site backups in encrypted object storage (e.g. S3 with SSE-KMS or GCS customer-managed keys).
- [x] **No Hardcoded Passwords**: Backup scripts read credentials from environment variables (`POSTGRES_USER`, `POSTGRES_PASSWORD`) and authenticate via internal Docker daemon sockets.
- [x] **Sanitized Logging**: Backup scripts do not print passwords or tokens in stdout or logs.

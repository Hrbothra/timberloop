#!/usr/bin/env bash
# =============================================================================
# Focus Forge — PostgreSQL Database Backup Script
# Creates a compressed, timestamped pg_dump of the Focus Forge database.
# =============================================================================
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
CONTAINER_NAME="${DB_CONTAINER:-focus-forge-postgres}"
DB_USER="${POSTGRES_USER:-postgres}"
DB_NAME="${POSTGRES_DB:-focus_forge}"
TIMESTAMP="$(date +'%Y%m%d_%H%M%S')"
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "[backup] Starting database backup for '${DB_NAME}' from container '${CONTAINER_NAME}'..."

if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  echo "[backup] ERROR: Container '${CONTAINER_NAME}' is not running." >&2
  exit 1
fi

docker exec "${CONTAINER_NAME}" pg_dump -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists | gzip > "${BACKUP_FILE}"

if [[ -f "${BACKUP_FILE}" && -s "${BACKUP_FILE}" ]]; then
  SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
  echo "[backup] SUCCESS: Backup completed successfully: ${BACKUP_FILE} (${SIZE})"
else
  echo "[backup] ERROR: Backup file was not created or is empty." >&2
  exit 1
fi

# Optional cleanup: keep last 7 days of backups
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"
echo "[backup] Pruning backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "${DB_NAME}_*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete || true
echo "[backup] Backup routine finished."

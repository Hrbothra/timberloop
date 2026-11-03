#!/usr/bin/env bash
# =============================================================================
# Focus Forge — PostgreSQL Database Restore Script
# Restores a compressed or plain SQL dump into the Focus Forge database.
# =============================================================================
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path_to_backup_file.sql[.gz]> [container_name] [db_user] [db_name]" >&2
  exit 1
fi

BACKUP_FILE="$1"
CONTAINER_NAME="${2:-${DB_CONTAINER:-focus-forge-postgres}}"
DB_USER="${3:-${POSTGRES_USER:-postgres}}"
DB_NAME="${4:-${POSTGRES_DB:-focus_forge}}"

if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "[restore] ERROR: Backup file '${BACKUP_FILE}' not found." >&2
  exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  echo "[restore] ERROR: Target container '${CONTAINER_NAME}' is not running." >&2
  exit 1
fi

echo "[restore] WARNING: This will overwrite data in '${DB_NAME}' on container '${CONTAINER_NAME}'."
echo "[restore] Target file: ${BACKUP_FILE}"

if [[ "${BACKUP_FILE}" == *.gz ]]; then
  gunzip -c "${BACKUP_FILE}" | docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}"
else
  docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" < "${BACKUP_FILE}"
fi

echo "[restore] SUCCESS: Database '${DB_NAME}' restored successfully from '${BACKUP_FILE}'."

#!/usr/bin/env bash
set -euo pipefail

# Automated PostgreSQL + Private Storage backup for Landslide Map
BACKUP_ROOT="${BACKUP_ROOT:-/srv/landslidemap/backups}"
STORAGE_DIR="${STORAGE_DIR:-/srv/landslidemap/storage}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"

mkdir -p "${BACKUP_ROOT}/db" "${BACKUP_ROOT}/files"

echo "[$(date -Is)] Starting PostgreSQL backup..."
docker compose -f "${COMPOSE_FILE}" exec -T postgres pg_dump \
  -U "${POSTGRES_USER:-landslidemap}" \
  -d "${POSTGRES_DB:-landslidemap}" \
  --clean --if-exists --no-owner | gzip > "${BACKUP_ROOT}/db/landslidemap-${TIMESTAMP}.sql.gz"

echo "[$(date -Is)] Archiving private GIS storage directory..."
if [ -d "${STORAGE_DIR}" ]; then
  tar -czf "${BACKUP_ROOT}/files/storage-${TIMESTAMP}.tar.gz" -C "$(dirname "${STORAGE_DIR}")" "$(basename "${STORAGE_DIR}")"
fi

echo "[$(date -Is)] Pruning backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_ROOT}/db" -type f -name "*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete
find "${BACKUP_ROOT}/files" -type f -name "*.tar.gz" -mtime +"${RETENTION_DAYS}" -delete

echo "[$(date -Is)] Backup completed successfully."

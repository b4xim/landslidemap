#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-db-backup.sql.gz> [path-to-storage-backup.tar.gz]"
  exit 1
fi

DB_ARCHIVE="$1"
STORAGE_ARCHIVE="${2:-}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"

if [ ! -f "${DB_ARCHIVE}" ]; then
  echo "Database backup file not found: ${DB_ARCHIVE}"
  exit 1
fi

echo "WARNING: This will overwrite the current Landslide Map PostgreSQL database."
read -r -p "Type RESTORE to continue: " CONFIRM
if [ "${CONFIRM}" != "RESTORE" ]; then
  echo "Aborted."
  exit 0
fi

echo "Restoring database from ${DB_ARCHIVE}..."
gunzip -c "${DB_ARCHIVE}" | docker compose -f "${COMPOSE_FILE}" exec -T postgres psql \
  -U "${POSTGRES_USER:-landslidemap}" \
  -d "${POSTGRES_DB:-landslidemap}"

if [ -n "${STORAGE_ARCHIVE}" ] && [ -f "${STORAGE_ARCHIVE}" ]; then
  echo "Restoring private storage from ${STORAGE_ARCHIVE}..."
  tar -xzf "${STORAGE_ARCHIVE}" -C /srv/landslidemap
fi

echo "Restore completed."

# Backup, Restore & Deployment Rollback

## Automated Daily Backups
Use `scripts/backup-db.sh` to archive both the PostgreSQL database (`pg_dump`) and `/srv/landslidemap/storage/` (original KMLs, GeoJSONs, and processing reports) with 14-day retention:

```bash
# Example crontab entry (runs daily at 02:30 IST)
30 2 * * * cd /opt/landslidemap && ./scripts/backup-db.sh >> /var/log/landslidemap-backup.log 2>&1
```

## Restoring from Backup
```bash
cd /opt/landslidemap
./scripts/restore-db.sh \
  /srv/landslidemap/backups/db/landslidemap-YYYYMMDD-HHMMSS.sql.gz \
  /srv/landslidemap/backups/files/storage-YYYYMMDD-HHMMSS.tar.gz
```

## Deployment Rollback Guidance
1. **Map Dataset Rollback:** Open **Admin -> KML Management**, locate the archived previous version for the district, and click **Rollback & Publish**.
2. **Application Code Rollback:**
   ```bash
   git checkout <previous-known-good-tag-or-commit>
   docker compose build web worker
   docker compose up -d web worker
   ```
3. If a release introduced a schema migration, restore the pre-upgrade database backup using `scripts/restore-db.sh` before starting the previous image.

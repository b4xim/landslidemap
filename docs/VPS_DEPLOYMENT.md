# VPS Deployment Guide (Ubuntu 24.04 LTS / OCI)

This deployment runs completely isolated on a dedicated Ubuntu VPS using Docker Compose, Nginx, PostgreSQL, and private local storage on your 150 GB OCI disk.

## 1. Host Preparation
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-v2 certbot ufw
sudo systemctl enable --now docker

# Create private directories on the 150 GB OCI volume (not publicly served)
sudo mkdir -p /srv/landslidemap/storage /srv/landslidemap/imports /srv/landslidemap/backups /var/www/certbot
sudo chown -R 1001:1001 /srv/landslidemap/storage /srv/landslidemap/imports

# Firewall: allow SSH, HTTP, HTTPS only (PostgreSQL stays strictly internal)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## 2. Configure Environment
Copy `.env.example` to `.env` and populate production values:
- Generate `AUTH_SECRET`: `openssl rand -hex 32`
- Set `POSTGRES_PASSWORD` to a strong random password.
- Set `APP_URL="http://<YOUR_VPS_IP>"` initially before DNS is configured.
- Set `LOCAL_STORAGE_ROOT="/srv/landslidemap/storage"` and `KML_IMPORT_DIRECTORY="/srv/landslidemap/imports"`.
- Set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` for initial `SUPER_ADMIN` seeding (remove them from `.env` after seeding if desired).

## 3. Build, Migrate & Seed
```bash
docker compose build
docker compose up -d postgres
docker compose run --rm web npx prisma migrate deploy
docker compose run --rm web npx tsx prisma/seed.ts
docker compose up -d
```

Verify health:
```bash
curl -fsS http://127.0.0.1/api/health
```

## 4. Bulk Import KML Files from VPS Folder
Copy your district `.kml` files into `/srv/landslidemap/imports/` (for example `idukki.kml`, `wayanad.kml`, `pathanamthitta.kml`), then either trigger **Scan Import Folder & Process** in **Admin -> KML Management** or run:
```bash
docker compose exec web npm run kml:import
```
Imported maps enter `READY_PREVIEW` status so you can preview them in the GIS viewer before publishing.

## 5. Enable Domain & SSL with Certbot (`landslidemap.in`)
Once `landslidemap.in` DNS `A` record points to your OCI VPS IP:
1. Obtain TLS certificates using the Certbot webroot served by Nginx:
   ```bash
   sudo certbot certonly --webroot -w /var/www/certbot -d landslidemap.in -d www.landslidemap.in
   ```
2. Uncomment the HTTPS (`listen 443 ssl http2`) server block in `docker/nginx/default.conf` and add an HTTP->HTTPS redirect in the port 80 block.
3. Update `.env`:
   - `APP_URL="https://landslidemap.in"`
   - Update Google OAuth callback URL to `https://landslidemap.in/api/auth/google/callback`
   - Restrict `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` HTTP referrers to `https://landslidemap.in/*`
   - Update Razorpay Webhook URL to `https://landslidemap.in/api/webhooks/razorpay`
4. Restart Nginx and web containers:
   ```bash
   docker compose up -d --force-recreate web nginx
   ```
5. Set up Certbot renewal cron (`certbot renew --quiet && docker compose exec nginx nginx -s reload`).

# Landslide Map

Subscription-based GIS web platform providing interactive, district-wise landslide hazard zone maps across all 14 districts of Kerala.

## Tech Stack
- **App:** Next.js 15 (App Router, TypeScript, Tailwind CSS)
- **Database:** PostgreSQL + Prisma ORM
- **Auth & Billing:** Email/Password + Google OAuth 2.0, Razorpay Subscriptions
- **GIS:** Google Maps JS API, Places API (New), KML-to-GeoJSON pipeline, and server-side vector tile rendering (`geojson-vt`)

## Quick Start
1. Copy `.env.example` to `.env` and fill in your own credentials (`DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, Razorpay, and Google OAuth keys).
2. Install dependencies and initialize the database:
   ```bash
   npm install
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```

## Docs
- [VPS Deployment](docs/VPS_DEPLOYMENT.md)
- [Razorpay Setup](docs/RAZORPAY_SETUP.md)
- [Backup & Restore](docs/BACKUP_AND_RESTORE.md)
- [Testing](docs/TESTING.md)

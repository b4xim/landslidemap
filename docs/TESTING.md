# Testing & Quality Assurance

## Automated Test Suite (Vitest)
Run the automated suite:
```bash
npm test
```

Coverage across test files (`tests/`):
- `tests/coordinates.test.ts`: Decimal coordinate parsing (`10.8505, 76.2711`, space-separated, explicit `lat`/`lng` labels), out-of-range latitude/longitude validation, place-name passthrough, and bounding-box outside-district detection.
- `tests/kml-processor.test.ts`: XXE/DOCTYPE blocking, `Polygon` + `innerBoundaryIs` hole extraction, `MultiGeometry`/`MultiPolygon`, `ExtendedData` attribute extraction, WGS84 coordinate bounds checks, and configurable hazard classification styling precedence.
- `tests/subscription-and-razorpay.test.ts`: Server-side entitlement rules (`ACTIVE`, `PENDING`, `HALTED`, `EXPIRED`, `PAYMENT_FAILED`, `CANCELLED` within paid-through period vs expired, manual grants, revocations, suspended accounts) and Razorpay Checkout & Webhook HMAC-SHA256 signature verification.
- `tests/auth-and-security.test.ts`: `scrypt` password hashing, registration/password-reset Zod schemas, CSRF same-origin enforcement, and rate limiting.
- `tests/api-guards.test.ts`: Direct API handler verification ensuring unauthenticated (`401`), unsubscribed (`403`), and non-admin (`403`) requests are rejected server-side.

## Typecheck, Build & Lint
```bash
npm run typecheck
npm run lint
npm run build
```

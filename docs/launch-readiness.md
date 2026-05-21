# RevLane MVP Launch Readiness

Date: 2026-05-20

## Summary

RevLane is ready as a local-first premium diecast storefront MVP for tomorrow's deployment preparation. The public customer journey remains simple: browse products, add to cart, open WhatsApp checkout, then coordinate manual payment and shipping.

## Launch Configuration

- Storefront brand: RevLane
- Checkout number: `917975897308`
- Runtime database: local SQLite at `apps/api/dev.db`
- Public seller/admin navigation: hidden
- Direct portal routes remain available: `/login`, `/seller`, `/admin`
- Shipping message surfaced on homepage: "Pan-India shipping available"

## Seeded Sellers

- Sahil: `sahil@revlane.in` / `Sahil786#`
- Mahadev: `mahadev@revlane.in` / `mahadev123`
- Admin: `admin@revlane.in` / `admin123`

## Seeded Inventory

- Sahil: Inno64 Nissan R34 Top Secret, 1:64, INR 2,800, stock 2
- Sahil: TimeMicro Mazda RX7 with Han's Figure, 1:64, INR 4,000, stock 1
- Mahadev: Maisto Lamborghini Aventador, 1:18, INR 2,500, stock 5
- Mahadev: Ignition Model Nissan R34 Z Tune, 1:64, INR 3,900, stock 1

## Verification

- Frontend typecheck: passed
- Frontend lint: passed
- Frontend unit tests: 9 passed
- Frontend production build: passed
- Responsive Playwright checks: 15 passed
- Backend tests: 15 passed
- Backend Ruff lint: passed
- Seeded products/images: verified through live API
- Seller logins: verified for Sahil and Mahadev
- Seller stock edit: verified
- Seller image upload: verified
- Seller isolation: verified
- WhatsApp subtotal and URL number: verified

## Known Limitations

- Payments remain manual and WhatsApp-based by design.
- Media storage is local filesystem-backed for now, but isolated behind `app.services.uploads` for a later Supabase Storage or object-storage migration.
- Auth tokens are still stored in local storage for the SPA; httpOnly cookie auth would be safer for a larger production deployment.
- Search remains application-level fuzzy search; larger catalogs should eventually move to PostgreSQL full-text/trigram indexes.

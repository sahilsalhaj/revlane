# Second-Pass Verification Report

Date: 2026-05-20

## Weaknesses Found

- Frontend API calls silently fell back to mock data, which hid backend outages and made seller/admin flows look more complete than they were.
- Seller and admin portals were not protected by frontend route guards and were using public product data instead of role-protected endpoints.
- Search scoring ignored slug, description, and seller internal tags; typo tolerance was weak for collector queries such as `gt-r`, `gtr`, and partial brand typos.
- Search API loaded all filtered candidates before ranking, which would not scale cleanly.
- Upload validation trusted MIME type only and did not verify file signatures.
- Filters missed product condition.
- Admin WhatsApp settings UI was read-only despite the backend supporting updates.
- Visual assets depended on remote images, which produced blank hero/card panels during screenshot validation.
- Test coverage was too shallow around auth, seller isolation, API failures, upload validation, route protection, and responsive layouts.
- The new search migration initially used SQLite-incompatible `ALTER COLUMN` syntax.

## Fixes Applied

- Removed runtime mock fallbacks from the frontend API client.
- Added persisted auth state, login page, and role-protected seller/admin routes.
- Rewired seller portal to use `/seller/products` and real product creation.
- Rewired admin portal to use analytics, seller approval, product, and settings APIs.
- Improved search normalization, tokenization, aliases, field weights, typo tolerance, and ranking consistency in backend and frontend utility code.
- Added `products.search_document`, an index, and a portable/idempotent Alembic migration.
- Added bounded search candidate selection to avoid unbounded ranking work while retaining typo fallback.
- Added file signature validation for JPG, PNG, and WebP uploads.
- Added condition filtering, stronger empty/error states, and safer product image fallbacks.
- Added local generated bitmap assets under `apps/web/public/assets` to avoid fragile remote hero/product imagery.
- Added CORS defaults for both `localhost` and `127.0.0.1`.
- Moved mock catalog data into test fixtures only.

## Verification Performed

- Backend unit/integration tests: 15 passed.
- Frontend unit tests: 9 passed.
- Frontend route, API, search, and cart tests: passed.
- Frontend lint: passed.
- Backend Ruff lint: passed.
- TypeScript typecheck: passed.
- Production frontend build: passed.
- Alembic migration and seed: passed.
- Responsive Playwright checks: 15 passed across small mobile, mobile, tablet, desktop, and ultrawide.
- High-severity npm audit threshold: passed.
- Screenshot spot-check: mobile and desktop homepage render with stable local imagery.

## Remaining Limitations

- Payments are intentionally not implemented; checkout remains WhatsApp-based as required.
- Uploaded media still uses local filesystem storage. A production deployment should add S3/R2/Supabase Storage behind the existing upload boundary.
- Search is much stronger, but true large-scale fuzzy search should eventually move to PostgreSQL full text plus trigram indexes.
- Frontend auth uses local storage for JWTs. This is acceptable for the current local-first SPA, but httpOnly cookie auth would be safer for a high-risk production marketplace.
- npm audit still reports 5 moderate Vite/esbuild dev-server advisories. The suggested automated fix requires a breaking Vite major upgrade, so it was not force-applied.
- Admin taxonomy CRUD UI still shows taxonomy management as a compact control surface; full create/edit/delete interaction can be expanded without backend changes.

## Production Readiness Assessment

The project is significantly stronger after the second pass and is suitable as a production-grade foundation/prototype. The core architecture, API boundaries, role enforcement, search behavior, local-first workflow, and responsive frontend are now meaningfully verified.

Before taking real orders at scale, prioritize object storage for uploads, httpOnly cookie auth or a hardened token strategy, PostgreSQL search indexes, and full admin taxonomy editing UX.

# RevLane

[RevLane](https://revlane.pages.dev) is a production-oriented, multi-vendor diecast marketplace for collectors, sellers, and marketplace admins. It is built as a clean monorepo with a static React storefront on Cloudflare Pages, a FastAPI service on Render, a Supabase Postgres database, and Supabase Storage for durable product imagery.

The application is intentionally direct: customers browse and search collectible diecast inventory, sellers manage their own product catalog and images, admins approve sellers and supervise marketplace state, and checkout remains WhatsApp-based for the current MVP business flow.

## Table Of Contents

- [Live System](#live-system)
- [Product Surface](#product-surface)
- [Technical Stack](#technical-stack)
- [Architecture](#architecture)
- [Repository Layout](#repository-layout)
- [Backend Deep Dive](#backend-deep-dive)
- [Frontend Deep Dive](#frontend-deep-dive)
- [Persistence And Storage](#persistence-and-storage)
- [Authentication And Authorization](#authentication-and-authorization)
- [Marketplace Workflows](#marketplace-workflows)
- [Search And Discovery](#search-and-discovery)
- [Responsive UI And Performance](#responsive-ui-and-performance)
- [Local Development](#local-development)
- [Environment Variables](#environment-variables)
- [Database Migrations And Seed Data](#database-migrations-and-seed-data)
- [Testing And Verification](#testing-and-verification)
- [Deployment](#deployment)
- [Operational Notes](#operational-notes)
- [Known Limitations](#known-limitations)
- [Reference Documentation](#reference-documentation)

## Live System

- Frontend: [https://revlane.pages.dev](https://revlane.pages.dev)
- Backend: [https://revlane.onrender.com](https://revlane.onrender.com)
- Health check: [https://revlane.onrender.com/health](https://revlane.onrender.com/health)
- Product API: [https://revlane.onrender.com/api/products](https://revlane.onrender.com/api/products)

## Product Surface

RevLane has three connected application areas:

- Customer storefront: homepage, product cards, product detail gallery, search, filters, related products, likes, cart, and WhatsApp checkout.
- Seller portal: role-protected inventory management, product creation, product updates, stock control, multi-image upload, image deletion, and image ordering.
- Admin portal: role-protected seller approval, seller application review, product overview, analytics, WhatsApp message settings, and taxonomy visibility.

The public navigation intentionally hides seller and admin entry points while preserving direct portal routes:

- `/login?role=seller`
- `/login?role=admin`
- `/seller`
- `/admin`

## Technical Stack

### Languages

- [TypeScript](https://www.typescriptlang.org/) for the React frontend.
- [Python 3.12](https://www.python.org/) for the FastAPI backend.
- SQL through [SQLAlchemy](https://www.sqlalchemy.org/) models and [Alembic](https://alembic.sqlalchemy.org/) migrations.
- CSS through [Tailwind CSS](https://tailwindcss.com/) utility classes.
- Shell scripts for Render startup and verification helpers.

### Frontend Frameworks And Libraries

- [React](https://react.dev/) powers the SPA UI.
- [Vite](https://vite.dev/) provides development server, module graph, production bundling, and asset processing.
- [React Router](https://reactrouter.com/) owns route-level navigation.
- [TanStack Query](https://tanstack.com/query/latest) owns server-state fetching, caching, invalidation, and request lifecycle.
- [Zustand](https://zustand-demo.pmnd.rs/) owns local client state for cart, auth namespaces, and liked-product UI state.
- [Tailwind CSS](https://tailwindcss.com/) implements the premium dark visual system.
- [Lucide React](https://lucide.dev/) provides consistent iconography.
- [Framer Motion](https://www.framer.com/motion/) is available for lightweight motion where useful.
- [React Helmet Async](https://github.com/staylor/react-helmet-async) manages page-level SEO metadata.
- [Playwright](https://playwright.dev/) verifies responsive behavior.
- [Vitest](https://vitest.dev/) tests frontend logic and component behavior.
- [Testing Library](https://testing-library.com/) supports React interaction tests.

### Backend Frameworks And Libraries

- [FastAPI](https://fastapi.tiangolo.com/) provides the HTTP API, validation integration, dependency injection, and OpenAPI generation.
- [Starlette](https://www.starlette.io/) underpins middleware, routing behavior, static file compatibility, and ASGI primitives.
- [Uvicorn](https://www.uvicorn.org/) runs the ASGI service in development and production.
- [Pydantic](https://docs.pydantic.dev/) and [pydantic-settings](https://docs.pydantic.dev/latest/concepts/pydantic_settings/) define API schemas and environment configuration.
- [SQLAlchemy 2](https://docs.sqlalchemy.org/) implements ORM models, sessions, relationships, and query composition.
- [Alembic](https://alembic.sqlalchemy.org/) owns schema migration history.
- [psycopg 3](https://www.psycopg.org/psycopg3/) connects SQLAlchemy to Supabase Postgres.
- [python-jose](https://python-jose.readthedocs.io/) signs and verifies JWTs.
- [passlib](https://passlib.readthedocs.io/) with bcrypt hashes passwords.
- [httpx](https://www.python-httpx.org/) calls the Supabase Storage REST API.
- [python-multipart](https://github.com/Kludex/python-multipart) parses upload form data.
- [pytest](https://docs.pytest.org/) validates backend services and API behavior.
- [Ruff](https://docs.astral.sh/ruff/) checks Python lint quality.

### Infrastructure And Platforms

- [Cloudflare Pages](https://pages.cloudflare.com/) hosts the static frontend build.
- [Render](https://render.com/) hosts the FastAPI backend.
- [Supabase Postgres](https://supabase.com/docs/guides/database) persists users, products, seller inventory, likes, catalog data, and settings.
- [Supabase Storage](https://supabase.com/docs/guides/storage) persists product images in the public `products` bucket.
- [Docker Compose](https://docs.docker.com/compose/) supplies local PostgreSQL infrastructure when needed.

## Architecture

```text
Cloudflare Pages
  apps/web React + Vite SPA
        |
        | HTTPS JSON API
        v
Render
  apps/api FastAPI + SQLAlchemy
        |
        +--> Supabase Postgres
        |
        +--> Supabase Storage public products bucket
```

The architecture deliberately keeps the backend as the source of marketplace truth. The frontend never talks directly to Supabase. Supabase Auth is not used; authentication remains the existing JWT flow implemented by the FastAPI service.

Key boundaries:

- API routes live in `apps/api/app/api/routes`.
- Domain models live in `apps/api/app/models`.
- Pydantic schemas live in `apps/api/app/schemas`.
- Business helpers live in `apps/api/app/services`.
- Database sessions live in `apps/api/app/db`.
- React pages live in `apps/web/src/pages`.
- Shared frontend API and type definitions live in `apps/web/src/lib`.
- Client stores live in `apps/web/src/stores`.

## Repository Layout

```text
.
|-- apps
|   |-- api
|   |   |-- alembic
|   |   |   |-- env.py
|   |   |   `-- versions
|   |   |-- app
|   |   |   |-- api
|   |   |   |   `-- routes
|   |   |   |-- core
|   |   |   |-- db
|   |   |   |-- models
|   |   |   |-- schemas
|   |   |   |-- services
|   |   |   |-- main.py
|   |   |   `-- seed.py
|   |   |-- scripts
|   |   |   `-- render-start.sh
|   |   |-- tests
|   |   |-- alembic.ini
|   |   `-- pyproject.toml
|   `-- web
|       |-- public
|       |   `-- assets
|       |-- src
|       |   |-- app
|       |   |-- components
|       |   |-- lib
|       |   |-- pages
|       |   |-- stores
|       |   `-- tests
|       |-- package.json
|       |-- tailwind.config.ts
|       `-- vite.config.mjs
|-- docs
|-- infra
|-- scripts
|-- docker-compose.yml
`-- README.md
```

## Backend Deep Dive

### Application Entry

[apps/api/app/main.py](apps/api/app/main.py) creates the FastAPI app, configures CORS, mounts legacy `/media` serving, registers middleware, and includes the API routers under `/api`.

The app exposes:

- `GET /health`
- `POST /api/auth/login`
- `POST /api/auth/seller-signup`
- `GET /api/auth/me`
- `GET /api/catalog/brands`
- `GET /api/catalog/vehicle-brands`
- `GET /api/catalog/scales`
- `GET /api/catalog/tags`
- `GET /api/products`
- `GET /api/products/{slug}`
- `GET /api/search`
- `POST /api/products/{product_id}/likes`
- `POST /api/checkout/whatsapp-message`
- `GET /api/seller/products`
- `POST /api/seller/products`
- `PATCH /api/seller/products/{product_id}`
- `DELETE /api/seller/products/{product_id}`
- `POST /api/seller/products/{product_id}/images`
- `DELETE /api/seller/products/{product_id}/images/{image_id}`
- `PATCH /api/seller/products/{product_id}/images/order`
- `GET /api/admin/analytics`
- `GET /api/admin/sellers`
- `PATCH /api/admin/sellers/{seller_id}/approval`
- `GET /api/admin/products`
- `GET/PATCH /api/admin/settings`
- Admin catalog CRUD routes for brands, vehicle brands, scales, and tags.

### Configuration

[apps/api/app/core/config.py](apps/api/app/core/config.py) uses `pydantic-settings` to parse environment variables. It normalizes `postgres://` and `postgresql://` into SQLAlchemy's `postgresql+psycopg://` driver form. In Render-like environments it refuses to boot with SQLite or without Supabase Storage configuration, preventing silent production fallback to ephemeral state.

### Database Session

[apps/api/app/db/session.py](apps/api/app/db/session.py) creates the SQLAlchemy engine. Postgres uses `pool_pre_ping`, `pool_recycle`, and psycopg-friendly connection arguments for pooled Supabase connections.

### Models

Core SQLAlchemy models:

- `User`: login identity, role, active status, seller approval status.
- `SellerProfile`: shop name, internal tag, seller application metadata.
- `Brand`: diecast manufacturer taxonomy.
- `VehicleBrand`: real vehicle marque taxonomy.
- `Scale`: model scale taxonomy.
- `Tag`: searchable tags.
- `Product`: seller-owned marketplace listing.
- `ProductImage`: ordered gallery image metadata.
- `SiteSetting`: admin-managed runtime settings.

### Migrations

Alembic revisions cover:

- Initial schema.
- Product search document.
- Vehicle brands.
- Product like count.

[apps/api/alembic/env.py](apps/api/alembic/env.py) reads the same application settings as the runtime app, escapes percent-encoded database URLs for Alembic INI compatibility, and logs the active backend before applying migrations.

### Storage

[apps/api/app/services/uploads.py](apps/api/app/services/uploads.py) validates images and uploads new product images to Supabase Storage:

- Bucket: `products`
- Public URLs stored in `product_images.url`
- Seller object prefix: `seller-products/`
- Seed object prefix: `seed/`
- Supported MIME types: JPEG, PNG, WebP
- File signature verification: JPEG magic bytes, PNG signature, WebP RIFF/WEBP signature
- Max upload size: 5 MB
- Safe generated filenames through UUIDs

Legacy local `/media/products/...` URLs remain supported so older rows do not break.

### Search

Search is intentionally application-level for the current catalog size. The backend builds a `search_document` per product and combines normalization, tokenization, aliases, query variants, weighted matching, and ranking. Related products are ranked on the frontend using vehicle brand, model-family tokens, shared tags, scale, fuzzy token overlap, and small tie-breakers.

### Checkout

Checkout is WhatsApp-based. The backend formats a message from cart lines and site settings, then returns a WhatsApp URL. This keeps the MVP payment/shipping flow manual while preserving a clean future boundary for payment integration.

## Frontend Deep Dive

### App Shell

[apps/web/src/app/App.tsx](apps/web/src/app/App.tsx) defines public routes, lazy-loads heavier portal pages, applies scroll restoration, and hides the public navbar/footer on portal routes.

### API Client

[apps/web/src/lib/api.ts](apps/web/src/lib/api.ts) centralizes HTTP requests and typed API wrappers. It uses `VITE_API_URL` in production and defaults to the deployed Render API. It also handles image URL compatibility:

- Absolute Supabase public URLs pass through unchanged.
- Legacy `/media/...` URLs are resolved against the API origin.

### State Management

Zustand stores:

- Cart state in [apps/web/src/stores/cart-store.ts](apps/web/src/stores/cart-store.ts)
- Customer, seller, and admin auth namespaces in [apps/web/src/stores/auth-store.ts](apps/web/src/stores/auth-store.ts)
- Local liked-product UI state in [apps/web/src/stores/likes-store.ts](apps/web/src/stores/likes-store.ts)

TanStack Query owns server data for products, catalog options, auth session refreshes, seller inventory, admin analytics, settings, and mutation invalidation.

### Pages

- [HomePage](apps/web/src/pages/HomePage.tsx): premium landing surface, cinematic hero image, featured products, trending brands, recent inventory.
- [SearchPage](apps/web/src/pages/SearchPage.tsx): search and filters.
- [ProductPage](apps/web/src/pages/ProductPage.tsx): responsive gallery, product details, likes, add-to-cart, WhatsApp handoff, related products.
- [CartPage](apps/web/src/pages/CartPage.tsx): local cart, quantity controls, WhatsApp checkout.
- [LoginPage](apps/web/src/pages/LoginPage.tsx): customer/seller/admin login plus seller signup application flow.
- [SellerPortal](apps/web/src/pages/SellerPortal.tsx): inventory CRUD and product image management.
- [AdminPortal](apps/web/src/pages/AdminPortal.tsx): seller approvals, analytics, settings, and marketplace overview.

### Design System

The UI uses a dark collector-grade aesthetic with restrained borders, black and charcoal surfaces, muted foreground text, gold accent color, dense but readable portal layouts, and simple card patterns. The implementation uses Tailwind utility classes rather than a heavy component framework.

The homepage hero image is [apps/web/public/assets/revlane-hero.jpeg](apps/web/public/assets/revlane-hero.jpeg). It is eagerly loaded with high fetch priority because it is above the fold.

## Persistence And Storage

Persistent state is split by responsibility:

- Supabase Postgres stores users, seller profiles, products, product images metadata, catalog data, site settings, inventory, and like counts.
- Supabase Storage stores product image bytes.
- Browser local storage stores cart state, auth tokens, and local liked-product UI flags.

Render local disk is no longer required for new product image durability. `/media` remains for compatibility with older image rows and development fallback.

## Authentication And Authorization

RevLane uses backend-issued JWTs. It does not use Supabase Auth.

Roles:

- `customer`
- `seller`
- `admin`

Seller statuses:

- `pending`
- `approved`
- `rejected`

Authorization rules:

- Admin routes require `role=admin`.
- Seller inventory routes require `role=seller` and `seller_status=approved`.
- Seller signup creates a pending seller application.
- Pending sellers see a protected-route pending approval state instead of the seller dashboard.
- Auth namespaces are separated in local storage for customer, seller, and admin flows.

## Marketplace Workflows

### Customer

1. Browse homepage inventory.
2. Search or filter products.
3. Open product detail.
4. Like products.
5. Add products to cart.
6. Generate WhatsApp checkout.

### Seller

1. Apply through seller signup.
2. Wait for admin approval.
3. Log in after approval.
4. Create products.
5. Upload up to five images.
6. Delete or reorder product images.
7. Update price, stock, and product metadata.

### Admin

1. Log in through admin portal.
2. Review sellers and pending applications.
3. Approve or reject sellers.
4. Inspect products and analytics.
5. Update WhatsApp settings.
6. Manage catalog taxonomy through backend-supported routes.

## Search And Discovery

Search supports collector-oriented matching:

- Product names.
- Slugs.
- Descriptions.
- Diecast brand.
- Vehicle brand.
- Scale.
- Tags.
- Seller internal tags.
- Token variants and fuzzy-ish fallbacks for model names such as R34 and GT-R.

Related products prioritize:

- Vehicle brand match.
- Model-family similarity.
- Shared tags.
- Shared scale.
- Token and partial-token similarity.
- Light brand and popularity tie-breakers.

## Responsive UI And Performance

Responsive verification covers small mobile, mobile, tablet, desktop, and ultrawide viewports through Playwright.

Important layout choices:

- Product gallery uses stable aspect-ratio containers.
- Thumbnails scroll horizontally on narrow screens.
- CTA sections have stable spacing independent of image dimensions.
- The homepage hero uses explicit `width` and `height` attributes to prevent layout shift.
- The hero image uses eager loading and high fetch priority because it is above the fold.
- Route-level lazy loading reduces initial JavaScript pressure for seller/admin pages.
- Vite chunks vendor and route code for production.

## Local Development

### Requirements

- [Node.js](https://nodejs.org/)
- [npm](https://www.npmjs.com/)
- [Python 3.11+](https://www.python.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) if running local PostgreSQL

### Start PostgreSQL

```bash
docker compose up -d db
```

### Backend

```bash
cd apps/api
python -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip setuptools wheel
python -m pip install -e ".[dev]"
python -m alembic -c alembic.ini upgrade head
python -m app.seed
python -m uvicorn app.main:app --reload
```

### Frontend

```bash
cd apps/web
npm install
npm run dev
```

Default local frontend:

- [http://localhost:5173](http://localhost:5173)

Default local backend:

- [http://localhost:8000](http://localhost:8000)
- [http://localhost:8000/health](http://localhost:8000/health)

## Environment Variables

### Backend

```env
DATABASE_URL=postgresql+psycopg://user:password@host:5432/postgres
JWT_SECRET=change-me
BACKEND_CORS_ORIGINS=https://revlane.pages.dev,http://localhost:5173,http://127.0.0.1:5173
WHATSAPP_NUMBER=917975897308
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_STORAGE_BUCKET=products
UPLOAD_DIR=uploads
PYTHON_VERSION=3.12.7
```

Notes:

- `DATABASE_URL` is required in production.
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are required on Render for persistent uploads.
- `UPLOAD_DIR` remains for local fallback and old `/media` URLs.
- `SUPABASE_SERVICE_ROLE_KEY` must never be committed.

### Frontend

```env
VITE_API_URL=https://revlane.onrender.com/api
VITE_WHATSAPP_NUMBER=917975897308
```

## Database Migrations And Seed Data

Run migrations:

```bash
cd apps/api
python -m alembic -c alembic.ini upgrade head
```

Run seed:

```bash
cd apps/api
python -m app.seed
```

Seed behavior is idempotent. It creates missing demo users, catalog rows, settings, and products without duplicating records or clobbering existing marketplace state.

Seeded accounts:

- Admin: `admin@revlane.in` / `admin123`
- Sahil seller: `sahil@revlane.in` / `Sahil786#`
- Mahadev seller: `mahadev@revlane.in` / `mahadev123`

Seeded products:

- Nissan R34 Top Secret
- Mazda RX7 with Han's Figure
- Lamborghini Aventador
- Nissan R34 Z Tune

## Testing And Verification

### Backend

```bash
cd apps/api
python -m ruff check app tests alembic
python -m pytest
```

Backend tests cover:

- Auth and JWT behavior.
- Seller signup.
- Admin authorization.
- Seller authorization and product ownership.
- Product CRUD validation.
- Upload validation.
- Supabase Storage URL handling.
- Image delete and reorder behavior.
- Likes.
- Search.
- Vehicle brand filtering.
- WhatsApp checkout formatting.
- Seed idempotency.

### Frontend

```bash
cd apps/web
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

Frontend tests cover:

- API client behavior.
- Search utilities.
- Cart store behavior.
- Protected routes.
- Featured product ordering.
- Related product ranking.
- Mobile and desktop responsive flows.
- Hero rendering and overflow stability.
- Product gallery stability with many images.
- Auth namespace isolation.
- Seller signup UI.

### Full Verification Helper

```bash
.\scripts\verify.ps1
```

## Deployment

### Frontend: Cloudflare Pages

Recommended settings:

- Root directory: `apps/web`
- Build command: `npm run build`
- Build output directory: `dist`

### Backend: Render

Render settings:

- Root directory: `apps/api`
- Build command: `python -m pip install --upgrade pip setuptools wheel && python -m pip install -e .`
- Start command: `bash scripts/render-start.sh`

The Render start script:

1. Runs Alembic migrations.
2. Runs idempotent seed.
3. Starts Uvicorn.

See [docs/deployment.md](docs/deployment.md) for deployment-specific notes.

## Operational Notes

- New image uploads go to Supabase Storage.
- Old `/media` image URLs still resolve through the backend.
- Product deletion and image deletion attempt to remove the associated Supabase object before metadata is removed.
- The public Supabase bucket means image URLs can be rendered directly by the browser.
- Database migrations are safe to run on startup.
- Seed is safe to run on startup.
- The frontend is static and deployment-compatible with Cloudflare Pages.
- The backend is stateless apart from Supabase Postgres and Supabase Storage.

## Known Limitations

- Checkout is intentionally manual through WhatsApp.
- JWTs are stored in browser local storage; httpOnly cookie auth would be stronger for a higher-risk production marketplace.
- Email notification for seller signup is currently a logging scaffold, not a real mail provider integration.
- Search is strong for the current catalog size, but a much larger catalog should eventually use PostgreSQL full-text search and trigram indexes.
- Full admin taxonomy CRUD exists on the backend, while the current admin UI presents a compact operational surface.

## Reference Documentation

- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [TanStack Query](https://tanstack.com/query/latest)
- [Zustand](https://zustand-demo.pmnd.rs/)
- [React Router](https://reactrouter.com/)
- [Lucide](https://lucide.dev/)
- [FastAPI](https://fastapi.tiangolo.com/)
- [Pydantic](https://docs.pydantic.dev/)
- [SQLAlchemy](https://docs.sqlalchemy.org/)
- [Alembic](https://alembic.sqlalchemy.org/)
- [psycopg](https://www.psycopg.org/psycopg3/)
- [Uvicorn](https://www.uvicorn.org/)
- [Supabase Postgres](https://supabase.com/docs/guides/database)
- [Supabase Storage](https://supabase.com/docs/guides/storage)
- [Cloudflare Pages](https://pages.cloudflare.com/)
- [Render](https://render.com/)
- [Vitest](https://vitest.dev/)
- [Playwright](https://playwright.dev/)
- [Ruff](https://docs.astral.sh/ruff/)

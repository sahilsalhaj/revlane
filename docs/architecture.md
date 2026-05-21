# Diecast Marketplace Architecture

## Requirements Analysis

The marketplace is split into three systems that share one backend:

- Customer website: browse, search, filter, view products, manage a persistent cart, and generate a WhatsApp checkout message.
- Seller portal: authenticated inventory management scoped to the seller's own products.
- Admin portal: seller approval, catalog taxonomy management, product moderation, WhatsApp configuration, and analytics.

The first version is intentionally local-first and cloud-ready. The backend is stateless apart from PostgreSQL and uploaded media storage, and the frontend is a static Vite build that can be deployed to Cloudflare Pages.

## Implementation Plan

1. Build a clean monorepo with `apps/web`, `apps/api`, `docs`, and `infra`.
2. Implement FastAPI with SQLAlchemy models, Alembic migrations, JWT auth, role checks, rate limiting, validation, and search services.
3. Implement the React app as one deployable frontend with separated route groups for customer, seller, and admin.
4. Add seed data, test suites, env examples, and deployment docs.
5. Verify builds, migrations, tests, type safety, and requirement coverage before release.

## System Architecture

```text
Cloudflare Pages
  apps/web React SPA
        |
        | HTTPS REST API
        v
Render/Railway
  apps/api FastAPI
        |
        +--> Supabase PostgreSQL
        |
        +--> Supabase Storage public products bucket
```

Local development uses the same boundaries:

- `apps/web` runs on Vite.
- `apps/api` runs on Uvicorn.
- PostgreSQL runs locally through Docker Compose or a hosted dev database.

## Frontend Architecture

- React + Vite + TypeScript.
- TanStack Query owns server state and caching.
- Zustand owns local UI/client state such as cart and lightweight session state.
- Route-level lazy loading is used for seller/admin pages.
- shadcn-style components live in `src/components/ui`.
- Customer, seller, and admin features live in separate feature folders.

## Backend Architecture

- FastAPI app factory in `app/main.py`.
- SQLAlchemy models in `app/models`.
- Pydantic schemas in `app/schemas`.
- API routes grouped by domain under `app/api/routes`.
- Cross-cutting services under `app/services`.
- Settings, security, and rate limiting under `app/core`.

## Folder Structure

```text
.
├── apps
│   ├── api
│   │   ├── alembic
│   │   ├── app
│   │   │   ├── api
│   │   │   ├── core
│   │   │   ├── db
│   │   │   ├── models
│   │   │   ├── schemas
│   │   │   └── services
│   │   └── tests
│   └── web
│       ├── public
│       └── src
│           ├── app
│           ├── components
│           ├── features
│           ├── lib
│           ├── pages
│           ├── stores
│           └── tests
├── docs
└── infra
```

## Database Schema

Core entities:

- `users`: login identity, role, seller approval state.
- `seller_profiles`: public shop profile connected one-to-one with seller users.
- `brands`: predefined product brands.
- `scales`: predefined model scales.
- `tags`: searchable taxonomy tags.
- `products`: marketplace product records owned by sellers.
- `product_images`: ordered product gallery images.
- `product_tags`: many-to-many product tags.
- `site_settings`: admin-managed runtime configuration, including WhatsApp checkout format.

Products are scoped by `seller_id`, allowing seller APIs to enforce ownership without complex tenant plumbing.

## API Structure

- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/catalog/brands`
- `GET /api/catalog/scales`
- `GET /api/catalog/tags`
- `GET /api/products`
- `GET /api/products/{slug}`
- `GET /api/search`
- `POST /api/checkout/whatsapp-message`
- `GET /api/seller/products`
- `POST /api/seller/products`
- `PATCH /api/seller/products/{id}`
- `DELETE /api/seller/products/{id}`
- `POST /api/seller/products/{id}/images`
- `GET /api/admin/sellers`
- `PATCH /api/admin/sellers/{id}/approval`
- `GET /api/admin/products`
- `POST/PATCH/DELETE /api/admin/brands`
- `POST/PATCH/DELETE /api/admin/scales`
- `POST/PATCH/DELETE /api/admin/tags`
- `GET/PATCH /api/admin/settings`
- `GET /api/admin/analytics`

## Deployment Strategy

- Frontend: Cloudflare Pages with `VITE_API_URL` pointed at the backend.
- Backend: Render/Railway Python service using `uvicorn app.main:app`.
- Database: Neon/Supabase PostgreSQL with `DATABASE_URL`.
- Migrations: run `alembic upgrade head` during release.
- Uploads: Supabase Storage for production product images; `/media` local serving remains for development and older image URLs.

## Testing Strategy

- Backend unit tests: search scoring, WhatsApp formatting, security helpers.
- Backend integration/API tests: auth, role checks, product CRUD, search, checkout.
- Migration verification: `alembic upgrade head`.
- Frontend unit tests: cart persistence, search normalization, UI utilities.
- Frontend integration tests: route rendering, checkout message generation.
- Responsive UI tests: Playwright viewport checks for mobile and desktop.
- Performance: production Vite build, lazy route chunks, Lighthouse on deployed preview.

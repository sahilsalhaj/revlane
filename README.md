# RevLane

Production-grade multi-vendor diecast marketplace with three systems:

- Customer website
- Seller portal
- Admin portal

The project is intentionally clean and local-first: one React/Vite frontend, one FastAPI backend, PostgreSQL-compatible models, Alembic migrations, focused tests, and cloud deployment paths that do not require a rewrite.

## Stack

Frontend:

- React + Vite + TypeScript
- Tailwind CSS
- shadcn-style UI primitives
- TanStack Query
- Zustand
- Framer Motion, used lightly

Backend:

- Python FastAPI
- PostgreSQL
- SQLAlchemy
- Alembic
- JWT authentication

## Project Structure

```text
apps/
  api/   FastAPI backend, SQLAlchemy models, Alembic migrations, tests
  web/   React customer site, seller portal, admin portal, tests
docs/    Architecture, API, deployment, and testing notes
infra/   Local infrastructure helpers
```

## Local Development

1. Start PostgreSQL:

```bash
docker compose up -d db
```

2. Backend:

```bash
cd apps/api
python -m venv .venv
.venv\Scripts\activate
pip install -e ".[dev]"
copy .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
```

3. Frontend:

```bash
cd apps/web
npm install
copy .env.example .env
npm run dev
```

Default launch seed logins:

- Admin: `admin@revlane.in` / `admin123`
- Sahil: `sahil@revlane.in` / `Sahil786#`
- Mahadev: `mahadev@revlane.in` / `mahadev123`

## Verification

Backend:

```bash
cd apps/api
python -m pytest
alembic upgrade head
```

Frontend:

```bash
cd apps/web
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

## Deployment

- Frontend: Cloudflare Pages from `apps/web`, build command `npm run build`, output `dist`.
- Backend: Render/Railway from `apps/api`, start command `bash scripts/render-start.sh`.
- Database: Neon or Supabase PostgreSQL.
- Migrations and seed: the Render start script runs `alembic upgrade head` and `python -m app.seed` before Uvicorn.

See [docs/deployment.md](docs/deployment.md) for environment variables and release notes.

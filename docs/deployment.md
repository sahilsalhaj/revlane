# Deployment Guide

## Frontend: Cloudflare Pages

Build settings:

- Root directory: `apps/web`
- Build command: `npm run build`
- Build output directory: `dist`

Environment:

```env
VITE_API_URL=https://revlane.onrender.com/api
VITE_WHATSAPP_NUMBER=917975897308
```

## Backend: Render/Railway

Build command:

```bash
pip install -e .
```

Start command:

```bash
bash scripts/render-start.sh
```

The service root directory must be:

```bash
apps/api
```

Render runs build and start commands from the configured root directory, so `alembic.ini`,
`alembic/`, and `app/` are expected to be directly under the working directory.
The start script runs migrations first, runs the idempotent seed, then starts Uvicorn.

Environment:

```env
JWT_SECRET=change-me
BACKEND_CORS_ORIGINS=https://revlane.pages.dev
WHATSAPP_NUMBER=917975897308
DATABASE_URL=sqlite:////var/data/revlane.db
UPLOAD_DIR=/var/data/uploads
```

For the current SQLite MVP on Render, attach a persistent disk mounted at `/var/data`.
Only paths under that mount survive deploys and restarts, so both `DATABASE_URL` and
`UPLOAD_DIR` should point there. Without a disk, SQLite and uploaded files are recreated on
deploy; the seed products will come back, but seller-created data and uploads will not persist.
Keep migrations in the start command for SQLite-on-disk deployments because Render pre-deploy
commands run on a separate instance and cannot access attached persistent disks.

For PostgreSQL instead, set `DATABASE_URL` to a managed Postgres URL such as:

```env
DATABASE_URL=postgresql+psycopg://user:password@host:5432/db
```

Use a standard PostgreSQL connection string. The app uses portable SQLAlchemy models and Alembic migrations, so Neon and Supabase both work without provider-specific changes.

## Frontend Production Environment

Cloudflare Pages should set:

```env
VITE_API_URL=https://revlane.onrender.com/api
VITE_WHATSAPP_NUMBER=917975897308
```

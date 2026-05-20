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
python -m pip install --upgrade pip setuptools wheel && python -m pip install -e .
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
DATABASE_URL=postgresql+psycopg://user:password@host:5432/db
UPLOAD_DIR=uploads
PYTHON_VERSION=3.12.7
```

Use the Supabase pooler or direct database URL. The app normalizes `postgres://` and
`postgresql://` URLs to SQLAlchemy's `postgresql+psycopg://` driver form because the project
ships with psycopg v3.

`UPLOAD_DIR=uploads` is enough for the seeded product images because the start script recreates
them on every deploy. Seller-uploaded files are still local filesystem-backed and should move to
object storage before relying on uploaded media as durable production data.

## Frontend Production Environment

Cloudflare Pages should set:

```env
VITE_API_URL=https://revlane.onrender.com/api
VITE_WHATSAPP_NUMBER=917975897308
```

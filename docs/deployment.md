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
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
UPLOAD_DIR=uploads
PYTHON_VERSION=3.12.7
```

Use the Supabase pooler or direct database URL. The app normalizes `postgres://` and
`postgresql://` URLs to SQLAlchemy's `postgresql+psycopg://` driver form because the project
ships with psycopg v3.

Product uploads are stored in the public Supabase Storage bucket named `products`. The `/media`
route and `UPLOAD_DIR` remain for backward compatibility with any older local image URLs, but new
seller uploads and configured seed images use Supabase Storage.

## Frontend Production Environment

Cloudflare Pages should set:

```env
VITE_API_URL=https://revlane.onrender.com/api
VITE_WHATSAPP_NUMBER=917975897308
```

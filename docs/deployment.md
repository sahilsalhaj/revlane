# Deployment Guide

## Frontend: Cloudflare Pages

Build settings:

- Root directory: `apps/web`
- Build command: `npm run build`
- Build output directory: `dist`

Environment:

```env
VITE_API_URL=https://your-api.example.com/api
VITE_WHATSAPP_NUMBER=919999999999
```

## Backend: Render/Railway

Start command:

```bash
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Release command:

```bash
alembic upgrade head
```

Environment:

```env
DATABASE_URL=postgresql+psycopg://user:password@host:5432/db
JWT_SECRET=change-me
BACKEND_CORS_ORIGINS=https://your-pages-domain.pages.dev
WHATSAPP_NUMBER=919999999999
```

## Database: Neon/Supabase

Use a standard PostgreSQL connection string. The app uses portable SQLAlchemy models and Alembic migrations, so Neon and Supabase both work without provider-specific changes.

# Runtime State Snapshot

Date: 2026-05-20

## Database Configuration

- No local `apps/api/.env` file is present in this checkout.
- `apps/api/app/core/config.py` defaults `database_url` to `sqlite:///./dev.db`.
- `apps/api/alembic.ini` also points Alembic at `sqlite:///./dev.db`.
- `docker-compose.yml` defines a PostgreSQL 16 service, but this checkout is not currently configured to use it without adding `DATABASE_URL`.
- No external database service credentials or configuration are present in the repository checkout.

## Current Local Database

- Active local database file: `apps/api/dev.db`
- Database type currently in use by default: local SQLite
- File size at inspection before launch seed refresh: 176128 bytes
- Alembic version: `0002_product_search_document`
- Tables present: `alembic_version`, `brands`, `product_images`, `product_tags`, `products`, `scales`, `seller_profiles`, `site_settings`, `tags`, `users`

## Seeded Data Counts

- Launch seed users: RevLane admin, Sahil seller, Mahadev seller
- Launch seed products: 4
- Launch sellers:
  - Sahil: `sahil@revlane.in` / `Sahil786#`
  - Mahadev: `mahadev@revlane.in` / `mahadev123`
  - Admin: `admin@revlane.in` / `admin123`
- WhatsApp checkout number: `917975897308`
- Seed product images are copied from `apps/api/app/sample_images` into the configured upload directory and served through the existing `/media` route.

## Runtime Notes

The backend remains PostgreSQL-compatible through SQLAlchemy and Alembic, and the Docker compose file can run a local PostgreSQL service. In the current working tree, however, the app runs against local SQLite by default unless `DATABASE_URL` is supplied.

Uploaded media still goes through `app.services.uploads`, so local filesystem storage can be replaced later with Supabase Storage, S3, R2, or another object-store implementation behind the same boundary.

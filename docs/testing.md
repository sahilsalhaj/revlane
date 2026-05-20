# Testing and Verification

## Backend

```bash
cd apps/api
python -m pytest
alembic upgrade head
```

Coverage targets:

- Search normalization, tokenization, and weighted scoring.
- JWT auth and role-based permissions.
- Seller product ownership.
- Admin taxonomy management.
- WhatsApp checkout formatting.
- File upload validation.

## Frontend

```bash
cd apps/web
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

Coverage targets:

- Cart persistence.
- Search query normalization examples: `r34`, `r 34`, `r-34`, `skyline r34`, `34`.
- Product page rendering.
- Checkout WhatsApp URL generation.
- Mobile and desktop responsive smoke tests.

## Final Release Checklist

- Production frontend build passes.
- Backend test suite passes.
- Alembic migration applies from scratch.
- Seed data loads.
- Role-protected routes reject unauthorized access.
- Seller data is scoped by owner.
- Product search ordering matches relevance rules.
- Lighthouse review shows no avoidable render-blocking assets.

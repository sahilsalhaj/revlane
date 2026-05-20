This file is the source of truth for the project requirements.
Before making architecture or implementation decisions, always review this file.
Do not ignore requirements from this document.


Build a production-grade multi-vendor diecast marketplace with 3 systems:

1. Customer website
2. Seller portal
3. Admin portal

Before coding:

* analyze requirements
* create implementation plan
* define architecture
* define folder structure
* define database schema
* define API structure
* define deployment strategy
* define testing strategy

Tech stack:
Frontend:

* React + Vite + TypeScript
* Tailwind CSS
* shadcn/ui
* TanStack Query
* Zustand
* Framer Motion (minimal only)

Backend:

* Python FastAPI
* PostgreSQL
* SQLAlchemy
* Alembic
* JWT authentication

Architecture:

* local-first development on laptop
* cloud-ready with minimal deployment changes
* frontend deployable to Cloudflare Pages
* backend deployable to Render/Railway
* database compatible with Neon/Supabase

UI/UX:

* dark mode only
* premium automotive collector aesthetic
* modern luxury minimal design
* smooth and highly reactive UI
* mobile-first but desktop optimized too
* use production-grade component libraries
* avoid flashy gradients, glassmorphism, neon, clutter, template-like design

Performance:

* extremely fast and responsive
* lazy loading
* code splitting
* caching
* optimized rendering
* minimized rerenders
* skeleton loaders
* optimized image handling
* excellent Lighthouse scores

Customer website:

* premium homepage
* featured products
* trending brands
* recently added products
* sticky navbar
* advanced search
* cart top-right

Product system:
Each product supports:

* name
* slug
* description
* brand
* scale
* price
* quantity remaining
* condition
* opening parts info
* tags
* multiple images
* seller/shop internal tag
* timestamps

Use dedicated SEO-friendly product pages with:

* image gallery
* zoom
* related products
* stock visibility
* smooth transitions

Search:
Implement advanced intelligent search with:

* normalization
* fuzzy matching
* tokenization
* weighted relevance scoring

Search examples:

* r34
* r 34
* r-34
* skyline r34
* 34

Prioritize:

1. exact matches
2. normalized matches
3. partial matches
4. tag relevance

Filters:

* brand
* scale
* price
* condition
* stock
* tags

Use modern smooth filter UI optimized for UX.

Cart:

* persistent local storage cart
* smooth updates
* quantity editing
* remove items

Checkout:
NO payment gateway.

At checkout:

* generate formatted WhatsApp message
* include products, quantities, prices, subtotal
* open WhatsApp with prefilled message to configured number

Seller portal:

* separate seller login
* inventory dashboard
* add/edit/delete products
* upload multiple images
* manage stock
* manage pricing
* searchable predefined dropdowns for brands/scales
* sellers cannot create arbitrary brands
* sellers cannot access other seller data

Admin portal:

* manage sellers
* approve/reject sellers
* manage products
* manage brands
* manage scales
* manage tags
* configure WhatsApp message format
* analytics dashboard
* role-based permissions

Security:

* JWT auth
* password hashing
* input validation
* protected routes
* role-based access
* rate limiting
* secure file upload validation

SEO:

* semantic HTML
* dynamic meta tags
* Open Graph tags
* sitemap.xml
* robots.txt
* SEO-friendly URLs

Testing and verification:
Before completion:

* run unit tests
* integration tests
* API tests
* auth tests
* search tests
* cart persistence tests
* responsive UI tests
* performance tests

Also:

* verify production builds
* verify type safety
* verify database migrations
* check memory leaks
* check unnecessary rerenders
* validate all requirements were implemented

Finally:

* review entire project
* refactor weak areas
* ensure scalability and maintainability
* generate README
* setup guide
* local development guide
* deployment guide
* environment variable examples
* seed data

Prioritize:

* clean architecture
* scalability
* maintainability
* speed
* premium UX
* future extensibility

Avoid:

* overengineering
* bloated abstractions
* poor UX
* slow rendering
* unnecessary complexity

# API Contract

All endpoints are prefixed with `/api`. Protected endpoints use a bearer JWT.

## Auth

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/login` | Public | Login with email/password |
| GET | `/auth/me` | User | Return current user |

## Catalog

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/catalog/brands` | Public | List approved brands |
| GET | `/catalog/scales` | Public | List approved scales |
| GET | `/catalog/tags` | Public | List tags |

## Products and Search

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/products` | Public | Browse products with filters |
| GET | `/products/{slug}` | Public | Product detail page |
| GET | `/search?q=` | Public | Weighted fuzzy search |

## Checkout

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/checkout/whatsapp-message` | Public | Generate WhatsApp checkout text and URL |

## Seller

Seller endpoints require role `seller` and approval status `approved`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/seller/products` | Seller inventory |
| POST | `/seller/products` | Create product |
| PATCH | `/seller/products/{id}` | Update owned product |
| DELETE | `/seller/products/{id}` | Delete owned product |
| POST | `/seller/products/{id}/images` | Upload product images |

## Admin

Admin endpoints require role `admin`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/sellers` | Manage sellers |
| PATCH | `/admin/sellers/{id}/approval` | Approve/reject seller |
| GET | `/admin/products` | Review products |
| CRUD | `/admin/brands` | Manage brands |
| CRUD | `/admin/scales` | Manage scales |
| CRUD | `/admin/tags` | Manage tags |
| GET/PATCH | `/admin/settings` | Runtime settings |
| GET | `/admin/analytics` | Marketplace metrics |

# Orders and customer account service

This is the independent customer-account, inquiry-review, and manual shipment-status service for the hybrid integration. It does not replace the main site, Catalog, commerce API, ERP, or PIM.

## Run locally

Start the main website and Catalog API first (default `http://localhost:8091`), then from the repository root run:

```powershell
python -m services.orders.app serve
```

Open `http://localhost:8092/` for the customer portal or `http://localhost:8092/staff` for the employee workspace. The service binds to `127.0.0.1` by default.

Optional configuration:

| Environment variable | Default | Purpose |
|---|---|---|
| `CATALOG_BASE_URL` | `http://127.0.0.1:8091` | Server-to-server read-only Catalog base URL |
| `MAIN_SITE_URL` | `http://localhost:8091` | Destination for the portal's catalogue and logistics links |
| `ORDERS_DB` | `services/orders/state/orders.sqlite3` | Private SQLite storage path |
| `ORDERS_SECURE_COOKIE` | unset | Set to `1` when HTTPS is terminated in front of this service |

Provision staff interactively; the password is prompted and is never part of a command argument:

```powershell
python -m services.orders.app create-staff --username inquiry-1 --role inquiry --name "Inquiry staff"
python -m services.orders.app create-staff --username procurement-1 --role procurement --name "Procurement staff"
python -m services.orders.app create-staff --username logistics-1 --role logistics --name "Logistics staff"
python -m services.orders.app create-staff --username manager-1 --role manager --name "Manager"
```

There are no seeded users or default passwords. Local account and inquiry records are generated in the ignored `services/orders/state/` directory; never commit that directory or real customer data.

## Included behavior

- Russian-phone-format account registration/sign-in, saved addresses, favorites, and recently viewed Catalog products.
- Inquiry submission using current Catalog `product_id`, SKU, manufacturer part number and unit; the service revalidates the product server-side and stores no client-supplied price or stock.
- Four server-enforced staff roles: inquiry coordination, procurement checks, logistics checks/tracking, and manager status approval.
- Customer inquiry history and manually entered shipment events. Staff must confirm an inquiry before recording shipment tracking.
- Customer and staff sessions use HttpOnly/SameSite cookies, CSRF tokens, Origin checks, PBKDF2 password hashes, and basic per-IP login/registration limits.

## Explicit limits

This remains a local course prototype. It does not share accounts with the main website or its `/api/commerce` session; add a normal link from the main site rather than attempting cross-port browser requests. Prices and availability remain Catalog facts and may be unknown. Inquiry submission does not confirm an order, reserve inventory, create ERP documents, take payment, book a carrier, or synchronize live tracking.

Address entry is manual. The legacy map/geocoding/routing provider has not been moved into this service; do not enable third-party map calls until the team agrees on provider, privacy, and server-side proxy behavior. The main-site owner should add the local demo entry point `http://localhost:8092/` where appropriate; do not modify the main site's shared shell in this module.

Run the focused checks from the repository root:

```powershell
python -m unittest services.orders.test_app -v
```

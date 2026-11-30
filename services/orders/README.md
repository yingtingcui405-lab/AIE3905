# Orders and customer account service

This is the independent customer-account, inquiry-review, logistics-demo, and manual shipment-status service for the hybrid integration. It does not replace the main site, Catalog, commerce API, ERP, or PIM.

## Run locally

Start the main website and Catalog API first (default `http://localhost:8091`), then from the repository root run:

```powershell
python -m services.orders.app serve
```

Open `http://localhost:8092/` for the customer portal, `http://localhost:8092/staff` for the employee workspace, or `http://localhost:8092/logistics` for the warehouse locator and illustrative Russia route. The service binds to `127.0.0.1` by default.

Optional configuration:

| Environment variable | Default | Purpose |
|---|---|---|
| `CATALOG_BASE_URL` | `http://127.0.0.1:8091` | Server-to-server read-only Catalog base URL |
| `MAIN_SITE_URL` | `http://localhost:8091` | Destination for catalogue and legacy page links |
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

The unified project launchers also run `setup-staff` on startup. They create only roles that do not already have an account, prompt for each password locally, and leave existing accounts unchanged. Their default short usernames are `xj`, `cg`, `wl`, and `zg`; new usernames can be changed during setup and must be 2–3 ASCII letters, numbers, dots, underscores, or hyphens. All roles use `/staff`; the signed-in role controls the workspace actions and the server independently enforces the same permissions.

## Included behavior

- Russian-phone-format account registration/sign-in, saved addresses, favorites, and recently viewed Catalog products.
- Inquiry submission using current Catalog `product_id`, SKU, manufacturer part number and unit; the service revalidates the product server-side and stores no client-supplied price or stock.
- Four server-enforced staff roles: inquiry coordination, procurement checks, logistics checks/tracking, and manager status approval.
- Customer inquiry history and manually entered shipment events. Staff must confirm an inquiry before recording shipment tracking.
- Approximate company-network warehouse markers, address lookup, and illustrative route/lead-time demonstrations on `/logistics`.
- Address coordinates are stored with saved addresses and copied into the inquiry's delivery-address snapshot.
- Customer and staff sessions use HttpOnly/SameSite cookies, CSRF tokens, Origin checks, PBKDF2 password hashes, and basic per-IP login/registration limits.

## Explicit limits

This remains a local course prototype. It does not share accounts with the main website or its `/api/commerce` session; add a normal link from the main site rather than attempting cross-port browser requests. Prices and availability remain Catalog facts and may be unknown. Inquiry submission does not confirm an order, reserve inventory, create ERP documents, take payment, book a carrier, or synchronize live tracking.

The map uses Esri tiles in the browser and server-side Photon lookup with OpenStreetMap Nominatim fallback; illustrative driving routes use the public OSRM service. Search terms or coordinates are sent to map providers when online lookup is needed. Warehouse positions and route/lead-time values are approximate demonstrations, not verified addresses or delivery commitments. The customer page's addresses and inquiry/shipment records remain available on this service; there is no shared main-site login or automatic carrier synchronization. Add a normal link to `http://localhost:8092/` or `/logistics` where appropriate; do not modify the main site's shared shell in this module.

Run the focused checks from the repository root:

```powershell
python -m unittest services.orders.test_app -v
```

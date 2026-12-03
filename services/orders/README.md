# Orders and customer account service

This service provides the customer-account, inquiry-review, logistics-demo, and manual shipment-status APIs. The customer-facing pages are served through the main site at `http://localhost:8091/customer`; the Orders API remains a local backend on port 8092 and is reached through the main site's same-origin proxy. It does not replace the main site, Catalog, commerce API, ERP, or PIM.

## Run locally

Start the main website and Catalog API first (default `http://localhost:8091`), then from the repository root run:

```powershell
python -m services.orders.app serve
```

Open `http://localhost:8091/customer` for the personal home, `http://localhost:8091/customer/staff` for the employee workspace, and `http://localhost:8091/logistics.html` for the combined company logistics and warehouse/route experience. The service binds to `127.0.0.1` by default. Port 8092 is the backend API, not a separate customer entry point; the legacy `/customer/logistics` and `/logistics` URLs redirect to the unified page.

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
- The storefront basket is imported as a purchase request and submitted to this service; it appears in the shared staff queue without requiring a confirmed price or stock check first.
- The inquiry role records a price and currency for every line, then sends the verified quotation back to the customer. Customers can move that quotation into the catalogue basket and accept it there to submit an order.
- Inquiry submission using current Catalog `product_id`, SKU, manufacturer part number and unit; the service revalidates the product server-side and stores no client-supplied price or stock.
- Four server-enforced staff roles: inquiry coordination and quotation, procurement checks, logistics checks/tracking, and manager review.
- Customer inquiry history and manually entered shipment events. Staff must confirm an inquiry before recording shipment tracking.
- Approximate company-network warehouse markers, address lookup, and illustrative route/lead-time demonstrations on `/logistics`.
- Address coordinates are stored with saved addresses and copied into the inquiry's delivery-address snapshot.
- Customer and staff sessions use HttpOnly/SameSite cookies, CSRF tokens, Origin checks, PBKDF2 password hashes, and basic per-IP login/registration limits.

## Explicit limits

This remains a local course prototype. Account sessions are distinct from the main website's `/api/commerce` session, even though the pages are accessed through the same 8091 origin. The 8091 server proxies approved API paths to this backend and applies the browser-origin checks; do not make cross-port browser requests. Quoted prices are entered by staff and are not Catalog facts. Submitting an inquiry does not confirm an order; a customer must accept the quotation from the basket. Acceptance records the order but does not reserve inventory, create ERP documents, take payment, book a carrier, or synchronize live tracking.

The map uses Esri tiles in the browser and server-side Photon lookup with OpenStreetMap Nominatim fallback; illustrative driving routes use the public OSRM service. Search terms or coordinates are sent to map providers when online lookup is needed. Warehouse positions and route/lead-time values are approximate demonstrations, not verified addresses or delivery commitments. The customer page's addresses and inquiry/shipment records remain available on this service; there is no shared main-site commerce login or automatic carrier synchronization.

Run the focused checks from the repository root:

```powershell
python -m unittest services.orders.test_app -v
```

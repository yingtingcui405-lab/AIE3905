# Customer account, inquiries and order handling

This service provides the customer-account, inquiry-review, logistics-demo, and manual shipment-status APIs. The customer-facing pages are served through the main site at `http://localhost:8091/customer`; the Orders API remains a local backend on port 8092 and is reached through the main site's same-origin proxy. It does not replace the main site, Catalog, commerce API, ERP, or PIM.

## Public pages and routes

| Public path | Purpose |
|---|---|
| `/account` | Registration, login, saved addresses, favorites, inquiry draft and inquiry history |
| `/account?view=inquiry` | Continue the main site's selected products and quantities |
| `/staff` | Unified employee entry point |
| `/staff/orders` | Inquiry, procurement, logistics and manager workspaces |
| `/account/logistics` | Address/map selection and illustrative route tools |
| `/api/orders/*` | Customer and staff endpoints forwarded to this service's `/api/*` |
| `/api/catalog/*` | Read-only product catalog, handled directly by the existing Catalog API |
| `/support?product_id=…&lang=zh` | Customer service with product context |

Start the whole project with the root deployment launcher. It starts the gateway, Catalog, orders and support services. Port 8092 is an internal service and is not the user-facing website. For isolated API development only:

```sh
python -m services.orders.app serve
```

Open `http://localhost:8091/customer` for the personal home, `http://localhost:8091/customer/staff` for the employee workspace, and `http://localhost:8091/logistics.html` for the combined company logistics and warehouse/route experience. The service binds to `127.0.0.1` by default. Port 8092 is the backend API, not a separate customer entry point; the legacy `/customer/logistics` and `/logistics` URLs redirect to the unified page.

Optional configuration:

| Environment variable | Default | Purpose |
|---|---|---|
| `CATALOG_BASE_URL` | `http://127.0.0.1:8093` | Server-to-server read-only product validation |
| `MAIN_SITE_URL` | `http://localhost:8091` | Main website redirect destination |
| `ORDERS_DB` | `services/orders/state/orders.sqlite3` | SQLite file; unified deployment sets `deployment/state/orders/orders.sqlite3` |
| `ORDERS_SECURE_COOKIE` | unset | Set to `1` behind HTTPS |

## Inquiry handoff

1. Product pages and bulk selection retain the original `product_id` and quantity in the main site's inquiry list. The original Catalog preview checks the selection.
2. Continue inquiry writes `gdstar-rfq-handoff-v1` to localStorage and opens `/account?view=inquiry`. The original list is retained until successful submission.
3. The account portal retrieves current product details from `/api/catalog`, merges the handoff into a persistent `gdstar-account-draft-v1`, and retains the draft across login/reload. An unavailable item remains in the draft for explicit correction instead of disappearing.
4. The customer chooses an address and submits. The server reloads every product from Catalog, validates publication and quantity, and records its identity, localized names and inquiry unit. Client-supplied prices and inventory are rejected.
5. A persistent `requestId` prevents duplicate inquiries on retries; reusing it for different contents returns HTTP 409. The identity and inquiry insert are one database transaction. Requests without a key remain supported for existing clients.
6. After a successful response the portal removes submitted quantities from the originating main-site list while retaining later-added quantities, and clears the submitted account draft. The same record appears in customer history and authorized staff queues.

The preview service's older `/api/commerce` sessions remain separate and are used for selection validation and legacy records. New customer inquiries from the site are submitted to `/api/orders/rfqs`; they are not duplicated into the old commerce store. Existing legacy record URLs remain readable.

## Accounts and staff

Customer registration accepts international-format phone numbers; SMS ownership verification is not connected. Passwords are hashed; sessions use HttpOnly/SameSite cookies, CSRF tokens, Origin checks and basic rate limiting. Customer and order-staff sessions use separate cookies, so employee and customer tabs do not sign each other out. Existing old-cookie staff sessions remain readable during transition. There are no seeded users or default passwords.

Provision staff explicitly with the same `ORDERS_DB` as deployment; normal server startup does not block on password prompts:

```sh
ORDERS_DB=deployment/state/orders/orders.sqlite3 python -m services.orders.app setup-staff
# Or add a specific role:
ORDERS_DB=deployment/state/orders/orders.sqlite3 python -m services.orders.app create-staff --username cg --role procurement --name "采购"
```

Passwords are prompted, not placed in command arguments. `setup-staff` preserves existing roles and offers short usernames `xj`, `cg`, `wl`, `zg`. Keep database files private and out of Git.

The server independently enforces four roles: inquiry coordination, procurement checks, logistics checks/tracking, and manager status approval. It serializes checklist read/modify/write operations before reading, so concurrent departments cannot overwrite each other's checks. Logistics responses expose the saved shipping check. Editing an address's city, street or postcode clears its old map point unless a new point is explicitly supplied; label-only edits preserve the point.

## Media and language

- Russian-phone-format account registration/sign-in, saved addresses, favorites, and recently viewed Catalog products.
- The storefront basket is imported as a purchase request and submitted to this service; it appears in the shared staff queue without requiring a confirmed price or stock check first.
- The inquiry role records a price and currency for every line, then sends the verified quotation back to the customer. Customers can move that quotation into the catalogue basket and accept it there to submit an order.
- Inquiry submission using current Catalog `product_id`, SKU, manufacturer part number and unit; the service revalidates the product server-side and stores no client-supplied price or stock.
- Four server-enforced staff roles: inquiry coordination and quotation, procurement checks, logistics checks/tracking, and manager review.
- Customer inquiry history and manually entered shipment events. Staff must confirm an inquiry before recording shipment tracking.
- Approximate company-network warehouse markers, address lookup, and illustrative route/lead-time demonstrations on `/logistics`.
- Address coordinates are stored with saved addresses and copied into the inquiry's delivery-address snapshot.
- Customer and staff sessions use HttpOnly/SameSite cookies, CSRF tokens, Origin checks, PBKDF2 password hashes, and basic per-IP login/registration limits.

## Boundaries

This remains a local course prototype. Account sessions are distinct from the main website's `/api/commerce` session, even though the pages are accessed through the same 8091 origin. The 8091 server proxies approved API paths to this backend and applies the browser-origin checks; do not make cross-port browser requests. Quoted prices are entered by staff and are not Catalog facts. Submitting an inquiry does not confirm an order; a customer must accept the quotation from the basket. Acceptance records the order but does not reserve inventory, create ERP documents, take payment, book a carrier, or synchronize live tracking.

The map uses Esri tiles in the browser and server-side Photon lookup with OpenStreetMap Nominatim fallback; illustrative driving routes use the public OSRM service. Search terms or coordinates are sent to map providers when online lookup is needed. Warehouse positions and route/lead-time values are approximate demonstrations, not verified addresses or delivery commitments. The customer page's addresses and inquiry/shipment records remain available on this service; there is no shared main-site commerce login or automatic carrier synchronization.

## Files and checks

- `app.py`: HTTP/API routes, auth, product revalidation, SQLite workflow and staff authorization.
- `map_api.py`: external lookup/routing adapters and conservative failure handling.
- `test_app.py`: isolated HTTP regression tests; Catalog is mocked in these tests and does not constitute live ERP/browser acceptance.
- `assets/modules/orders/index.html`, `staff.html`, `logistics.html`: customer, staff and map views.
- `assets/modules/orders/app.js`: same-origin requests, localized views, inquiry draft/handoff and account interactions.
- `assets/modules/orders/warehouse-locator.js`: interactive map; its API calls use `/api/orders/places` and `/api/orders/routes`.
- `js/procurement.js`: original selection/preview/compare page and account handoff.

```sh
python -m unittest services.orders.test_app -v
```

Live acceptance must separately verify the gateway, actual Catalog records, photograph loading, account submission and staff readback. Use a separate `ORDERS_DB` for acceptance so test customers, addresses and inquiries do not enter operational data.

For opt-in acceptance against the running real Catalog (temporary orders database, no Catalog mocks):

```sh
python -m services.orders.test_live_catalog --report test-results/integration/orders-live.json
```

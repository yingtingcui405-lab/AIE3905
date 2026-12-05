# Customer account, inquiries and order handling

This service provides the customer-account, inquiry-review, logistics-demo, and manual shipment-status APIs. The customer-facing pages are served through the main site at `http://localhost:8091/customer`; the Orders API remains a local backend on port 8092 and is reached through the main site's same-origin proxy. It does not replace the main site, Catalog, commerce API, ERP, or PIM.

## Public pages and routes

| Public path | Purpose |
|---|---|
| `/customer` (`/account` redirects here) | Registration, login, saved addresses, favorites, purchase-request draft and history |
| `/customer?quote=1` | Import the catalogue basket/inquiry list into the persistent purchase-request draft |
| `/procurement.html?view=cart` | Review the basket; submit a purchase request or accept a staff quotation |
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

## Purchase requests and quotations

1. Catalogue selections retain the existing `product_id` and quantity in `gd-real-cart` or `gd-real-rfq`. The basket uses the existing Catalog/commerce preview; it does not require an invented price or stock value.
2. **Submit purchase request** opens `/customer?quote=1#quote-form`. The account page merges the saved selections into `gd-account-rfq-v1`, retrieves current product details from `/api/catalog`, then clears the imported source lists only after successfully saving the merged draft. Login, reload or a failed submission retains the account draft. Unavailable products remain visible for correction.
3. Address, identifier, note and submission metadata are saved separately in `gd-account-rfq-request-v1`. An unchanged retry reuses its `requestId`, including after a reload. Changing the submitted contents generates a new identifier.
4. The browser submits `POST /api/orders/rfqs`; the gateway forwards it to the Orders backend's `/api/rfqs`. The server reloads each product from Catalog and validates identity, publication and quantity. Client-supplied prices and stock are rejected. Reusing a request identifier for different contents returns HTTP 409.
5. A successful response clears the submitted account draft and submission metadata. The record appears in customer history and the authorized staff queue. Procurement/logistics staff complete their checks; the inquiry specialist enters a price and currency for each line and sends the quotation.
6. The customer adds a quotation to an empty basket. `gd-real-quote-cart-v1` records its order identifier and quoted lines; changing the basket invalidates acceptance until the quotation is added again. Acceptance uses public `POST /api/orders/orders/<id>/accept`, forwarded to backend `/api/orders/<id>/accept`. A failed request remains retryable. Successful acceptance clears the basket and records `confirmed`; repeated acceptance is idempotent.

The old `gdstar-rfq-handoff-v1` / `gdstar-account-draft-v1` flow is retired. Do not restore its removed `saveDraft` / `acknowledgeSubmission` calls or mix those keys into the current purchase-list flow. `/procurement.html?view=rfq` now redirects to `/customer?quote=1`.

The preview service's `/api/commerce` sessions remain separate, for selection validation and legacy records. Current purchase requests are saved by Orders, not duplicated into the commerce store. Staff-entered quotation prices are not Catalog prices. Acceptance does not take payment, reserve stock or create ERP sales documents.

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

- International-phone-format account registration/sign-in, saved addresses, favorites, and recently viewed Catalog products; SMS verification is not connected.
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
- `assets/modules/orders/app.js`: customer/staff views, same-origin Orders requests, purchase-list import, persistent draft/submission metadata, quotations, addresses and favorites.
- `assets/modules/orders/warehouse-locator.js`: interactive map; its API calls use `/api/orders/places` and `/api/orders/routes`.
- `js/procurement.js`: catalogue basket/preview/compare, redirect to purchase-request entry, quoted-basket validation and quotation acceptance through the public gateway.

```sh
python -m unittest services.orders.test_app -v
```

Live acceptance must separately verify the gateway, actual Catalog records, photograph loading, account submission and staff readback. Use a separate `ORDERS_DB` for acceptance so test customers, addresses and inquiries do not enter operational data.

For opt-in acceptance against the running real Catalog (temporary orders database, no Catalog mocks):

```sh
python -m services.orders.test_live_catalog --report test-results/integration/orders-live.json
```

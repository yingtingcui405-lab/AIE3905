# Customer account, inquiries and order handling

The module is part of the unified GD-STAR site. Public browser traffic uses one origin (`http://localhost:8091`); the gateway forwards account operations to the private orders service. ERPNext, PIM and the independent gallery remain unchanged. The orders database stores customer activity and inquiry workflow, not product master records.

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

Account product cards read approved photographs directly from the same gallery URLs as the main site. Reference photographs remain labeled beside the image, with the photographed brand/part number and a difference description. Fallbacks are limited to verified photograph records from the API. No generated placeholders or substitute drawings are introduced. Cards, saved parts and new inquiry records use the same product's Chinese, Russian or English name. Catalog paging is server-side; it is not limited to the first page.

## Boundaries

An inquiry is a request for staff review, not a confirmed sale. Enterprise prices, cost, actual inventory and availability are not invented. Submitting an inquiry does not reserve stock, write ERP sales documents, charge payment, book a carrier or synchronize live carrier tracking. Staff checklist/status changes are manually entered operational records; they do not establish an ERP transaction.

The map uses Esri tiles, server-side Photon lookup with OpenStreetMap Nominatim fallback, and public OSRM routing. Search terms/coordinates are sent to providers on lookup. Network markers, routes and lead-time demonstrations are approximate and do not establish confirmed warehouse addresses or delivery commitments.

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

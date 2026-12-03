import http.cookiejar
import json
import sqlite3
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest.mock import patch

from services.orders import app


PRODUCT_ID = "c9d01a45-00c5-4db4-b3bc-b68e1fc64f20"
PRODUCT = {
    "product_id": PRODUCT_ID,
    "sku": "BMW-TEST-01",
    "manufacturer_part_number": "11-22-33",
    "brand": "BMW",
    "name": "Test part",
    "uom": "piece",
    "status": "active",
    "is_published": True,
}


class Client:
    def __init__(self, base_url):
        self.base_url = base_url
        self.cookies = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cookies))
        self.csrf = ""

    def request(self, method, path, payload=None, csrf=True):
        body = json.dumps(payload).encode("utf-8") if payload is not None else None
        headers = {"Accept": "application/json"}
        if body is not None:
            headers["Content-Type"] = "application/json"
        if method not in {"GET", "HEAD"}:
            headers["Origin"] = self.base_url
            if csrf and self.csrf:
                headers["X-CSRF-Token"] = self.csrf
        request = urllib.request.Request(
            self.base_url + path,
            data=body,
            headers=headers,
            method=method,
        )
        try:
            response = self.opener.open(request)
        except urllib.error.HTTPError as error:
            response = error
        result = json.loads(response.read().decode("utf-8"))
        if result.get("csrfToken"):
            self.csrf = result["csrfToken"]
        return response.status, result


class OrdersServiceTests(unittest.TestCase):
    def setUp(self):
        app.RATE_ATTEMPTS.clear()
        self.temp = tempfile.TemporaryDirectory()
        self.previous_database = app.DATABASE
        app.DATABASE = Path(self.temp.name) / "orders.sqlite3"
        app.initialize_database()
        self.server = app.ThreadingHTTPServer(("127.0.0.1", 0), app.OrdersHandler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        host, port = self.server.server_address
        self.base_url = f"http://{host}:{port}"
        self.customer = Client(self.base_url)
        self.product_patch = patch.object(app, "catalog_product", return_value=PRODUCT)
        self.product_patch.start()
        self.addCleanup(self.product_patch.stop)

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=3)
        app.DATABASE = self.previous_database
        self.temp.cleanup()

    def sign_up_customer(self):
        status, response = self.customer.request("POST", "/api/signup", {
            "displayName": "Test Customer",
            "phone": "+79000000001",
            "password": "customer-test-password",
        }, csrf=False)
        self.assertEqual(status, 201)
        return response

    def add_address(self):
        status, response = self.customer.request("POST", "/api/addresses", {
            "label": "Home",
            "city": "Moscow",
            "address": "Test street 1",
            "postcode": "101000",
        })
        self.assertEqual(status, 201)
        return response["address"]["id"]

    def add_order(self):
        address_id = self.add_address()
        status, response = self.customer.request("POST", "/api/rfqs", {
            "addressId": address_id,
            "identifier": "VIN-TEST",
            "note": "Please verify fitment.",
            "items": [{"product_id": PRODUCT_ID, "quantity": 2}],
        })
        self.assertEqual(status, 201)
        return response["id"]

    def create_staff(self, username, role):
        salt = b"test-salt-123456"
        digest = app.password_digest("staff-test-password", salt, 1000)
        with app.connect() as connection:
            connection.execute(
                "INSERT INTO staff(username,display_name,role,password_salt,password_hash,iterations) VALUES(?,?,?,?,?,?)",
                (username, username.title(), role, salt, digest, 1000),
            )
        return Client(self.base_url)

    def staff_login(self, client, username):
        status, response = client.request("POST", "/api/staff/login", {
            "username": username,
            "password": "staff-test-password",
        }, csrf=False)
        self.assertEqual(status, 200)
        return response

    def test_customer_and_staff_sessions_coexist_in_one_browser(self):
        self.sign_up_customer()
        customer_csrf = self.customer.csrf
        self.create_staff("cg", "procurement")
        self.staff_login(self.customer, "cg")
        staff_csrf = self.customer.csrf
        status, session = self.customer.request("GET", "/api/session")
        self.assertEqual(status, 200)
        self.assertEqual(session["accountType"], "customer")
        self.assertEqual(session["csrfToken"], customer_csrf)
        self.add_address()
        status, session = self.customer.request("GET", "/api/staff/session")
        self.assertEqual(status, 200)
        self.assertTrue(session["authenticated"])
        self.assertEqual(session["csrfToken"], staff_csrf)
        status, _ = self.customer.request("POST", "/api/staff/logout", {})
        self.assertEqual(status, 200)
        status, session = self.customer.request("GET", "/api/session")
        self.assertTrue(session["authenticated"])
        self.assertEqual(session["accountType"], "customer")
        status, session = self.customer.request("GET", "/api/staff/session")
        self.assertFalse(session["authenticated"])

    def test_inquiry_request_id_replays_and_rejects_changed_payload(self):
        self.sign_up_customer()
        payload = {"addressId": self.add_address(), "identifier": "", "note": "", "requestId": "retry-request-0001",
                   "items": [{"product_id": PRODUCT_ID, "quantity": 2}]}
        first_status, first = self.customer.request("POST", "/api/rfqs", payload)
        retry_status, retry = self.customer.request("POST", "/api/rfqs", payload)
        self.assertEqual(first_status, 201)
        self.assertEqual(retry_status, 200)
        self.assertEqual(first["id"], retry["id"])
        self.assertTrue(retry["replayed"])
        payload["items"][0]["quantity"] = 3
        status, _ = self.customer.request("POST", "/api/rfqs", payload)
        self.assertEqual(status, 409)
        with app.connect() as connection:
            self.assertEqual(connection.execute("SELECT count(*) FROM orders").fetchone()[0], 1)
            item = json.loads(connection.execute("SELECT items_json FROM orders").fetchone()[0])[0]
            self.assertNotIn("price", item)
            self.assertNotIn("stock", item)

    def test_edit_address_clears_stale_coordinates_but_label_edit_preserves(self):
        self.sign_up_customer()
        payload = {"label": "Home", "city": "Moscow", "address": "Street 1", "postcode": "100001",
                   "latitude": 55.75, "longitude": 37.61}
        _, created = self.customer.request("POST", "/api/addresses", payload)
        identifier = created["address"]["id"]
        plain = {key: payload[key] for key in ("label", "city", "address", "postcode")}
        plain["label"] = "Office"
        status, response = self.customer.request("PATCH", f"/api/addresses/{identifier}", plain)
        self.assertEqual(status, 200)
        self.assertEqual(response["address"]["latitude"], 55.75)
        plain["address"] = "Different street 9"
        status, response = self.customer.request("PATCH", f"/api/addresses/{identifier}", plain)
        self.assertEqual(status, 200)
        self.assertIsNone(response["address"]["latitude"])
        self.assertIsNone(response["address"]["longitude"])
        with app.connect() as connection:
            saved = connection.execute("SELECT * FROM addresses WHERE id=?", (identifier,)).fetchone()
            self.assertIsNone(saved["latitude"])

    def test_parallel_department_checks_merge_and_logistics_reads_shipping(self):
        self.sign_up_customer()
        identifier = self.add_order()
        procurement = self.create_staff("cg", "procurement")
        logistics = self.create_staff("wl", "logistics")
        self.staff_login(procurement, "cg")
        self.staff_login(logistics, "wl")
        gate = threading.Barrier(2)
        statuses = []
        def update(client, checks):
            gate.wait(timeout=5)
            statuses.append(client.request("PATCH", f"/api/staff/orders/{identifier}", {"checks": checks})[0])
        threads = [threading.Thread(target=update, args=(procurement, {"fitment": True, "stock": True, "price": True, "origin": True})),
                   threading.Thread(target=update, args=(logistics, {"shipping": True}))]
        for thread in threads: thread.start()
        for thread in threads: thread.join(timeout=10)
        self.assertEqual(sorted(statuses), [200, 200])
        with app.connect() as connection:
            checks = json.loads(connection.execute("SELECT checks_json FROM orders WHERE id=?", (identifier,)).fetchone()[0])
        self.assertTrue(all(checks.get(key) for key in app.CHECK_KEYS))
        status, response = logistics.request("GET", "/api/staff/orders")
        self.assertEqual(status, 200)
        self.assertEqual(response["orders"][0]["checks"], {"shipping": True})

    def test_initial_staff_setup_creates_short_usernames_and_preserves_existing_roles(self):
        app.create_staff("boss", "manager", "主管", "existing-manager-password")
        with patch("builtins.input", side_effect=["long", "xj", "", "", "", "", ""]), \
                patch("getpass.getpass", side_effect=["staff-password-1"] * 6):
            app.setup_missing_staff()

        with app.connect() as connection:
            rows = connection.execute("SELECT username, display_name, role FROM staff").fetchall()
        accounts = {row["role"]: (row["username"], row["display_name"]) for row in rows}
        self.assertEqual(accounts["inquiry"], ("xj", "询价"))
        self.assertEqual(accounts["procurement"], ("cg", "采购"))
        self.assertEqual(accounts["logistics"], ("wl", "物流"))
        self.assertEqual(accounts["manager"], ("boss", "主管"))
        self.assertTrue(all(len(accounts[role][0]) <= 3 for role in ("inquiry", "procurement", "logistics")))
        staff = Client(self.base_url)
        status, _ = staff.request("POST", "/api/staff/login", {
            "username": "xj",
            "password": "staff-password-1",
        }, csrf=False)
        self.assertEqual(status, 200)

        with patch("builtins.input", side_effect=AssertionError("existing staff must not prompt")), \
                patch("getpass.getpass", side_effect=AssertionError("existing staff must not prompt")):
            app.setup_missing_staff()

    def test_customer_inquiry_uses_catalog_identity_and_not_client_prices(self):
        self.sign_up_customer()
        order_id = self.add_order()
        status, response = self.customer.request("GET", "/api/orders")
        self.assertEqual(status, 200)
        self.assertEqual(response["orders"][0]["id"], order_id)
        line = response["orders"][0]["items"][0]
        self.assertEqual(line["product_id"], PRODUCT_ID)
        self.assertEqual(line["sku"], PRODUCT["sku"])
        self.assertNotIn("price", line)
        self.assertNotIn("stock", line)
        self.assertNotIn("payment", response["orders"][0])

    def test_csrf_and_customer_address_ownership_are_enforced(self):
        self.sign_up_customer()
        status, response = self.customer.request(
            "POST",
            "/api/addresses",
            {"label": "Home", "city": "Moscow", "address": "", "postcode": ""},
            csrf=False,
        )
        self.assertEqual(status, 403)
        address_id = self.add_address()
        stranger = Client(self.base_url)
        self.sign_up_customer_as(stranger)
        status, response = stranger.request("PATCH", f"/api/addresses/{address_id}", {
            "label": "Changed", "city": "Kazan", "address": "", "postcode": "",
        })
        self.assertEqual(status, 404)

    def sign_up_customer_as(self, client):
        status, _ = client.request("POST", "/api/signup", {
            "displayName": "Another Customer",
            "phone": "+79000000002",
            "password": "customer-test-password",
        }, csrf=False)
        self.assertEqual(status, 201)

    def test_role_permissions_and_tracking_gate(self):
        self.sign_up_customer()
        order_id = self.add_order()
        procurement = self.create_staff("procurement", "procurement")
        self.staff_login(procurement, "procurement")
        status, _ = procurement.request("PATCH", f"/api/staff/orders/{order_id}", {
            "checks": {"shipping": True},
        })
        self.assertEqual(status, 403)

        logistics = self.create_staff("logistics", "logistics")
        self.staff_login(logistics, "logistics")
        status, _ = logistics.request("PATCH", f"/api/staff/orders/{order_id}/tracking", {
            "carrier": "Test carrier",
            "trackingNumber": "TEST-123",
            "status": "in_transit",
            "note": "",
        })
        self.assertEqual(status, 409)

        manager = self.create_staff("manager", "manager")
        self.staff_login(manager, "manager")
        status, _ = manager.request("PATCH", f"/api/staff/orders/{order_id}", {"status": "quoted"})
        self.assertEqual(status, 403)
        status, _ = manager.request("PATCH", f"/api/staff/orders/{order_id}", {"status": "review"})
        self.assertEqual(status, 200)

        status, _ = procurement.request("PATCH", f"/api/staff/orders/{order_id}", {
            "checks": {"fitment": True, "stock": True, "price": True, "origin": True},
        })
        self.assertEqual(status, 200)
        status, _ = logistics.request("PATCH", f"/api/staff/orders/{order_id}", {
            "checks": {"shipping": True},
        })
        self.assertEqual(status, 200)
        inquiry = self.create_staff("inquiry", "inquiry")
        self.staff_login(inquiry, "inquiry")
        status, _ = inquiry.request("PATCH", f"/api/staff/orders/{order_id}", {
            "status": "quoted",
            "quote": {"items": [{
                "product_id": PRODUCT_ID,
                "unit_price": "1250.50",
                "currency": "RUB",
            }]},
        })
        self.assertEqual(status, 200)
        status, customer_orders = self.customer.request("GET", "/api/orders")
        self.assertEqual(status, 200)
        quoted_order = next(order for order in customer_orders["orders"] if order["id"] == order_id)
        self.assertEqual(quoted_order["status"], "quoted")
        self.assertEqual(quoted_order["items"][0]["quoted_unit_price"], "1250.50")
        self.assertEqual(quoted_order["items"][0]["quote_currency"], "RUB")
        status, _ = manager.request("PATCH", f"/api/staff/orders/{order_id}", {"status": "confirmed"})
        self.assertEqual(status, 400)
        status, accepted = self.customer.request("POST", f"/api/orders/{order_id}/accept", {})
        self.assertEqual(status, 200)
        self.assertEqual(accepted["status"], "confirmed")
        status, accepted_again = self.customer.request("POST", f"/api/orders/{order_id}/accept", {})
        self.assertEqual(status, 200)
        self.assertTrue(accepted_again["unchanged"])
        other_customer = Client(self.base_url)
        self.sign_up_customer_as(other_customer)
        status, _ = other_customer.request("POST", f"/api/orders/{order_id}/accept", {})
        self.assertEqual(status, 404)
        status, tracking = logistics.request("PATCH", f"/api/staff/orders/{order_id}/tracking", {
            "carrier": "Test carrier",
            "trackingNumber": "TEST-123",
            "status": "in_transit",
            "note": "Departed warehouse",
        })
        self.assertEqual(status, 200)
        self.assertEqual(tracking["shipmentStatus"], "in_transit")
        status, manager_orders = manager.request("GET", "/api/staff/orders")
        self.assertEqual(status, 200)
        reviewed = next(order for order in manager_orders["orders"] if order["id"] == order_id)
        self.assertTrue(reviewed["history"])
        self.assertNotIn("customer_id", reviewed)
        status, customer_orders = self.customer.request("GET", "/api/orders")
        self.assertEqual(status, 200)
        self.assertEqual(customer_orders["orders"][0]["trackingEvents"][0]["status"], "in_transit")

    def test_inquiry_quote_requires_all_checks_and_rejects_invalid_prices(self):
        self.sign_up_customer()
        order_id = self.add_order()
        inquiry = self.create_staff("inquiry", "inquiry")
        self.staff_login(inquiry, "inquiry")
        quote = {"items": [{
            "product_id": PRODUCT_ID,
            "unit_price": "99.99",
            "currency": "RUB",
        }]}
        status, _ = inquiry.request("PATCH", f"/api/staff/orders/{order_id}", {
            "status": "quoted",
            "quote": quote,
        })
        self.assertEqual(status, 400)
        manager = self.create_staff("manager", "manager")
        self.staff_login(manager, "manager")
        status, _ = manager.request("PATCH", f"/api/staff/orders/{order_id}", {"status": "review"})
        self.assertEqual(status, 200)
        status, _ = inquiry.request("PATCH", f"/api/staff/orders/{order_id}", {
            "status": "quoted",
            "quote": {"items": [{
                "product_id": PRODUCT_ID,
                "unit_price": "1e-999999",
                "currency": "RUB",
            }]},
        })
        self.assertEqual(status, 400)
        with self.assertRaises(ValueError):
            app.quoted_order_lines([app.order_line(PRODUCT, 1)], {"items": [{
                "product_id": PRODUCT_ID,
                "unit_price": "1e-999999",
                "currency": "RUB",
            }]})

    def test_service_serves_module_pages_and_assets(self):
        for path in (
            "/assets/modules/orders/app.js",
            "/assets/modules/orders/logistics.html",
            "/assets/modules/orders/world-countries.svg",
        ):
            with urllib.request.urlopen(self.base_url + path) as response:
                self.assertEqual(response.status, 200)

        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, request, response, code, message, headers, new_url):
                return None

        opener = urllib.request.build_opener(NoRedirect)
        redirects = {
            "/": "http://localhost:8091/customer",
            "/staff": "http://localhost:8091/customer/staff",
            "/logistics": "http://localhost:8091/logistics.html",
            "/support?product_id=abc&lang=ru": "http://localhost:8091/support?product_id=abc&lang=ru",
            "/index.html": "http://localhost:8091/index.html",
            "/products.html": "http://localhost:8091/products.html",
        }
        for path, target in redirects.items():
            with self.subTest(path=path):
                with self.assertRaises(urllib.error.HTTPError) as redirect:
                    opener.open(self.base_url + path)
                self.assertEqual(redirect.exception.code, 302)
                self.assertEqual(redirect.exception.headers["Location"], target)

    def test_module_csp_allows_both_configured_map_tile_sources(self):
        with urllib.request.urlopen(
            self.base_url + "/assets/modules/orders/logistics.html",
            timeout=3,
        ) as response:
            policy = response.headers["Content-Security-Policy"]
            self.assertIn("https://server.arcgisonline.com", policy)
            self.assertIn("https://tile.openstreetmap.org", policy)

    def test_map_endpoints_proxy_provider_results(self):
        places = [{"lat": 55.7558, "lon": 37.6173, "city": "Moscow"}]
        route = {"distance": 1234, "duration": 456, "coordinates": [[37.6, 55.7], [37.7, 55.8]]}
        with patch.object(app.map_api, "search_places", return_value=places) as search:
            status, response = self.customer.request("GET", "/api/places?q=Moscow&language=en")
        self.assertEqual(status, 200)
        self.assertEqual(response["places"], places)
        search.assert_called_once_with("Moscow", "en")

        with patch.object(app.map_api, "driving_route", return_value=route) as driving_route:
            status, response = self.customer.request(
                "GET",
                "/api/routes?fromLat=55.7&fromLon=37.6&toLat=55.8&toLon=37.7",
            )
        self.assertEqual(status, 200)
        self.assertEqual(response, route)
        driving_route.assert_called_once_with({
            "fromLat": "55.7",
            "fromLon": "37.6",
            "toLat": "55.8",
            "toLon": "37.7",
        })

    def test_address_coordinates_are_validated_and_kept_in_order_snapshot(self):
        self.sign_up_customer()
        for coordinates in (
            {"latitude": 91, "longitude": 37},
            {"latitude": 55.7},
        ):
            status, _ = self.customer.request("POST", "/api/addresses", {
                "label": "Map location",
                "city": "Moscow",
                "address": "",
                "postcode": "",
                **coordinates,
            })
            self.assertEqual(status, 400)

        status, response = self.customer.request("POST", "/api/addresses", {
            "label": "Moscow",
            "city": "Moscow",
            "address": "Red Square",
            "postcode": "109012",
            "latitude": 55.7558,
            "longitude": 37.6173,
        })
        self.assertEqual(status, 201)
        self.assertEqual(response["address"]["latitude"], 55.7558)
        address_id = response["address"]["id"]
        status, profile = self.customer.request("GET", "/api/profile")
        self.assertEqual(status, 200)
        self.assertEqual(profile["addresses"][0]["longitude"], 37.6173)

        status, _ = self.customer.request("POST", "/api/rfqs", {
            "addressId": address_id,
            "identifier": "",
            "note": "",
            "items": [{"product_id": PRODUCT_ID, "quantity": 1}],
        })
        self.assertEqual(status, 201)
        status, orders = self.customer.request("GET", "/api/orders")
        self.assertEqual(status, 200)
        self.assertEqual(orders["orders"][0]["deliveryAddress"]["latitude"], 55.7558)
        self.assertEqual(orders["orders"][0]["deliveryAddress"]["longitude"], 37.6173)

    def test_initialize_database_migrates_existing_addresses_table(self):
        database = Path(self.temp.name) / "legacy.sqlite3"
        connection = sqlite3.connect(database)
        try:
            connection.execute(
                """CREATE TABLE addresses (
                    id TEXT PRIMARY KEY,
                    customer_id TEXT NOT NULL,
                    label TEXT NOT NULL,
                    city TEXT NOT NULL,
                    address TEXT NOT NULL,
                    postcode TEXT NOT NULL,
                    is_default INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                )"""
            )
            connection.execute(
                "INSERT INTO addresses(id,customer_id,label,city,address,postcode,is_default,created_at) VALUES(?,?,?,?,?,?,?,?)",
                ("legacy-address", "legacy-customer", "Home", "Moscow", "", "", 1, "2024-01-01T00:00:00+00:00"),
            )
            connection.commit()
        finally:
            connection.close()
        previous_database = app.DATABASE
        try:
            app.DATABASE = database
            app.initialize_database()
            with app.connect() as connection:
                columns = {row["name"] for row in connection.execute("PRAGMA table_info(addresses)")}
                legacy_address = connection.execute(
                    "SELECT label,latitude,longitude FROM addresses WHERE id=?",
                    ("legacy-address",),
                ).fetchone()
            self.assertIn("latitude", columns)
            self.assertIn("longitude", columns)
            self.assertEqual(legacy_address["label"], "Home")
            self.assertIsNone(legacy_address["latitude"])
            self.assertIsNone(legacy_address["longitude"])
        finally:
            app.DATABASE = previous_database


if __name__ == "__main__":
    unittest.main()

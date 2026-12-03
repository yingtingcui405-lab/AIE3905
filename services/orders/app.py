from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import math
import os
import re
import secrets
import sqlite3
import sys
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from . import map_api


ROOT = Path(__file__).resolve().parents[2]
WEB_ROOT = ROOT / "assets" / "modules" / "orders"
DATABASE = Path(os.environ.get("ORDERS_DB", str(ROOT / "services" / "orders" / "state" / "orders.sqlite3")))
CATALOG_BASE_URL = os.environ.get("CATALOG_BASE_URL", "http://127.0.0.1:8093").rstrip("/")
MAIN_SITE_URL = os.environ.get("MAIN_SITE_URL", "http://localhost:8091").rstrip("/")
SESSION_SECONDS = 7 * 24 * 60 * 60
PBKDF2_ITERATIONS = 260_000
ORDER_STATUSES = {"new", "review", "quoted", "confirmed", "declined", "closed"}
STATUS_FLOW = {
    "new": {"review", "declined"},
    "review": {"quoted", "declined"},
    "quoted": {"declined"},
    "confirmed": {"closed"},
    "declined": {"review", "closed"},
    "closed": set(),
}
CHECK_KEYS = {"fitment", "stock", "price", "shipping", "origin"}
PROCUREMENT_CHECKS = {"fitment", "stock", "price", "origin"}
TRACKING_STATUSES = {
    "label_created",
    "in_transit",
    "customs_clearance",
    "arrived_at_warehouse",
    "out_for_delivery",
    "delivered",
    "exception",
}
QUOTE_CURRENCIES = {"CNY", "EUR", "RUB", "USD"}
STAFF_ROLES = {"inquiry", "procurement", "logistics", "manager"}
INITIAL_STAFF = (
    ("inquiry", "xj", "询价"),
    ("procurement", "cg", "采购"),
    ("logistics", "wl", "物流"),
    ("manager", "zg", "主管"),
)
PHONE_RE = re.compile(r"^\+[1-9]\d{7,14}$")
UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)
RATE_ATTEMPTS: dict[tuple[str, str], list[float]] = {}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class ClosingConnection(sqlite3.Connection):
    def __exit__(self, exc_type, exc_value, traceback_value):
        try:
            return super().__exit__(exc_type, exc_value, traceback_value)
        finally:
            self.close()


def connect() -> sqlite3.Connection:
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE, timeout=10, factory=ClosingConnection)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 10000")
    return connection


def initialize_database() -> None:
    with connect() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS customers (
                id TEXT PRIMARY KEY,
                phone TEXT NOT NULL UNIQUE,
                display_name TEXT NOT NULL,
                password_salt BLOB NOT NULL,
                password_hash BLOB NOT NULL,
                iterations INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS staff (
                username TEXT PRIMARY KEY,
                display_name TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('inquiry','procurement','logistics','manager')),
                password_salt BLOB NOT NULL,
                password_hash BLOB NOT NULL,
                iterations INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                csrf_token TEXT NOT NULL,
                account_type TEXT NOT NULL CHECK(account_type IN ('customer','staff')),
                account_id TEXT NOT NULL,
                role TEXT,
                expires_at REAL NOT NULL
            );
            CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
            CREATE TABLE IF NOT EXISTS addresses (
                id TEXT PRIMARY KEY,
                customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
                label TEXT NOT NULL,
                city TEXT NOT NULL,
                address TEXT NOT NULL,
                postcode TEXT NOT NULL,
                latitude REAL,
                longitude REAL,
                is_default INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS addresses_customer_idx ON addresses(customer_id);
            CREATE TABLE IF NOT EXISTS favorites (
                customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
                product_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                PRIMARY KEY(customer_id, product_id)
            );
            CREATE TABLE IF NOT EXISTS recent_products (
                customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
                product_id TEXT NOT NULL,
                viewed_at TEXT NOT NULL,
                PRIMARY KEY(customer_id, product_id)
            );
            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY,
                customer_id TEXT NOT NULL REFERENCES customers(id),
                identifier TEXT NOT NULL,
                destination_city TEXT NOT NULL,
                delivery_address_json TEXT NOT NULL,
                items_json TEXT NOT NULL,
                customer_note TEXT NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('new','review','quoted','confirmed','declined','closed')),
                checks_json TEXT NOT NULL,
                staff_note TEXT NOT NULL DEFAULT '',
                carrier_name TEXT NOT NULL DEFAULT '',
                tracking_number TEXT NOT NULL DEFAULT '',
                shipment_status TEXT NOT NULL DEFAULT '',
                tracking_events_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                shipment_updated_at TEXT NOT NULL DEFAULT ''
            );
            CREATE INDEX IF NOT EXISTS orders_customer_created_idx ON orders(customer_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS orders_status_created_idx ON orders(status, created_at DESC);
            CREATE TABLE IF NOT EXISTS inquiry_requests (
                customer_id TEXT NOT NULL REFERENCES customers(id),
                request_id TEXT NOT NULL,
                payload_hash TEXT NOT NULL,
                order_id TEXT NOT NULL REFERENCES orders(id),
                PRIMARY KEY(customer_id, request_id)
            );
            CREATE TABLE IF NOT EXISTS order_audit (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
                username TEXT NOT NULL,
                role TEXT NOT NULL,
                changes_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS order_audit_order_created_idx ON order_audit(order_id, created_at DESC);
            """
        )
        address_columns = {
            row["name"] for row in connection.execute("PRAGMA table_info(addresses)")
        }
        if "latitude" not in address_columns:
            connection.execute("ALTER TABLE addresses ADD COLUMN latitude REAL")
        if "longitude" not in address_columns:
            connection.execute("ALTER TABLE addresses ADD COLUMN longitude REAL")
        connection.execute("DELETE FROM sessions WHERE expires_at <= ?", (time.time(),))


def clean_text(value: object, label: str, maximum: int, minimum: int = 1) -> str:
    if not isinstance(value, str):
        raise ValueError(f"{label} is required.")
    value = " ".join(value.split())
    if not minimum <= len(value) <= maximum:
        raise ValueError(f"{label} must contain {minimum}-{maximum} characters.")
    return value


def address_coordinates(payload: dict[str, Any]) -> tuple[float | None, float | None]:
    if "latitude" not in payload and "longitude" not in payload:
        return None, None
    latitude = payload.get("latitude")
    longitude = payload.get("longitude")
    if latitude is None and longitude is None:
        return None, None
    if type(latitude) not in {int, float} or type(longitude) not in {int, float}:
        raise ValueError("Provide both map coordinates as numbers.")
    latitude_value = float(latitude)
    longitude_value = float(longitude)
    if (
        not math.isfinite(latitude_value)
        or not math.isfinite(longitude_value)
        or abs(latitude_value) > 90
        or abs(longitude_value) > 180
    ):
        raise ValueError("Map coordinates are outside valid ranges.")
    return latitude_value, longitude_value


def normalize_phone(value: object) -> str:
    if not isinstance(value, str):
        raise ValueError("Enter a phone number in international format.")
    phone = re.sub(r"[\s().-]", "", value)
    if not PHONE_RE.fullmatch(phone):
        raise ValueError("Enter a valid international phone number, for example +7 900 000-00-00.")
    return phone


def password_digest(password: str, salt: bytes, iterations: int = PBKDF2_ITERATIONS) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)


def rate_allowed(bucket: str, key: str, maximum: int, window: int) -> bool:
    now = time.time()
    attempts = [stamp for stamp in RATE_ATTEMPTS.get((bucket, key), []) if now - stamp < window]
    if len(attempts) >= maximum:
        RATE_ATTEMPTS[(bucket, key)] = attempts
        return False
    attempts.append(now)
    RATE_ATTEMPTS[(bucket, key)] = attempts
    return True


def catalog_get(path: str) -> dict[str, Any]:
    request = urllib.request.Request(
        f"{CATALOG_BASE_URL}{path}",
        headers={"Accept": "application/json", "User-Agent": "AIE3905Orders/1.0"},
    )
    try:
        with urllib.request.urlopen(request, timeout=6) as response:
            payload = json.loads(response.read(2_000_000).decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError) as error:
        raise RuntimeError("The product catalogue is temporarily unavailable.") from error
    if not isinstance(payload, dict) or not isinstance(payload.get("data"), dict):
        raise RuntimeError("The product catalogue returned an unexpected response.")
    return payload["data"]


def catalog_product(product_id: object) -> dict[str, Any]:
    if not isinstance(product_id, str) or not UUID_RE.fullmatch(product_id):
        raise ValueError("Choose a valid catalogue product.")
    data = catalog_get(f"/api/catalog/products/{urllib.parse.quote(product_id, safe='')}")
    if data.get("status") != "active" or data.get("is_published") is not True:
        raise ValueError("This product is no longer available for inquiry.")
    return data


def order_line(product: dict[str, Any], quantity: object) -> dict[str, Any]:
    if type(quantity) is not int or quantity < 1 or quantity > 100_000:
        raise ValueError("Each requested quantity must be between 1 and 100000.")
    return {
        "product_id": product["product_id"],
        "sku": product["sku"],
        "manufacturer_part_number": product.get("manufacturer_part_number"),
        "brand": product.get("brand"),
        "name": product.get("name"),
        "names": product.get("names", {}),
        "inquiry_unit": product.get("inquiry_unit"),
        "quantity": quantity,
        "unit": product.get("uom") or "piece",
    }


def quoted_order_lines(items: list[dict[str, Any]], payload: object) -> list[dict[str, Any]]:
    if not isinstance(payload, dict) or set(payload) != {"items"}:
        raise ValueError("A quotation must contain prices for every requested item.")
    quote_items = payload["items"]
    if not isinstance(quote_items, list) or len(quote_items) != len(items):
        raise ValueError("A quotation must contain prices for every requested item.")
    quotes_by_id: dict[str, tuple[str, str]] = {}
    for quote_item in quote_items:
        if not isinstance(quote_item, dict) or set(quote_item) != {"product_id", "unit_price", "currency"}:
            raise ValueError("Each quotation line must contain product_id, unit_price and currency.")
        product_id = quote_item["product_id"]
        if not isinstance(product_id, str) or product_id in quotes_by_id:
            raise ValueError("Quotation products must be unique.")
        raw_price = quote_item["unit_price"]
        if isinstance(raw_price, bool) or not isinstance(raw_price, (str, int, float)):
            raise ValueError("Enter a valid positive unit price.")
        raw_price_text = str(raw_price)
        if len(raw_price_text) > 32:
            raise ValueError("Enter a valid positive unit price.")
        try:
            price = Decimal(raw_price_text)
            rounded_price = price.quantize(Decimal("0.01"))
        except InvalidOperation as error:
            raise ValueError("Enter a valid positive unit price.") from error
        if not price.is_finite() or price <= 0 or price > Decimal("1000000000"):
            raise ValueError("Unit prices must be greater than zero and at most 1000000000.")
        if price != rounded_price:
            raise ValueError("Unit prices may contain no more than two decimal places.")
        currency = quote_item["currency"]
        if not isinstance(currency, str) or currency not in QUOTE_CURRENCIES:
            raise ValueError("Choose a supported quotation currency.")
        quotes_by_id[product_id] = (format(price, ".2f"), currency)
    if set(quotes_by_id) != {item["product_id"] for item in items}:
        raise ValueError("Quotation products must match the requested products.")
    return [
        {
            **item,
            "quoted_unit_price": quotes_by_id[item["product_id"]][0],
            "quote_currency": quotes_by_id[item["product_id"]][1],
        }
        for item in items
    ]


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("ascii")).hexdigest()


class OrdersHandler(BaseHTTPRequestHandler):
    server_version = "AIE3905Orders/1.0"
    sys_version = ""

    def log_message(self, fmt: str, *args: object) -> None:
        message = fmt % args
        message = re.sub(r"(/api/(?:places|routes))\?[^\s\"]*", r"\1", message)
        sys.stderr.write(f"[{utc_now()}] {self.address_string()} {message}\n")

    def end_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' data: https://server.arcgisonline.com https://tile.openstreetmap.org; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
        super().end_headers()

    def send_json(self, status: int, payload: object, headers: dict[str, str] | None = None) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def serve_catalog_media(self, path: str) -> None:
        request = urllib.request.Request(
            f"{CATALOG_BASE_URL}{path}",
            headers={"User-Agent": "AIE3905Orders/1.0", "Accept": "image/*"},
        )
        try:
            with urllib.request.urlopen(request, timeout=8) as response:
                body = response.read(8_000_001)
                if len(body) > 8_000_000:
                    self.send_json(502, {"error": "Catalogue image exceeds the allowed size."})
                    return
                content_type = response.headers.get_content_type()
        except (urllib.error.URLError, TimeoutError) as error:
            raise RuntimeError("The catalogue image is temporarily unavailable.") from error
        if not content_type.startswith("image/"):
            self.send_json(502, {"error": "The catalogue returned an invalid image type."})
            return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "public, max-age=300")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self, limit: int = 32_768) -> object:
        raw_length = self.headers.get("Content-Length", "")
        if not raw_length.isdigit() or int(raw_length) > limit:
            raise ValueError("Request body is missing or too large.")
        raw = self.rfile.read(int(raw_length))
        try:
            payload = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as error:
            raise ValueError("Request body must be valid JSON.") from error
        if not isinstance(payload, dict):
            raise ValueError("Request body must be a JSON object.")
        return payload

    def check_origin(self) -> bool:
        origin = self.headers.get("Origin", "")
        parsed = urllib.parse.urlsplit(origin)
        if parsed.scheme not in {"http", "https"} or parsed.netloc != self.headers.get("Host", ""):
            self.send_json(403, {"error": "Cross-origin requests are not allowed."})
            return False
        return True

    def get_session(self, account_type: str | None = None) -> dict[str, Any] | None:
        cookie = SimpleCookie()
        cookie.load(self.headers.get("Cookie", ""))
        # Customer and employee tabs can remain signed in simultaneously.
        # The old cookie is still accepted for existing staff sessions.
        names = (["orders_session"] if account_type == "customer" else
                 ["orders_staff_session", "orders_session"] if account_type == "staff" else
                 ["orders_session", "orders_staff_session"])
        with connect() as connection:
            for name in names:
                morsel = cookie.get(name)
                if not morsel:
                    continue
                row = connection.execute(
                    "SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?",
                    (token_hash(morsel.value), time.time()),
                ).fetchone()
                if row and (not account_type or row["account_type"] == account_type):
                    return dict(row)
        return None

    def require_session(self, account_type: str) -> dict[str, Any] | None:
        session = self.get_session(account_type)
        if session is None:
            self.send_json(401, {"error": "Sign-in required."})
        return session

    def check_csrf(self, session: dict[str, Any]) -> bool:
        candidate = self.headers.get("X-CSRF-Token", "")
        if not candidate or not hmac.compare_digest(candidate, session["csrf_token"]):
            self.send_json(403, {"error": "Request verification failed. Refresh and try again."})
            return False
        return True

    def create_session(self, account_type: str, account_id: str, role: str | None = None) -> tuple[str, str, str]:
        token = secrets.token_urlsafe(32)
        csrf = secrets.token_urlsafe(32)
        expires_at = time.time() + SESSION_SECONDS
        with connect() as connection:
            connection.execute(
                "INSERT INTO sessions(token_hash,csrf_token,account_type,account_id,role,expires_at) VALUES(?,?,?,?,?,?)",
                (token_hash(token), csrf, account_type, account_id, role, expires_at),
            )
        secure = "; Secure" if os.environ.get("ORDERS_SECURE_COOKIE") == "1" else ""
        cookie_name = "orders_staff_session" if account_type == "staff" else "orders_session"
        cookie = f"{cookie_name}={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={SESSION_SECONDS}{secure}"
        return token, csrf, cookie

    def expire_session(self, session: dict[str, Any] | None, account_type: str) -> str:
        if session:
            with connect() as connection:
                connection.execute("DELETE FROM sessions WHERE token_hash = ?", (session["token_hash"],))
        secure = "; Secure" if os.environ.get("ORDERS_SECURE_COOKIE") == "1" else ""
        cookie_name = "orders_staff_session" if account_type == "staff" else "orders_session"
        return f"{cookie_name}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0{secure}"

    def do_GET(self) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)
        try:
            if path == "/health":
                self.send_json(200, {"status": "ok"})
            elif path == "/api/session":
                session = self.get_session()
                if not session:
                    self.send_json(200, {"authenticated": False})
                else:
                    self.send_json(200, {
                        "authenticated": True,
                        "accountType": session["account_type"],
                        "accountId": session["account_id"],
                        "role": session["role"],
                        "csrfToken": session["csrf_token"],
                    })
            elif path == "/api/profile":
                session = self.require_session("customer")
                if session:
                    self.customer_profile(session["account_id"])
            elif path == "/api/orders":
                session = self.require_session("customer")
                if session:
                    self.customer_orders(session["account_id"])
            elif path == "/api/places":
                self.map_places(query)
            elif path == "/api/routes":
                self.map_route(query)
            elif path == "/api/catalog/products":
                self.catalog_products(query)
            elif path.startswith("/api/catalog/products/"):
                product_id = path.rsplit("/", 1)[-1]
                product = catalog_product(product_id)
                self.send_json(200, {"data": product})
            elif re.fullmatch(r"/api/catalog/media/[a-f0-9]{64}/(original|thumb|small|medium|large)", path):
                self.serve_catalog_media(path.removeprefix("/api/catalog"))
            elif path == "/api/staff/session":
                session = self.get_session("staff")
                self.send_json(200, {
                    "authenticated": bool(session),
                    "username": session["account_id"] if session else None,
                    "role": session["role"] if session else None,
                    "csrfToken": session["csrf_token"] if session else None,
                })
            elif path == "/api/staff/orders":
                session = self.require_session("staff")
                if session:
                    self.staff_orders(query, session["role"])
            elif path == "/":
                self.send_response(302)
                self.send_header("Location", f"{MAIN_SITE_URL}/customer")
                self.end_headers()
            elif path == "/staff":
                self.send_response(302)
                self.send_header("Location", f"{MAIN_SITE_URL}/customer/staff")
                self.end_headers()
            elif path == "/logistics":
                self.send_response(302)
                self.send_header("Location", f"{MAIN_SITE_URL}/logistics.html")
                self.end_headers()
            elif path == "/support":
                params = {key: query[key][0] for key in ("product_id", "lang") if key in query}
                target = f"{MAIN_SITE_URL}/support?" + urllib.parse.urlencode(params)
                self.send_response(302)
                self.send_header("Location", target)
                self.end_headers()
            elif path in {"/index.html", "/products.html", "/product.html", "/logistics.html"}:
                target = f"{MAIN_SITE_URL}{path}{'?' + parsed.query if parsed.query else ''}"
                self.send_response(302)
                self.send_header("Location", target)
                self.end_headers()
            elif path.startswith("/assets/modules/orders/"):
                relative = path.removeprefix("/assets/modules/orders/")
                self.serve_file(relative)
            elif path.startswith("/api/"):
                self.send_json(404, {"error": "API endpoint not found."})
            else:
                self.send_json(404, {"error": "Page not found."})
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
        except RuntimeError as error:
            self.send_json(503, {"error": str(error)})
        except sqlite3.Error:
            traceback.print_exc(file=sys.stderr)
            self.send_json(503, {"error": "Order storage is temporarily unavailable."})

    def do_POST(self) -> None:
        path = urllib.parse.urlsplit(self.path).path
        try:
            if path in {"/api/signup", "/api/login"}:
                if not self.check_origin():
                    return
                self.customer_auth(path)
            elif path in {"/api/staff/login", "/api/staff/logout"}:
                if not self.check_origin():
                    return
                if path.endswith("/login"):
                    self.staff_login()
                else:
                    self.logout("staff")
            elif path == "/api/logout":
                if not self.check_origin():
                    return
                self.logout("customer")
            elif path == "/api/addresses":
                session = self.require_session("customer")
                if session and self.check_origin() and self.check_csrf(session):
                    self.add_address(session["account_id"])
            elif path == "/api/favorites":
                session = self.require_session("customer")
                if session and self.check_origin() and self.check_csrf(session):
                    self.save_product(session["account_id"], "favorites")
            elif path == "/api/recent":
                session = self.require_session("customer")
                if session and self.check_origin() and self.check_csrf(session):
                    self.save_product(session["account_id"], "recent_products")
            elif path == "/api/rfqs":
                session = self.require_session("customer")
                if session and self.check_origin() and self.check_csrf(session):
                    self.create_order(session["account_id"])
            elif re.fullmatch(r"/api/orders/([A-Z0-9-]+)/accept", path):
                session = self.require_session("customer")
                if session and self.check_origin() and self.check_csrf(session):
                    order_id = re.fullmatch(r"/api/orders/([A-Z0-9-]+)/accept", path).group(1)
                    self.accept_order(order_id, session["account_id"])
            else:
                self.send_json(404, {"error": "API endpoint not found."})
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
        except RuntimeError as error:
            self.send_json(503, {"error": str(error)})
        except sqlite3.IntegrityError:
            self.send_json(409, {"error": "That account or record already exists."})
        except sqlite3.Error:
            traceback.print_exc(file=sys.stderr)
            self.send_json(503, {"error": "Order storage is temporarily unavailable."})

    def do_PATCH(self) -> None:
        path = urllib.parse.urlsplit(self.path).path
        address = re.fullmatch(r"/api/addresses/([A-Za-z0-9_-]{1,80})", path)
        default = re.fullmatch(r"/api/addresses/([A-Za-z0-9_-]{1,80})/default", path)
        tracking = re.fullmatch(r"/api/staff/orders/([A-Z0-9-]+)/tracking", path)
        staff_order = re.fullmatch(r"/api/staff/orders/([A-Z0-9-]+)", path)
        try:
            if address or default:
                session = self.require_session("customer")
                if session and self.check_origin() and self.check_csrf(session):
                    if address:
                        self.update_address(address.group(1), session["account_id"])
                    else:
                        self.set_default_address(default.group(1), session["account_id"])
            elif tracking or staff_order:
                session = self.require_session("staff")
                if not session or not self.check_origin() or not self.check_csrf(session):
                    return
                if tracking:
                    self.update_tracking(tracking.group(1), session["account_id"], session["role"])
                else:
                    self.update_order(staff_order.group(1), session["account_id"], session["role"])
            else:
                self.send_json(404, {"error": "API endpoint not found."})
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
        except PermissionError as error:
            self.send_json(403, {"error": str(error)})
        except sqlite3.Error:
            traceback.print_exc(file=sys.stderr)
            self.send_json(503, {"error": "Order storage is temporarily unavailable."})

    def do_DELETE(self) -> None:
        path = urllib.parse.urlsplit(self.path).path
        match = re.fullmatch(r"/api/(favorites|addresses)/([A-Za-z0-9_-]{1,80})", path)
        if not match:
            self.send_json(404, {"error": "API endpoint not found."})
            return
        session = self.require_session("customer")
        if not session or not self.check_origin() or not self.check_csrf(session):
            return
        table, record_id = match.groups()
        with connect() as connection:
            if table == "favorites":
                connection.execute(
                    "DELETE FROM favorites WHERE customer_id = ? AND product_id = ?",
                    (session["account_id"], record_id),
                )
            else:
                previous = connection.execute(
                    "SELECT is_default FROM addresses WHERE customer_id = ? AND id = ?",
                    (session["account_id"], record_id),
                ).fetchone()
                connection.execute(
                    "DELETE FROM addresses WHERE customer_id = ? AND id = ?",
                    (session["account_id"], record_id),
                )
                if previous and previous["is_default"]:
                    connection.execute(
                        """UPDATE addresses SET is_default = 1 WHERE id = (
                               SELECT id FROM addresses WHERE customer_id = ?
                               ORDER BY created_at DESC, id DESC LIMIT 1
                           )""",
                        (session["account_id"],),
                    )
        self.send_json(200, {"removed": True})

    def customer_auth(self, path: str) -> None:
        payload = self.read_json(4096)
        phone = normalize_phone(payload.get("phone"))
        if path == "/api/signup":
            if not rate_allowed("signup", self.client_address[0], 5, 900):
                self.send_json(429, {"error": "Too many registration attempts. Please wait before trying again."})
                return
            name = clean_text(payload.get("displayName"), "Name", 120)
            password = payload.get("password")
            if not isinstance(password, str) or not 8 <= len(password) <= 256:
                raise ValueError("Password must contain 8-256 characters.")
            customer_id = secrets.token_urlsafe(18)
            salt = secrets.token_bytes(16)
            digest = password_digest(password, salt)
            try:
                with connect() as connection:
                    connection.execute(
                        "INSERT INTO customers(id,phone,display_name,password_salt,password_hash,iterations,created_at) VALUES(?,?,?,?,?,?,?)",
                        (customer_id, phone, name, salt, digest, PBKDF2_ITERATIONS, utc_now()),
                    )
            except sqlite3.IntegrityError:
                self.send_json(409, {"error": "An account with this phone number already exists."})
                return
            user = {"id": customer_id, "phone": phone, "displayName": name}
            status = 201
        else:
            if not rate_allowed("customer-login", self.client_address[0], 8, 900):
                self.send_json(429, {"error": "Too many sign-in attempts. Try again in 15 minutes."})
                return
            password = payload.get("password")
            if not isinstance(password, str) or len(password) > 256:
                raise ValueError("Enter your phone number and password.")
            with connect() as connection:
                row = connection.execute("SELECT * FROM customers WHERE phone = ?", (phone,)).fetchone()
            if not row or not hmac.compare_digest(
                password_digest(password, row["password_salt"], row["iterations"]), row["password_hash"]
            ):
                self.send_json(401, {"error": "The phone number or password is incorrect."})
                return
            user = {"id": row["id"], "phone": row["phone"], "displayName": row["display_name"]}
            status = 200
        _, csrf, cookie = self.create_session("customer", user["id"])
        self.send_json(status, {"authenticated": True, **user, "csrfToken": csrf}, {"Set-Cookie": cookie})

    def staff_login(self) -> None:
        if not rate_allowed("staff-login", self.client_address[0], 8, 900):
            self.send_json(429, {"error": "Too many sign-in attempts. Try again in 15 minutes."})
            return
        payload = self.read_json(4096)
        username = clean_text(payload.get("username"), "Username", 64)
        password = payload.get("password")
        if not isinstance(password, str) or len(password) > 256:
            raise ValueError("Enter your username and password.")
        with connect() as connection:
            row = connection.execute("SELECT * FROM staff WHERE username = ?", (username,)).fetchone()
        if not row or not hmac.compare_digest(
            password_digest(password, row["password_salt"], row["iterations"]), row["password_hash"]
        ):
            self.send_json(401, {"error": "The username or password is incorrect."})
            return
        _, csrf, cookie = self.create_session("staff", username, row["role"])
        self.send_json(200, {
            "authenticated": True,
            "username": username,
            "displayName": row["display_name"],
            "role": row["role"],
            "csrfToken": csrf,
        }, {"Set-Cookie": cookie})

    def logout(self, account_type: str) -> None:
        session = self.get_session(account_type)
        if session and not self.check_csrf(session):
            return
        self.send_json(200, {"authenticated": False}, {"Set-Cookie": self.expire_session(session, account_type)})

    def customer_profile(self, customer_id: str) -> None:
        with connect() as connection:
            user = connection.execute(
                "SELECT id,phone,display_name,created_at FROM customers WHERE id = ?", (customer_id,)
            ).fetchone()
            if not user:
                self.send_json(401, {"error": "Customer account no longer exists."})
                return
            addresses = [dict(row) for row in connection.execute(
                "SELECT id,label,city,address,postcode,latitude,longitude,is_default,created_at FROM addresses WHERE customer_id = ? ORDER BY is_default DESC,created_at DESC",
                (customer_id,),
            )]
            favorites = [row["product_id"] for row in connection.execute(
                "SELECT product_id FROM favorites WHERE customer_id = ? ORDER BY created_at DESC",
                (customer_id,),
            )]
            recent = [row["product_id"] for row in connection.execute(
                "SELECT product_id FROM recent_products WHERE customer_id = ? ORDER BY viewed_at DESC LIMIT 30",
                (customer_id,),
            )]
        self.send_json(200, {
            "profile": dict(user),
            "addresses": addresses,
            "favorites": favorites,
            "recent": recent,
        })

    def customer_orders(self, customer_id: str) -> None:
        with connect() as connection:
            rows = connection.execute(
                """SELECT id,identifier,destination_city,delivery_address_json,items_json,customer_note,
                          status,carrier_name,tracking_number,shipment_status,tracking_events_json,
                          created_at,updated_at,shipment_updated_at
                   FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50""",
                (customer_id,),
            ).fetchall()
        orders = []
        for row in rows:
            order = dict(row)
            order["deliveryAddress"] = json.loads(order.pop("delivery_address_json"))
            order["items"] = json.loads(order.pop("items_json"))
            order["trackingEvents"] = json.loads(order.pop("tracking_events_json"))
            orders.append(order)
        self.send_json(200, {"orders": orders})

    def catalog_products(self, query: dict[str, list[str]]) -> None:
        search = query.get("q", [""])[0].strip()[:100]
        page = query.get("page", ["1"])[0]
        if not page.isdigit() or not 1 <= int(page) <= 100_000:
            raise ValueError("Page must be a positive integer.")
        params = urllib.parse.urlencode({"q": search, "page": int(page), "page_size": 24})
        data = catalog_get(f"/api/catalog/products?{params}")
        self.send_json(200, {"data": data})

    def map_places(self, query: dict[str, list[str]]) -> None:
        client = self.client_address[0]
        if not rate_allowed("map-places", client, 30, 60):
            self.send_json(429, {"error": "Too many place searches. Please wait before trying again."})
            return
        try:
            places = map_api.search_places(
                (query.get("q") or [""])[0],
                (query.get("language") or ["en"])[0],
            )
        except map_api.MapProviderError as error:
            self.send_json(502, {"error": str(error)})
            return
        self.send_json(200, {"places": places})

    def map_route(self, query: dict[str, list[str]]) -> None:
        client = self.client_address[0]
        if not rate_allowed("map-routes", client, 60, 60):
            self.send_json(429, {"error": "Too many route requests. Please wait before trying again."})
            return
        try:
            route = map_api.driving_route({
                key: (query.get(key) or [""])[0]
                for key in ("fromLat", "fromLon", "toLat", "toLon")
            })
        except map_api.MapProviderError as error:
            self.send_json(502, {"error": str(error)})
            return
        self.send_json(200, route)

    def add_address(self, customer_id: str) -> None:
        payload = self.read_json(8192)
        if set(payload) - {"label", "city", "address", "postcode", "latitude", "longitude"}:
            raise ValueError("Address contains unsupported fields.")
        latitude, longitude = address_coordinates(payload)
        address = {
            "id": secrets.token_urlsafe(12),
            "label": clean_text(payload.get("label"), "Address label", 80),
            "city": clean_text(payload.get("city"), "City", 120),
            "address": clean_text(payload.get("address", ""), "Street address", 240, 0),
            "postcode": clean_text(payload.get("postcode", ""), "Postal code", 20, 0),
            "latitude": latitude,
            "longitude": longitude,
        }
        with connect() as connection:
            count = connection.execute(
                "SELECT COUNT(*) AS count FROM addresses WHERE customer_id = ?", (customer_id,)
            ).fetchone()["count"]
            if count >= 10:
                self.send_json(409, {"error": "A maximum of 10 saved addresses is allowed."})
                return
            address["is_default"] = int(count == 0)
            connection.execute(
                "INSERT INTO addresses(id,customer_id,label,city,address,postcode,latitude,longitude,is_default,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
                (address["id"], customer_id, address["label"], address["city"], address["address"],
                 address["postcode"], address["latitude"], address["longitude"], address["is_default"], utc_now()),
            )
        self.send_json(201, {"address": address})

    def update_address(self, address_id: str, customer_id: str) -> None:
        payload = self.read_json(8192)
        required_fields = {"label", "city", "address", "postcode"}
        if not required_fields <= set(payload) or set(payload) - required_fields - {"latitude", "longitude"}:
            raise ValueError("Provide a complete set of address details.")
        address = {
            "label": clean_text(payload["label"], "Address label", 80),
            "city": clean_text(payload["city"], "City", 120),
            "address": clean_text(payload["address"], "Street address", 240, 0),
            "postcode": clean_text(payload["postcode"], "Postal code", 20, 0),
        }
        with connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            previous = connection.execute(
                "SELECT * FROM addresses WHERE customer_id=? AND id=?", (customer_id, address_id)
            ).fetchone()
            if previous is None:
                self.send_json(404, {"error": "Saved address not found."})
                return
            if "latitude" in payload or "longitude" in payload:
                latitude, longitude = address_coordinates(payload)
            elif any(address[key] != previous[key] for key in ("city", "address", "postcode")):
                # A point selected for the old address is not evidence for the edited address.
                latitude, longitude = None, None
            else:
                latitude, longitude = previous["latitude"], previous["longitude"]
            address.update({"latitude": latitude, "longitude": longitude})
            connection.execute(
                "UPDATE addresses SET label=?,city=?,address=?,postcode=?,latitude=?,longitude=? WHERE customer_id=? AND id=?",
                (address["label"], address["city"], address["address"], address["postcode"],
                 latitude, longitude, customer_id, address_id),
            )
        self.send_json(200, {"address": {"id": address_id, **address}})

    def set_default_address(self, address_id: str, customer_id: str) -> None:
        with connect() as connection:
            exists = connection.execute(
                "SELECT id FROM addresses WHERE customer_id=? AND id=?", (customer_id, address_id)
            ).fetchone()
            if not exists:
                self.send_json(404, {"error": "Saved address not found."})
                return
            connection.execute("UPDATE addresses SET is_default=0 WHERE customer_id=?", (customer_id,))
            connection.execute("UPDATE addresses SET is_default=1 WHERE customer_id=? AND id=?", (customer_id, address_id))
        self.send_json(200, {"defaultAddressId": address_id})

    def save_product(self, customer_id: str, table: str) -> None:
        payload = self.read_json(4096)
        product = catalog_product(payload.get("productId"))
        product_id = product["product_id"]
        now = utc_now()
        with connect() as connection:
            if table == "favorites":
                connection.execute(
                    "INSERT OR IGNORE INTO favorites(customer_id,product_id,created_at) VALUES(?,?,?)",
                    (customer_id, product_id, now),
                )
            else:
                connection.execute(
                    """INSERT INTO recent_products(customer_id,product_id,viewed_at) VALUES(?,?,?)
                       ON CONFLICT(customer_id,product_id) DO UPDATE SET viewed_at=excluded.viewed_at""",
                    (customer_id, product_id, now),
                )
                connection.execute(
                    """DELETE FROM recent_products WHERE customer_id=? AND product_id NOT IN (
                           SELECT product_id FROM recent_products WHERE customer_id=?
                           ORDER BY viewed_at DESC LIMIT 30
                       )""",
                    (customer_id, customer_id),
                )
        self.send_json(200, {"saved": True})

    def create_order(self, customer_id: str) -> None:
        payload = self.read_json(16_384)
        if set(payload) - {"items", "addressId", "identifier", "note", "requestId"}:
            raise ValueError("Inquiry contains unsupported fields.")
        request_id = payload.get("requestId")
        if request_id is not None:
            request_id = clean_text(request_id, "Request ID", 120, 8)
        payload_hash = hashlib.sha256(json.dumps(
            {key: value for key, value in payload.items() if key != "requestId"},
            sort_keys=True, ensure_ascii=False, separators=(",", ":")
        ).encode()).hexdigest()
        if request_id:
            with connect() as connection:
                existing = connection.execute(
                    "SELECT * FROM inquiry_requests WHERE customer_id=? AND request_id=?",
                    (customer_id, request_id),
                ).fetchone()
            if existing:
                if existing["payload_hash"] != payload_hash:
                    self.send_json(409, {"error": "Request ID already used for different inquiry details."})
                else:
                    self.send_json(200, {"id": existing["order_id"], "replayed": True})
                return
        if not rate_allowed("inquiry", customer_id, 12, 3600):
            self.send_json(429, {"error": "Too many inquiries. Please wait before submitting again."})
            return
        lines_input = payload.get("items")
        if not isinstance(lines_input, list) or not 1 <= len(lines_input) <= 50:
            raise ValueError("Choose between 1 and 50 catalogue items.")
        items = []
        seen: set[str] = set()
        for raw in lines_input:
            if not isinstance(raw, dict) or set(raw) != {"product_id", "quantity"}:
                raise ValueError("Each item must contain only product_id and quantity.")
            product_id = raw["product_id"]
            if not isinstance(product_id, str) or product_id in seen:
                raise ValueError("Catalogue products must be unique in the request.")
            product = catalog_product(product_id)
            items.append(order_line(product, raw["quantity"]))
            seen.add(product_id)
        address_id = payload.get("addressId")
        if not isinstance(address_id, str):
            raise ValueError("Choose a saved delivery address.")
        with connect() as connection:
            address_row = connection.execute(
                "SELECT label,city,address,postcode,latitude,longitude FROM addresses WHERE customer_id=? AND id=?",
                (customer_id, address_id),
            ).fetchone()
            if not address_row:
                self.send_json(404, {"error": "Saved delivery address not found."})
                return
        address = dict(address_row)
        identifier = clean_text(payload.get("identifier", ""), "OE/VIN", 120, 0)
        note = clean_text(payload.get("note", ""), "Note", 1000, 0)
        now = utc_now()
        order_id = f"YS-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{secrets.token_hex(3).upper()}"
        with connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            if request_id:
                existing = connection.execute(
                    "SELECT * FROM inquiry_requests WHERE customer_id=? AND request_id=?",
                    (customer_id, request_id),
                ).fetchone()
                if existing:
                    if existing["payload_hash"] != payload_hash:
                        self.send_json(409, {"error": "Request ID already used for different inquiry details."})
                    else:
                        self.send_json(200, {"id": existing["order_id"], "replayed": True})
                    return
            connection.execute(
                """INSERT INTO orders(
                    id,customer_id,identifier,destination_city,delivery_address_json,items_json,customer_note,
                    status,checks_json,created_at,updated_at
                ) VALUES(?,?,?,?,?,?,?,'new','{}',?,?)""",
                (order_id, customer_id, identifier, address["city"], json.dumps(address, ensure_ascii=False),
                 json.dumps(items, ensure_ascii=False), note, now, now),
            )
            if request_id:
                connection.execute(
                    "INSERT INTO inquiry_requests(customer_id,request_id,payload_hash,order_id) VALUES(?,?,?,?)",
                    (customer_id, request_id, payload_hash, order_id),
                )
        self.send_json(201, {
            "id": order_id,
            "status": "new",
            "createdAt": now,
            "notice": "Inquiry received for staff review. This is not a confirmed order, payment, stock reservation, or shipment.",
        })

    def accept_order(self, order_id: str, customer_id: str) -> None:
        with connect() as connection:
            row = connection.execute(
                "SELECT customer_id,status,items_json FROM orders WHERE id=?",
                (order_id,),
            ).fetchone()
            if not row or row["customer_id"] != customer_id:
                self.send_json(404, {"error": "Quotation not found."})
                return
            if row["status"] not in {"quoted", "confirmed"}:
                self.send_json(409, {"error": "This quotation is not ready to accept."})
                return
            items = json.loads(row["items_json"])
            if not items or any(
                not item.get("quoted_unit_price") or item.get("quote_currency") not in QUOTE_CURRENCIES
                for item in items
            ):
                self.send_json(409, {"error": "The quotation is incomplete."})
                return
            if row["status"] == "confirmed":
                self.send_json(200, {
                    "id": order_id,
                    "status": "confirmed",
                    "unchanged": True,
                    "notice": "This quotation was already accepted.",
                })
                return
            updated_at = utc_now()
            connection.execute(
                "UPDATE orders SET status='confirmed',updated_at=? WHERE id=?",
                (updated_at, order_id),
            )
            connection.execute(
                "INSERT INTO order_audit(order_id,username,role,changes_json,created_at) VALUES(?,?,?,?,?)",
                (
                    order_id,
                    customer_id,
                    "customer",
                    json.dumps({"status": {"from": "quoted", "to": "confirmed"}}, ensure_ascii=False),
                    updated_at,
                ),
            )
        self.send_json(200, {
            "id": order_id,
            "status": "confirmed",
            "updatedAt": updated_at,
            "notice": "Quotation accepted and order submitted. Payment and stock reservation are not included.",
        })

    def staff_orders(self, query: dict[str, list[str]], role: str) -> None:
        status_filter = query.get("status", ["all"])[0]
        search = query.get("q", [""])[0].strip()[:100]
        if status_filter not in {"all", *ORDER_STATUSES}:
            raise ValueError("Unknown status filter.")
        clauses: list[str] = []
        params: list[object] = []
        if status_filter != "all":
            clauses.append("orders.status=?")
            params.append(status_filter)
        if search:
            clauses.append("(orders.id LIKE ? OR orders.destination_city LIKE ? OR orders.items_json LIKE ?)")
            params.extend([f"%{search}%"] * 3)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with connect() as connection:
            rows = connection.execute(
                f"SELECT orders.*,customers.display_name,customers.phone FROM orders JOIN customers ON customers.id=orders.customer_id {where} ORDER BY orders.created_at DESC LIMIT 200",
                params,
            ).fetchall()
            counts = {row["status"]: row["count"] for row in connection.execute(
                "SELECT status,COUNT(*) AS count FROM orders GROUP BY status"
            )}
            history_by_order: dict[str, list[dict[str, Any]]] = {}
            if role == "manager" and rows:
                order_ids = [row["id"] for row in rows]
                placeholders = ",".join("?" for _ in order_ids)
                audit_rows = connection.execute(
                    f"""SELECT order_id,username,role,changes_json,created_at FROM order_audit
                        WHERE order_id IN ({placeholders}) ORDER BY created_at DESC,id DESC""",
                    order_ids,
                ).fetchall()
                for audit in audit_rows:
                    history_by_order.setdefault(audit["order_id"], []).append({
                        "username": audit["username"],
                        "role": audit["role"],
                        "changes": json.loads(audit["changes_json"]),
                        "created_at": audit["created_at"],
                    })
        orders = []
        for row in rows:
            order = dict(row)
            order.pop("customer_id", None)
            order["deliveryAddress"] = json.loads(order.pop("delivery_address_json"))
            order["items"] = json.loads(order.pop("items_json"))
            order["checks"] = json.loads(order.pop("checks_json"))
            order["trackingEvents"] = json.loads(order.pop("tracking_events_json"))
            if role == "procurement":
                if order["status"] not in {"new", "review"} or all(order["checks"].get(key, False) for key in PROCUREMENT_CHECKS):
                    continue
                for key in ("display_name", "phone", "deliveryAddress", "customer_note", "carrier_name", "tracking_number", "shipment_status", "trackingEvents", "shipment_updated_at"):
                    order.pop(key, None)
            elif role == "logistics":
                if order["status"] in {"declined", "closed"} or order["shipment_status"] == "delivered":
                    continue
                for key in ("display_name", "phone", "identifier", "customer_note", "staff_note"):
                    order.pop(key, None)
                order["checks"] = {"shipping": bool(order["checks"].get("shipping", False))}
            elif role == "inquiry":
                order.pop("checks", None)
                order.pop("trackingEvents", None)
            elif role == "manager":
                order["history"] = history_by_order.get(order["id"], [])
            orders.append(order)
        self.send_json(200, {"orders": orders, "stats": counts})

    def update_order(self, order_id: str, username: str, role: str) -> None:
        if role not in STAFF_ROLES:
            raise PermissionError("This staff role cannot update inquiries.")
        payload = self.read_json()
        if set(payload) - {"status", "checks", "staffNote", "quote"}:
            raise ValueError("Order update contains unsupported fields.")
        if role == "manager":
            if "checks" in payload or "quote" in payload or "status" not in payload:
                raise PermissionError("Managers may change inquiry status but not department checks or quotations.")
            if payload.get("status") == "quoted":
                raise PermissionError("Only inquiry staff may send a quotation to the customer.")
        elif role == "inquiry":
            if "checks" in payload or payload.get("status", "quoted") != "quoted":
                raise PermissionError("Inquiry staff may only prepare and send customer quotations.")
        elif "status" in payload or "quote" in payload:
            raise PermissionError("Only inquiry staff may provide quotations.")
        checks_payload = payload.get("checks", {})
        if not isinstance(checks_payload, dict) or set(checks_payload) - CHECK_KEYS or any(type(value) is not bool for value in checks_payload.values()):
            raise ValueError("Review checklist is invalid.")
        allowed_checks = {
            "inquiry": set(),
            "procurement": PROCUREMENT_CHECKS,
            "logistics": {"shipping"},
            "manager": set(),
        }[role]
        if set(checks_payload) - allowed_checks or (role == "inquiry" and "checks" in payload):
            raise PermissionError("This staff role cannot change the selected verification checks.")
        if role == "procurement" and not set(checks_payload).issubset(PROCUREMENT_CHECKS):
            raise PermissionError("Procurement may only update its verification checks.")
        if role == "logistics" and set(checks_payload) - {"shipping"}:
            raise PermissionError("Logistics may only update the shipping check.")
        if "status" in payload and payload["status"] not in ORDER_STATUSES:
            raise ValueError("Unknown inquiry status.")
        with connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            row = connection.execute(
                "SELECT status,checks_json,staff_note,items_json FROM orders WHERE id=?",
                (order_id,),
            ).fetchone()
            if not row:
                self.send_json(404, {"error": "Inquiry not found."})
                return
            current_checks = json.loads(row["checks_json"])
            current_items = json.loads(row["items_json"])
            checks = {**current_checks, **checks_payload}
            status = payload.get("status", row["status"])
            if role == "inquiry" and status == "quoted" and row["status"] != "review":
                raise ValueError("Move the inquiry to review before sending a quotation.")
            if status != row["status"] and status not in STATUS_FLOW[row["status"]]:
                raise ValueError(f"Cannot change status from {row['status']} to {status}.")
            if status in {"quoted", "confirmed"} and not all(checks.get(key, False) for key in CHECK_KEYS):
                raise ValueError("Complete all five verification checks before quoting or confirming.")
            updated_items = quoted_order_lines(current_items, payload["quote"]) if "quote" in payload else current_items
            if status in {"quoted", "confirmed"} and any(
                not item.get("quoted_unit_price") or item.get("quote_currency") not in QUOTE_CURRENCIES
                for item in updated_items
            ):
                raise ValueError("Enter a price and currency for every item before quoting.")
            if row["status"] == "quoted" and "quote" in payload:
                raise ValueError("A quotation already sent to the customer cannot be edited.")
            staff_note = clean_text(payload.get("staffNote", row["staff_note"]), "Staff note", 1000, 0)
            changes: dict[str, object] = {}
            if status != row["status"]:
                changes["status"] = {"from": row["status"], "to": status}
            if updated_items != current_items:
                changes["quote"] = [
                    {
                        "product_id": item["product_id"],
                        "quoted_unit_price": item["quoted_unit_price"],
                        "quote_currency": item["quote_currency"],
                    }
                    for item in updated_items
                ]
            changed_checks = {
                key: {"from": current_checks.get(key, False), "to": value}
                for key, value in checks_payload.items()
                if current_checks.get(key, False) != value
            }
            if changed_checks:
                changes["checks"] = changed_checks
            if staff_note != row["staff_note"]:
                changes["staffNote"] = staff_note
            if not changes:
                self.send_json(200, {"id": order_id, "status": status, "unchanged": True})
                return
            updated_at = utc_now()
            connection.execute(
                "UPDATE orders SET status=?,checks_json=?,staff_note=?,items_json=?,updated_at=? WHERE id=?",
                (status, json.dumps(checks), staff_note, json.dumps(updated_items, ensure_ascii=False), updated_at, order_id),
            )
            connection.execute(
                "INSERT INTO order_audit(order_id,username,role,changes_json,created_at) VALUES(?,?,?,?,?)",
                (order_id, username, role, json.dumps(changes, ensure_ascii=False), updated_at),
            )
        self.send_json(200, {"id": order_id, "status": status, "updatedAt": updated_at})

    def update_tracking(self, order_id: str, username: str, role: str) -> None:
        if role != "logistics":
            raise PermissionError("Only logistics staff may update tracking details.")
        payload = self.read_json(8192)
        if set(payload) - {"carrier", "trackingNumber", "status", "note"}:
            raise ValueError("Shipment update contains unsupported fields.")
        carrier = clean_text(payload.get("carrier"), "Carrier", 80)
        tracking_number = clean_text(payload.get("trackingNumber"), "Tracking number", 120)
        status = payload.get("status")
        if status not in TRACKING_STATUSES:
            raise ValueError("Choose a supported shipment status.")
        note = clean_text(payload.get("note", ""), "Tracking note", 240, 0)
        now = utc_now()
        event = {"status": status, "note": note, "updatedAt": now, "updatedBy": username}
        with connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            row = connection.execute(
                "SELECT status,tracking_events_json FROM orders WHERE id=?", (order_id,)
            ).fetchone()
            if not row:
                self.send_json(404, {"error": "Inquiry not found."})
                return
            if row["status"] != "confirmed":
                self.send_json(409, {"error": "Confirm the inquiry before recording a shipment."})
                return
            events = json.loads(row["tracking_events_json"])
            events.append(event)
            events = events[-50:]
            connection.execute(
                """UPDATE orders SET carrier_name=?,tracking_number=?,shipment_status=?,
                   tracking_events_json=?,shipment_updated_at=?,updated_at=? WHERE id=?""",
                (carrier, tracking_number, status, json.dumps(events, ensure_ascii=False), now, now, order_id),
            )
            connection.execute(
                "INSERT INTO order_audit(order_id,username,role,changes_json,created_at) VALUES(?,?,?,?,?)",
                (order_id, username, role, json.dumps({"tracking": event}, ensure_ascii=False), now),
            )
        self.send_json(200, {"id": order_id, "shipmentStatus": status, "updatedAt": now})

    def serve_file(self, relative: str) -> None:
        root = WEB_ROOT.resolve()
        target = (root / relative).resolve()
        if root not in target.parents and target != root:
            self.send_json(404, {"error": "Page not found."})
            return
        if not target.is_file() or target.suffix not in {".html", ".js", ".css", ".svg", ".png", ".webp", ".txt"}:
            self.send_json(404, {"error": "Page not found."})
            return
        content_types = {
            ".html": "text/html; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".svg": "image/svg+xml",
            ".png": "image/png",
            ".webp": "image/webp",
            ".txt": "text/plain; charset=utf-8",
        }
        body = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_types[target.suffix])
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def create_staff(username: str, role: str, display_name: str, password: str) -> None:
    if role not in STAFF_ROLES:
        raise ValueError(f"Role must be one of: {', '.join(sorted(STAFF_ROLES))}")
    if not re.fullmatch(r"[A-Za-z0-9_.-]{2,64}", username):
        raise ValueError("Username must be 2-64 letters, numbers, dots, underscores or hyphens.")
    if len(password) < 12 or len(password) > 256:
        raise ValueError("Staff passwords must contain 12-256 characters.")
    salt = secrets.token_bytes(16)
    with connect() as connection:
        connection.execute(
            "INSERT INTO staff(username,display_name,role,password_salt,password_hash,iterations) VALUES(?,?,?,?,?,?)",
            (username, clean_text(display_name, "Display name", 120), role, salt,
             password_digest(password, salt), PBKDF2_ITERATIONS),
        )


def setup_missing_staff() -> None:
    import getpass

    initialize_database()
    with connect() as connection:
        rows = connection.execute("SELECT username, role FROM staff").fetchall()
    existing_roles = {row["role"] for row in rows}
    existing_usernames = {row["username"] for row in rows}
    existing_accounts: dict[str, list[str]] = {}
    for row in rows:
        existing_accounts.setdefault(row["role"], []).append(row["username"])

    for role, default_username, default_name in INITIAL_STAFF:
        if role in existing_roles:
            usernames = ", ".join(existing_accounts[role])
            print(f"Existing {role} account(s) kept unchanged: {usernames}.")
            continue

        print(f"\nSet up the {role} staff account.")
        while True:
            username = input(f"Username, 2-3 characters [{default_username}]: ").strip()
            username = username or default_username
            if not re.fullmatch(r"[A-Za-z0-9_.-]{2,3}", username):
                print("Use 2-3 letters, numbers, dots, underscores or hyphens.")
                continue
            if username in existing_usernames:
                print("That username is already in use; choose another.")
                continue

            display_name = input(f"Display name [{default_name}]: ").strip() or default_name
            password = getpass.getpass("Password (12+ characters): ")
            confirmation = getpass.getpass("Confirm password: ")
            if password != confirmation:
                print("Passwords do not match; try again.")
                continue
            if not 12 <= len(password) <= 256:
                print("Staff passwords must contain 12-256 characters.")
                continue

            create_staff(username, role, display_name, password)
            existing_roles.add(role)
            existing_usernames.add(username)
            print(f"Created {role} account {username}.")
            break


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the independent AIE3905 order inquiry service.")
    subparsers = parser.add_subparsers(dest="command")
    serve = subparsers.add_parser("serve")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8092)
    subparsers.add_parser("setup-staff")
    staff = subparsers.add_parser("create-staff")
    staff.add_argument("--username", required=True)
    staff.add_argument("--role", required=True, choices=sorted(STAFF_ROLES))
    staff.add_argument("--name", required=True)
    args = parser.parse_args()
    initialize_database()
    if args.command == "create-staff":
        import getpass

        password = getpass.getpass("Staff password (12+ characters): ")
        create_staff(args.username, args.role, args.name, password)
        print(f"Created {args.role} staff account {args.username}.")
        return
    if args.command == "setup-staff":
        setup_missing_staff()
        return
    if args.command != "serve":
        parser.print_help()
        return
    server = ThreadingHTTPServer((args.host, args.port), OrdersHandler)
    print(f"Orders service listening on http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping orders service.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

import http.server
import json
import sys
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import server as catalog_server


class PortalProxyTests(unittest.TestCase):
    def setUp(self):
        self.received = []
        received = self.received

        class UpstreamHandler(http.server.BaseHTTPRequestHandler):
            def log_message(self, fmt, *args):
                pass

            def do_GET(self):
                received.append((self.command, self.path, dict(self.headers), b''))
                self.respond(200, {'authenticated': False})

            def do_POST(self):
                body = self.rfile.read(int(self.headers.get('Content-Length', '0')))
                received.append((self.command, self.path, dict(self.headers), body))
                self.respond(201, {'authenticated': True}, 'orders_session=token; Path=/; HttpOnly')

            def respond(self, status, value, cookie=None):
                body = json.dumps(value).encode()
                self.send_response(status)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.send_header('Content-Length', str(len(body)))
                if cookie:
                    self.send_header('Set-Cookie', cookie)
                self.end_headers()
                self.wfile.write(body)

        self.upstream = http.server.ThreadingHTTPServer(('127.0.0.1', 0), UpstreamHandler)
        self.upstream_thread = threading.Thread(target=self.upstream.serve_forever, daemon=True)
        self.upstream_thread.start()
        self.frontend = catalog_server.CatalogHTTPServer(('127.0.0.1', 0), catalog_server.Handler)
        self.frontend.orders_url = f'http://127.0.0.1:{self.upstream.server_address[1]}'
        self.frontend.support_url = self.frontend.orders_url
        self.frontend_thread = threading.Thread(target=self.frontend.serve_forever, daemon=True)
        self.frontend_thread.start()
        self.base_url = f'http://127.0.0.1:{self.frontend.server_address[1]}'

    def tearDown(self):
        for server, thread in ((self.frontend, self.frontend_thread), (self.upstream, self.upstream_thread)):
            server.shutdown()
            server.server_close()
            thread.join(timeout=3)

    def request(self, method, path, body=None, headers=None):
        request = urllib.request.Request(
            self.base_url + path,
            data=body,
            headers=headers or {},
            method=method,
        )
        try:
            response = urllib.request.urlopen(request, timeout=3)
        except urllib.error.HTTPError as error:
            response = error
        try:
            return response.status, response.headers, response.read()
        finally:
            response.close()

    def test_customer_page_is_served_on_catalog_origin(self):
        status, _, body = self.request('GET', '/customer')
        self.assertEqual(status, 200)
        self.assertIn(b'data-page="customer"', body)

    def test_customer_logistics_redirects_to_the_unified_company_page(self):
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, request, response, code, message, headers, new_url):
                return None

        opener = urllib.request.build_opener(NoRedirect)
        with self.assertRaises(urllib.error.HTTPError) as redirect:
            opener.open(self.base_url + '/customer/logistics?lang=ru')
        self.assertEqual(redirect.exception.code, 302)
        self.assertEqual(redirect.exception.headers['Location'], '/logistics.html?lang=ru')

    def test_session_proxy_forwards_cookie_and_login_preserves_security_headers(self):
        status, _, _ = self.request('GET', '/api/session', headers={'Cookie': 'orders_session=existing'})
        self.assertEqual(status, 200)
        self.assertEqual(self.received[-1][2]['Cookie'], 'orders_session=existing')

        body = b'{"phone":"+79000000001","password":"test-password"}'
        status, response_headers, _ = self.request('POST', '/api/login', body, {
            'Content-Type': 'application/json',
            'Origin': self.base_url,
            'Cookie': 'orders_session=existing',
            'X-CSRF-Token': 'csrf-value',
        })
        self.assertEqual(status, 201)
        self.assertEqual(response_headers.get('Set-Cookie'), 'orders_session=token; Path=/; HttpOnly')
        method, path, headers, forwarded_body = self.received[-1]
        self.assertEqual((method, path), ('POST', '/api/login'))
        self.assertEqual(headers['Origin'], self.frontend.orders_url)
        self.assertEqual(headers['Cookie'], 'orders_session=existing')
        self.assertEqual({name.lower(): value for name, value in headers.items()}['x-csrf-token'], 'csrf-value')
        self.assertEqual(forwarded_body, body)

    def test_quotation_acceptance_is_proxied_and_map_tile_hosts_are_allowed(self):
        body = b'{}'
        status, _, _ = self.request('POST', '/api/orders/YS-20261203-ABC123/accept', body, {
            'Content-Type': 'application/json',
            'Origin': self.base_url,
            'X-CSRF-Token': 'csrf-value',
        })
        self.assertEqual(status, 201)
        self.assertEqual(self.received[-1][1], '/api/orders/YS-20261203-ABC123/accept')

    def test_vehicle_options_query_omits_detailed_vehicle_rows(self):
        class CatalogStub:
            def vehicles(self, query, include_vehicles=True):
                return {
                    'makes': ['BMW'],
                    'models': ['3 Series'],
                    'years': [2020],
                    'engines': ['B48'],
                    'vehicles': [{'vehicle_id': 'vehicle-1'}] if include_vehicles else [],
                }, {'source_system': 'test'}

        self.frontend.catalog = CatalogStub()
        self.frontend.pim = None
        status, _, body = self.request('GET', '/api/catalog/vehicles?options_only=1')

        self.assertEqual(status, 200)
        payload = json.loads(body)
        self.assertEqual(payload['data']['makes'], ['BMW'])
        self.assertEqual(payload['data']['vehicles'], [])

        status, headers, _ = self.request('GET', '/logistics.html')
        self.assertEqual(status, 200)
        policy = headers['Content-Security-Policy']
        self.assertIn('https://server.arcgisonline.com', policy)
        self.assertIn('https://tile.openstreetmap.org', policy)

    def test_cross_origin_write_is_rejected_before_proxy(self):
        status, _, _ = self.request('POST', '/api/login', b'{}', {
            'Content-Type': 'application/json',
            'Origin': 'https://attacker.invalid',
        })
        self.assertEqual(status, 403)
        self.assertEqual(self.received, [])

    def test_support_page_and_authenticated_customer_api_share_the_site_origin(self):
        status, _, _ = self.request('GET', '/support?product_id=abc&lang=ru')
        self.assertEqual(status, 200)
        self.assertEqual(self.received[-1][1], '/customer?product_id=abc&lang=ru')

        body = b'{"content":"Need help"}'
        status, _, _ = self.request('POST', '/api/support/customer/' + 'a' * 32 + '/message', body, {
            'Content-Type': 'application/json',
            'Origin': self.base_url,
            'Authorization': 'Bearer customer-token',
            'X-CSRF-Token': 'csrf-value',
        })
        self.assertEqual(status, 201)
        self.assertEqual(self.received[-1][2]['Authorization'], 'Bearer customer-token')


if __name__ == '__main__':
    unittest.main()

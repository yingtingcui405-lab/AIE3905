"""Single local website origin for Catalog, accounts and customer support.

Only fixed loopback services are reachable; the public origin is checked before
forwarding a write. Backend authentication and CSRF checks remain in force.
"""
import argparse
import http.client
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import urllib.parse

ROOT = Path(__file__).resolve().parents[1]
HOP_HEADERS = {'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
               'te', 'trailer', 'transfer-encoding', 'upgrade'}
SUPPORT_ASSETS = {'app.js', 'auth.js', 'support.js', 'support-i18n.js', 'styles.css',
                  'support.css', 'favicon.svg', 'shared.js', 'knowledge.js',
                  'customer-language.js', 'parts.js', 'parts.css'}
PAGE_ROUTES = {
    '/account': ('orders', '/'), '/account/': ('orders', '/'),
    '/account/logistics': ('orders', '/logistics'), '/staff/orders': ('orders', '/staff'),
    '/support': ('support', '/customer'), '/support/': ('support', '/customer'),
    '/staff/support': ('support', '/agent'), '/staff/support/login': ('support', '/login'),
    '/staff/support/accounts': ('support', '/accounts'), '/staff/support/admin': ('support', '/'),
    '/staff/support/knowledge': ('support', '/knowledge'),
    '/staff/support/parts': ('support', '/parts'),
}
LEGACY_SUPPORT_ROUTES = {
    '/agent': '/staff/support',
    '/knowledge': '/staff/support/knowledge',
    '/parts': '/staff/support/parts',
    '/login': '/staff/support/login',
    '/accounts': '/staff/support/accounts',
}


def route(path):
    if path in PAGE_ROUTES:
        return PAGE_ROUTES[path]
    for public, private in (('/api/support-auth/', '/api/auth/'),
                            ('/api/support-admin/', '/api/')):
        if path.startswith(public):
            return 'support', private + path[len(public):]
    if path.startswith('/api/support/'):
        return 'support', path
    if path.startswith('/api/orders/'):
        return 'orders', '/api/' + path[len('/api/orders/'):]
    prefix = '/assets/modules/support/'
    if path.startswith(prefix):
        name = path[len(prefix):]
        if name not in SUPPORT_ASSETS:
            return None
        return 'support', '/' + name
    return 'catalog', path


class Gateway(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128


class Handler(BaseHTTPRequestHandler):
    server_version = 'GDSTAR/2.0'
    sys_version = ''

    def log_message(self, fmt, *args):
        # Query strings can contain customer information; do not log them.
        pass

    def error_json(self, status, code):
        body = json.dumps({'error': code, 'code': code}).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def handle_request(self):
        port = self.server.server_port
        hosts = {f'localhost:{port}', f'127.0.0.1:{port}'}
        host = self.headers.get('Host', '')
        if host not in hosts:
            self.error_json(403, 'HOST_REJECTED'); return
        if self.command not in {'GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'}:
            self.error_json(405, 'METHOD_NOT_ALLOWED'); return
        write = self.command not in {'GET', 'HEAD'}
        if write and (self.headers.get('Origin') not in {'http://' + h for h in hosts}
                      or self.headers.get('Sec-Fetch-Site') == 'cross-site'):
            self.error_json(403, 'ORIGIN_REJECTED'); return
        parsed = urllib.parse.urlsplit(self.path)
        path = urllib.parse.unquote(parsed.path)
        if (len(self.path) > 8192 or parsed.scheme or parsed.netloc or '\\' in path
                or '\x00' in path or '..' in Path(path).parts):
            self.error_json(400, 'INVALID_PATH'); return
        legacy_route = LEGACY_SUPPORT_ROUTES.get(path.rstrip('/'))
        if legacy_route and not write:
            location = urllib.parse.urlunsplit(('', '', legacy_route, parsed.query, ''))
            self.send_response(302)
            self.send_header('Location', location)
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', '0')
            self.end_headers()
            return
        if path == '/api/site/health' and not write:
            self.site_health(); return
        if path in {'/staff', '/staff/'} and not write:
            target = ROOT / 'staff.html'
            if not target.is_file():
                self.error_json(404, 'NOT_FOUND'); return
            body = target.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; frame-ancestors 'none'")
            self.end_headers()
            if self.command != 'HEAD': self.wfile.write(body)
            return
        target = route(path)
        if target is None:
            self.error_json(404, 'NOT_FOUND'); return
        name, upstream_path = target
        if self.headers.get('Transfer-Encoding') or len(self.headers.get_all('Content-Length', [])) > 1:
            self.error_json(400, 'INVALID_LENGTH'); return
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            self.error_json(400, 'INVALID_LENGTH'); return
        if not 0 <= length <= 32 * 1024 * 1024:
            self.error_json(413, 'BODY_TOO_LARGE'); return
        if self.command in {'GET', 'HEAD'} and length:
            self.error_json(400, 'INVALID_LENGTH'); return
        self.connection.settimeout(35)
        body = self.rfile.read(length) if length else None
        if body is not None and len(body) != length:
            self.error_json(400, 'INCOMPLETE_BODY'); return
        backend_port = self.server.ports[name]
        backend_host = f'127.0.0.1:{backend_port}'
        excluded = HOP_HEADERS | {'host', 'content-length', 'forwarded'}
        excluded |= {s.strip().lower() for s in self.headers.get('Connection', '').split(',')}
        headers = {k: v for k, v in self.headers.items()
                   if k.lower() not in excluded and not k.lower().startswith('x-forwarded-')}
        headers['Host'] = backend_host
        if self.headers.get('Origin'):
            if self.headers['Origin'] not in {'http://' + h for h in hosts}:
                self.error_json(403, 'ORIGIN_REJECTED'); return
            headers['Origin'] = 'http://' + backend_host
        if parsed.query:
            upstream_path += '?' + parsed.query
        connection = http.client.HTTPConnection('127.0.0.1', backend_port, timeout=135)
        started = False
        try:
            connection.request(self.command, upstream_path, body=body, headers=headers)
            response = connection.getresponse()
            self.send_response(response.status)
            excluded_response = HOP_HEADERS | {'server', 'date'}
            excluded_response |= {s.strip().lower() for s in (response.getheader('Connection') or '').split(',')}
            for key, value in response.getheaders():
                if key.lower() in excluded_response: continue
                if key.lower() == 'location':
                    value = self.public_location(value, name, host)
                self.send_header(key, value)
            self.end_headers()
            started = True
            if self.command != 'HEAD':
                while chunk := response.read(65536):
                    self.wfile.write(chunk)
        except (OSError, http.client.HTTPException):
            if not started: self.error_json(502, 'SERVICE_UNAVAILABLE')
        finally:
            connection.close()

    def public_location(self, location, name, host):
        parsed = urllib.parse.urlsplit(location)
        if parsed.netloc:
            if parsed.hostname not in {'localhost', '127.0.0.1'}:
                return location
            if parsed.port == self.server.ports.get('catalog'):
                return urllib.parse.urlunsplit(('', '', parsed.path, parsed.query, parsed.fragment))
            if parsed.port != self.server.ports.get(name): return location
        reverse = {private: public for public, (service, private) in PAGE_ROUTES.items() if service == name}
        path = reverse.get(parsed.path, parsed.path)
        return urllib.parse.urlunsplit(('', '', path, parsed.query, parsed.fragment))

    def site_health(self):
        result = {}
        for name, endpoint in [('catalog', '/health'), ('orders', '/health'), ('support', '/healthz')]:
            c = http.client.HTTPConnection('127.0.0.1', self.server.ports[name], timeout=3)
            try:
                c.request('GET', endpoint)
                r = c.getresponse()
                result[name] = r.status == 200 and json.loads(r.read()).get('status') == 'ok'
            except (OSError, ValueError, http.client.HTTPException): result[name] = False
            finally: c.close()
        body = json.dumps({'service': 'gdstar-unified', 'status': 'ok' if all(result.values()) else 'degraded', 'services': result}).encode()
        self.send_response(200 if all(result.values()) else 503)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command != 'HEAD': self.wfile.write(body)

    do_GET = do_HEAD = do_POST = do_PATCH = do_PUT = do_DELETE = do_OPTIONS = handle_request


def create_server(port=8091, catalog_port=8093, orders_port=8092, support_port=8765):
    ports = [port, catalog_port, orders_port, support_port]
    if len(set(ports)) != 4: raise ValueError('All four service ports must be distinct')
    server = Gateway(('127.0.0.1', port), Handler)
    server.ports = dict(catalog=catalog_port, orders=orders_port, support=support_port)
    return server


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name, default in [('port', 8091), ('catalog-port', 8093), ('orders-port', 8092), ('support-port', 8765)]:
        p.add_argument('--' + name, type=int, default=default)
    a = p.parse_args()
    server = create_server(a.port, a.catalog_port, a.orders_port, a.support_port)
    print(f'GD-STAR unified website: http://localhost:{server.server_port}/', flush=True)
    try: server.serve_forever()
    finally: server.server_close()


if __name__ == '__main__': main()

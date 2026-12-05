"""Opt-in live Catalog + isolated orders + real gateway acceptance.

Run: python -m services.orders.test_live_catalog --report /tmp/orders-live.json
Needs the real Catalog already running on 8093. Creates no operational customers,
inquiries or staff: orders SQLite and its service use a temporary directory.
"""
from __future__ import annotations

import argparse
import http.cookiejar
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from deployment.gateway import Gateway, Handler
from services.orders import app


class Client:
    def __init__(self, origin):
        self.origin = origin
        self.csrf = ''
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method, path, payload=None, expected=200):
        data = json.dumps(payload).encode() if payload is not None else None
        headers = {'Accept': 'application/json'}
        if data is not None:
            headers.update({'Content-Type': 'application/json', 'Origin': self.origin})
        if method not in {'GET', 'HEAD'} and self.csrf:
            headers['X-CSRF-Token'] = self.csrf
        request = urllib.request.Request(self.origin + path, data=data, headers=headers, method=method)
        try:
            response = self.opener.open(request, timeout=30)
        except urllib.error.HTTPError as error:
            response = error
        body = json.loads(response.read())
        assert response.status == expected, (path, response.status, body)
        if body.get('csrfToken'):
            self.csrf = body['csrfToken']
        return body


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def run(catalog_port, output):
    report = {'catalog_port': catalog_port, 'checks': [], 'catalog_mocked': False,
              'operational_database_modified': False, 'passed': False}
    def passed(name, **values):
        report['checks'].append({'name': name, 'passed': True, **values})
    process = None
    server = None
    old_database = app.DATABASE
    with tempfile.TemporaryDirectory(prefix='gdstar-orders-live-') as temporary:
        env = os.environ.copy()
        database = Path(temporary) / 'orders.sqlite'
        env['ORDERS_DB'] = str(database)
        env['CATALOG_BASE_URL'] = f'http://127.0.0.1:{catalog_port}'
        port = free_port()
        log = open(Path(temporary) / 'service.log', 'w+')
        def start():
            child = subprocess.Popen([sys.executable, '-m', 'services.orders.app', 'serve', '--port', str(port)],
                                     env=env, cwd=app.ROOT, stdout=log, stderr=log)
            for _ in range(100):
                if child.poll() is not None:
                    log.seek(0)
                    raise RuntimeError(log.read())
                try:
                    with urllib.request.urlopen(f'http://127.0.0.1:{port}/health', timeout=.3):
                        return child
                except (OSError, urllib.error.URLError):
                    time.sleep(.1)
            child.terminate()
            raise RuntimeError('Isolated orders service did not become ready')
        try:
            app.DATABASE = database
            app.initialize_database()
            password = secrets.token_urlsafe(24)
            for role in sorted(app.STAFF_ROLES):
                app.create_staff(role, role, 'Integration ' + role, password)
            process = start()
            server = Gateway(('127.0.0.1', 0), Handler)
            server.ports = {'catalog': catalog_port, 'orders': port, 'support': 8765}
            threading.Thread(target=server.serve_forever, daemon=True).start()
            origin = f'http://127.0.0.1:{server.server_port}'
            customer = Client(origin)
            catalog = customer.call('GET', '/api/catalog/products?page_size=2&sort=relevance')['data']
            products = catalog['items']
            assert len(products) == 2
            ids = [product['product_id'] for product in products]
            assert len(set(ids)) == 2
            second_page = customer.call('GET', '/api/catalog/products?page_size=2&page=2&sort=relevance')['data']
            assert not set(ids) & {product['product_id'] for product in second_page['items']}
            for product in products:
                exact = customer.call('GET', '/api/catalog/products/' + product['product_id'])['data']
                assert exact['sku'] == product['sku']
                assert exact['manufacturer_part_number'] == product['manufacturer_part_number']
                photo = exact.get('main_image')
                assert photo and photo['photo_verified']
                with customer.opener.open(origin + photo['url']) as response:
                    assert response.status == 200 and response.headers.get_content_type().startswith('image/')
                    assert len(response.read()) > 1000
                assert exact['price'] is None and exact['availability']['quantity_available'] is None
            passed('live_catalog_identity_media_pagination', total=catalog['pagination']['total'],
                   products=[{'id': product['product_id'], 'sku': product['sku'], 'mpn': product['manufacturer_part_number']} for product in products])
            customer.call('POST', '/api/orders/signup', {'phone': '+79000000001', 'displayName': 'Integration test',
                          'password': password}, expected=201)
            address = customer.call('POST', '/api/orders/addresses', {'label':'Integration only', 'city':'Moscow',
                        'address':'Test address', 'postcode':'100001', 'latitude':55.75, 'longitude':37.61}, expected=201)['address']
            request = {'requestId': secrets.token_hex(16), 'addressId':address['id'], 'identifier':'', 'note':'Isolated acceptance test',
                       'items':[{'product_id':identifier, 'quantity':index+1} for index, identifier in enumerate(ids)]}
            created = customer.call('POST', '/api/orders/rfqs', request, expected=201)
            identifier = created['id']
            repeated = customer.call('POST', '/api/orders/rfqs', request)
            assert repeated['id'] == identifier and repeated['replayed']
            customer.call('POST', '/api/orders/rfqs', {**request, 'note':'Different content'}, expected=409)
            customer.call('POST', '/api/orders/rfqs', {**request, 'requestId':secrets.token_hex(16), 'price':10}, expected=400)
            history = customer.call('GET', '/api/orders/orders')['orders']
            assert len(history) == 1 and history[0]['id'] == identifier and history[0]['status'] == 'new'
            for item, source in zip(history[0]['items'], products):
                assert item['sku'] == source['sku'] and item['manufacturer_part_number'] == source['manufacturer_part_number']
                assert item['names'] == source['names'] and item['inquiry_unit'] == source['inquiry_unit']
                assert not {'price','cost','stock'} & set(item)
            passed('customer_submit_revalidation_idempotency_unknown_business_values', inquiry_id=identifier)
            staff = {}
            for role in sorted(app.STAFF_ROLES):
                client = Client(origin)
                client.call('POST', '/api/orders/staff/login', {'username':role, 'password':password})
                staff[role] = client
            customer.call('GET', '/api/orders/staff/orders', expected=401)
            staff['procurement'].call('PATCH', '/api/orders/staff/orders/' + identifier, {'checks':{'shipping':True}}, expected=403)
            staff['logistics'].call('PATCH', '/api/orders/staff/orders/' + identifier + '/tracking',
                                    {'carrier':'Test carrier','trackingNumber':'TEST','status':'in_transit','note':''}, expected=409)
            staff['manager'].call('PATCH', '/api/orders/staff/orders/' + identifier, {'status':'review'})
            staff['manager'].call('PATCH', '/api/orders/staff/orders/' + identifier, {'status':'quoted'}, expected=403)
            with ThreadPoolExecutor(max_workers=2) as pool:
                futures = [pool.submit(staff['procurement'].call, 'PATCH', '/api/orders/staff/orders/' + identifier,
                                       {'checks':{'fitment':True, 'stock':True, 'price':True, 'origin':True}}),
                           pool.submit(staff['logistics'].call, 'PATCH', '/api/orders/staff/orders/' + identifier,
                                       {'checks':{'shipping':True}})]
                for future in futures: future.result()
            assert staff['logistics'].call('GET', '/api/orders/staff/orders')['orders'][0]['checks'] == {'shipping':True}
            manager_view = staff['manager'].call('GET', '/api/orders/staff/orders')['orders'][0]
            assert all(manager_view['checks'].get(key) for key in app.CHECK_KEYS)
            assert len(manager_view['history']) >= 3
            # Prices below are isolated test inputs, not catalogue or enterprise facts.
            quote = {'items': [{'product_id': product_id, 'unit_price': '1250.50', 'currency': 'RUB'}
                               for product_id in ids]}
            staff['inquiry'].call('PATCH', '/api/orders/staff/orders/' + identifier,
                                  {'status':'quoted', 'quote': quote})
            received = customer.call('GET', '/api/orders/orders')['orders'][0]
            assert received['status'] == 'quoted' and all(line['quoted_unit_price'] == '1250.50' for line in received['items'])
            accepted = customer.call('POST', '/api/orders/orders/' + identifier + '/accept', {})
            assert accepted['status'] == 'confirmed'
            repeated_accept = customer.call('POST', '/api/orders/orders/' + identifier + '/accept', {})
            assert repeated_accept['unchanged']
            passed('inquiry_role_quotation_customer_acceptance_and_replay')
            staff['logistics'].call('PATCH', '/api/orders/staff/orders/' + identifier + '/tracking',
                                    {'carrier':'Test carrier','trackingNumber':'TEST','status':'in_transit','note':'Isolated test'})
            passed('role_guards_parallel_checklists_manual_shipment_readback')
            before = customer.call('GET', '/api/orders/orders')['orders']
            process.terminate(); process.wait(timeout=10)
            process = start()
            after = customer.call('GET', '/api/orders/orders')['orders']
            assert before == after
            assert customer.call('POST', '/api/orders/rfqs', request)['id'] == identifier
            passed('service_restart_persists_history_session_idempotency', count=len(after))
            with app.connect() as connection:
                assert connection.execute('SELECT COUNT(*) FROM orders').fetchone()[0] == 1
                assert connection.execute('SELECT COUNT(*) FROM inquiry_requests').fetchone()[0] == 1
            report['passed'] = True
        except Exception as error:
            report['error'] = str(error)
            raise
        finally:
            app.DATABASE = old_database
            if process:
                process.terminate()
                try: process.wait(timeout=10)
                except subprocess.TimeoutExpired: process.kill()
            if server:
                server.shutdown(); server.server_close()
            log.close()
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_text(json.dumps(report, ensure_ascii=False, indent=2))
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog-port', type=int, default=8093)
    parser.add_argument('--report', type=Path, default=Path('/tmp/gdstar-orders-live.json'))
    args = parser.parse_args()
    result = run(args.catalog_port, args.report)
    print(json.dumps({'passed':result['passed'], 'checks':len(result['checks']), 'report':str(args.report)}))

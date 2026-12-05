"""Published catalogue -> shared staff library, using disposable databases only."""
import copy
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest
from io import BytesIO
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import App, AppError
from sync_erp_parts import product_record, fetch_records, synchronize
from routes import Routes


class PartsLibraryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.app = App(self.temp.name)
        self.source = {
            'sku': 'REAL-ONE', 'product_id': 'bdc02da0-0a88-5fa9-82c9-abd156e1958d',
            'brand': 'MANN-FILTER', 'mpn': 'HU 816 x', 'source_version': 'Manufacturer catalogue 2026',
            'specifications': {'height_mm': 79}, 'dimensions': {},
            'fitments': [{'vehicle': {'make': 'BMW', 'model': '3', 'engine': 'N52', 'year_from': 2005, 'year_to': 2011},
                          'production_from': '2005-01', 'production_to': '2011-06', 'position': 'Engine',
                          'qualifiers': 'Equipment limitation', 'source': {'url': 'https://example.test/catalog', 'locator': 'row 8'}}],
            'oe_references': [{'oe_number': '11 42 7 566 327', 'vehicle_manufacturer': 'BMW'}],
            'inquiry_unit': {'code': 'Piece', 'basis': 'project_configuration', 'zh': '个'},
            'quantity_basis': {'units_per_box': None, 'net_volume_l': None},
            'sources': [{'url': 'https://example.test/catalog', 'provider': 'Manufacturer'}],
        }
        self.item = {'sku': self.source['sku'], 'product_id': self.source['product_id'], 'brand': 'MANN-FILTER',
                     'manufacturer_part_number': 'HU 816 x', 'names': {'zh': '机油滤芯', 'en': 'Oil filter'}, 'name': 'Oil filter',
                     'category_name': 'Oil filters', 'category_id': 'oil-filter', 'price': None,
                     'availability': {'quantity_available': None, 'stock_status': 'unknown'}, 'package_quantity': None}

    def test_identity_and_raw_selection_rows_are_preserved(self):
        record = product_record(self.item, self.source)
        self.assertEqual(record['manufacturer_part_number'], 'HU 816 x')
        self.assertEqual(record['fitments'], self.source['fitments'])
        self.assertEqual(record['fitments'][0]['production_to'], '2011-06')
        self.assertEqual(record['inquiry_unit'], self.source['inquiry_unit'])
        self.assertIsNone(record['pack_qty'])
        self.assertIsNone(record['price'])
        self.assertIsNone(record['stock'])
        self.assertEqual(record['detail_url'], '/product.html?id=' + self.item['product_id'])
        self.assertNotIn('127.0.0.1', record['fitment_source'])
        for field, bad in [('brand', 'Other'), ('mpn', 'HU 816'), ('product_id', 'another-id')]:
            wrong = copy.deepcopy(self.source); wrong[field] = bad
            with self.assertRaises(ValueError): product_record(self.item, wrong)

    def test_same_library_searches_manufacturer_number_and_confirmed_oe(self):
        records = {self.item['sku']: product_record(self.item, self.source)}
        with patch('sync_erp_parts.fetch_records', return_value=records):
            self.assertEqual(synchronize(self.app.db_path)['created'], 1)
            self.assertEqual(synchronize(self.app.db_path)['unchanged'], 1)
        for query in ['HU 816 x', 'HU816x', '11427566327', '11 42 7 566 327', 'MANN-FILTER', 'REAL-ONE']:
            with self.subTest(query=query):
                self.assertEqual(self.app.products(query)['items'][0]['sku'], 'REAL-ONE')
        self.assertEqual(self.app.products('no match')['total'], 0)
        with patch('sync_erp_parts.fetch_records', side_effect=ValueError('incomplete page')):
            with self.assertRaises(AppError): synchronize(self.app.db_path)
        self.assertEqual(self.app.products()['total'], 1)

    def test_staff_can_read_parts_page_but_cannot_sync(self):
        headers = {'Cookie': 'test'}
        with patch.object(self.app.auth, 'identity', return_value={'role': 'agent', 'csrf': 'test'}):
            response = Routes(self.app, headers, 'test').dispatch('/parts', {}, None, False)
            self.assertEqual(response.status_code, 200)
            self.assertIn('partsSearch', response.body.decode())
            with patch.object(self.app.auth, 'require', side_effect=AppError('Forbidden', 403, 'forbidden')):
                with self.assertRaises(AppError): Routes(self.app, headers, 'test').dispatch('/api/erp-sync', {}, {}, True)
        with patch.object(self.app.auth, 'identity', return_value=None):
            response = Routes(self.app, {}, 'test').dispatch('/parts', {}, None, False)
            self.assertNotIn('id="partsSearch"', response.body.decode())

    def test_compact_catalog_identity_is_checked_against_local_master(self):
        root = Path(self.temp.name) / 'project'; support = root / 'services/support'
        support.mkdir(parents=True); data = root / 'real_parts/data'; data.mkdir(parents=True)
        with sqlite3.connect(data / 'master.sqlite') as db:
            db.execute('CREATE TABLE product(sku TEXT,payload TEXT)')
            db.execute('INSERT INTO product VALUES(?,?)', ('REAL-ONE', json.dumps(self.source)))
        payload = {'data': {'items': [self.item], 'pagination': {'page': 1, 'pages': 1, 'total': 1}}}
        with patch('sync_erp_parts.ROOT', support), patch('sync_erp_parts.urllib.request.urlopen', return_value=BytesIO(json.dumps(payload).encode())) as open_url:
            records = fetch_records()
        self.assertIn('compact=1', open_url.call_args.args[0])
        self.assertEqual(len(records), 1)
        wrong = copy.deepcopy(payload); wrong['data']['items'][0]['brand'] = 'Wrong brand'
        with patch('sync_erp_parts.ROOT', support), patch('sync_erp_parts.urllib.request.urlopen', return_value=BytesIO(json.dumps(wrong).encode())):
            with self.assertRaises(ValueError): fetch_records()


if __name__ == '__main__':
    unittest.main()

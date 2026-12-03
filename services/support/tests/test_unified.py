"""Integration regressions: real identity formats, context boundaries and localisation."""
import json
import re
import sys
import tempfile
import unittest
import uuid
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog_client import part_number, product_context, model_context, normalize_number
from server import App


class UnifiedSupportTests(unittest.TestCase):
    def test_complete_identifiers_preserve_variant_and_short_codes(self):
        numbers = ['HU 816 x', 'CU 25 001', 'LX 2796/1', 'IK24', 'YE05',
                   '0 242 145 541', 'A000989801111CBDJ', 'A000989801113CBDJ',
                   '958555111009B9', '09.C394.13', 'Y-607AS', '9776']
        for number in numbers:
            for template in ('{}', '请查厂家件号 {}，库存呢？', 'MPN: {}', 'артикул {}'):
                with self.subTest(number=number, template=template):
                    self.assertEqual(normalize_number(part_number(template.format(number))), normalize_number(number))
        self.assertNotEqual(normalize_number(part_number(numbers[6])), normalize_number(part_number(numbers[7])))
        self.assertIsNone(part_number('What is the price?'))

    def test_full_snapshot_preserves_relation_rows_sources_and_relative_link(self):
        data = {'product_id': 'A', 'sku': 'REAL-A', 'manufacturer_part_number': 'HU 816 x',
                'names': {'en': 'Oil filter element'}, 'technical_attributes': {'height_mm': 79},
                'oe_references': [{'oe_number': str(i), 'source': 'official'} for i in range(6)],
                'manufacturer_applications': [{'engine': 'BMM', 'from': '2005-01', 'vin_from': '8P-6A138001', 'not_flex_fuel': True}]*20,
                'source_records': [{'url': 'https://example.test/official', 'page': 132}],
                'availability': {'quantity_available': None}, 'price': None}
        with patch('catalog_client.urllib.request.urlopen', return_value=BytesIO(json.dumps({'data': data}).encode())):
            product = product_context('A')
        self.assertEqual(product['oe_references'], data['oe_references'])
        self.assertEqual(product['manufacturer_applications'], data['manufacturer_applications'])
        self.assertEqual(product['source_records'], data['source_records'])
        self.assertEqual(product['detail_url'], '/product.html?id=A')
        model = model_context(product, 'BMM engine 2005')
        self.assertTrue(model['manufacturer_applications_scope']['partial'])
        self.assertEqual(model['manufacturer_applications_scope']['total'], 20)
        self.assertEqual(model['manufacturer_applications'][0], data['manufacturer_applications'][0])
        self.assertEqual(len(product['manufacturer_applications']), 20)

    def test_default_no_demo_and_multilingual_missing_ai_handoff(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict('os.environ', {'DEEPSEEK_API_KEY': ''}):
            app = App(directory)
            with app.db() as db:
                self.assertEqual(db.execute('SELECT COUNT(*) FROM products').fetchone()[0], 0)
            for lang, prompt in [('en', 'Can you check compatibility?'), ('ru', 'Проверьте применимость')]:
                created = app.support.route('/api/support/customer', True, {'language': lang}, {})
                sid = created['thread']['id']; headers = {'Authorization': 'Bearer '+created['token']}
                result = app.support.route('/api/support/customer/'+sid+'/message', True,
                    {'content': prompt, 'request_id': uuid.uuid4().hex}, headers)
                self.assertEqual(result['status'], 'waiting')
                self.assertEqual(result['language'], lang)
                self.assertFalse(any(m['role'] == 'bot' for m in result['messages']))
                for message in result['messages']:
                    self.assertFalse(re.search('[\u3400-\u9fff]', message['content']))
                restored = App(directory)
                self.assertEqual(restored.support.get(sid)['language'], lang)

    def test_ai_prompt_language_and_unverified_fitment_boundaries(self):
        with tempfile.TemporaryDirectory() as directory:
            app = App(directory)
            captured = []
            app.complete = lambda messages, **kwargs: (captured.extend(messages) or '{"status":"answer","reply":"Test only"}', 'test')
            thread = {'language': 'ru', 'messages': []}
            import server
            app.support.model_answer(server, {'sku': 'A', 'manufacturer_applications': [{'vin_from': 'X'}]*30}, thread, 'Подойдёт?')
            prompt = captured[0]['content']
            self.assertIn('Reply only in Russian', prompt)
            self.assertIn('目录记录不能代替实车核验', prompt)
            self.assertIn('partial', prompt)
            self.assertNotIn('用清晰、简洁、专业的中文回答', prompt)

    def test_authenticated_customer_bootstrap_uses_staff_csrf(self):
        with tempfile.TemporaryDirectory() as directory:
            app = App(directory)
            password = (Path(directory)/'initial-admin.txt').read_text(encoding='utf-8').splitlines()[1].split('：',1)[1]
            _, token = app.auth.login({'username': 'admin', 'password': password}, 'test')
            headers = {'Cookie': 'parts_staff='+token}
            boot = app.support.route('/api/support/bootstrap', False, {}, headers)
            self.assertEqual(boot['csrf_token'], app.auth.identity(headers)['csrf'])
            self.assertNotEqual(boot['csrf_token'], app.csrf_token)

if __name__ == '__main__':
    unittest.main()

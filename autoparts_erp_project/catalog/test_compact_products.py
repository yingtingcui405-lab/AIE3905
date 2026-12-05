import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from service import public_product


class CompactProductTests(unittest.TestCase):
    def setUp(self):
        image_base = {
            'media_type': 'product_photo',
            'photo_verified': True,
            'scope': 'sku',
            'actual_brand': 'BMW',
            'actual_mpn': 'ABC-123',
            'source': 'https://example.test/source',
            'url': '/media/' + 'a' * 64 + '/original',
        }
        self.product = {
            'product_id': '00000000-0000-4000-8000-000000000001',
            'sku': 'SKU-1',
            'name': 'Test product',
            'names': {'zh': '测试商品', 'ru': 'Товар'},
            'brand': 'BMW',
            'manufacturer_part_number': 'ABC-123',
            'category_id': 'filters',
            'category_name': 'Filters',
            'condition': 'new',
            'uom': 'piece',
            'package_quantity': 1,
            'status': 'active',
            'is_published': True,
            'can_sell': True,
            'source_type': 'erp',
            'updated_at': '2026-01-01T00:00:00Z',
            'product_type': 'filter',
            'price': {'amount': '10.00', 'currency': 'CNY'},
            'order_rules': {'minimum_order_quantity': 1, 'order_multiple': 1},
            'availability': {'quantity_available': 4, 'stock_status': 'in_stock'},
            'oe_references': [{'oe_number': 'OE-1'}],
            'specifications': {'material': 'steel'},
            'media': [{'url': '/media/' + 'b' * 64 + '/original'}],
            'image_fallbacks': [
                image_base | {'photo_verified': False},
                image_base,
            ],
        }

    def test_compact_product_keeps_card_data_and_first_verified_photo(self):
        product = public_product(self.product, {'status': 'unknown'}, compact=True)

        self.assertEqual(product['sku'], 'SKU-1')
        self.assertEqual(product['price']['amount'], '10.00')
        self.assertEqual(product['availability']['stock_status'], 'in_stock')
        self.assertEqual(product['order_rules']['minimum_order_quantity'], 1)
        self.assertEqual(len(product['image_fallbacks']), 1)
        self.assertEqual(product['image_fallbacks'][0]['url'], self.product['image_fallbacks'][1]['url'])
        self.assertNotIn('oe_references', product)
        self.assertNotIn('media', product)
        self.assertNotIn('main_image', product)

    def test_compact_keeps_reviewed_same_sku_fallback_without_foreign_or_nonphoto_media(self):
        primary = self.product['image_fallbacks'][1]
        backup = primary | {'url': '/media/' + 'c' * 64 + '/original'}
        self.product['image_fallbacks'] += [
            primary,  # A duplicated URL is not an additional fallback.
            primary | {'url': '/media/' + 'd' * 64 + '/original', 'actual_mpn': 'OTHER-SKU'},
            primary | {'url': '/media/' + 'e' * 64 + '/original', 'media_type': 'dimension_drawing'},
            primary | {'url': '/media/' + 'f' * 64 + '/original', 'photo_verified': False},
            backup,
        ]
        result = public_product(self.product, {'status': 'unknown'}, compact=True)
        self.assertEqual([photo['url'] for photo in result['image_fallbacks']],
                         [primary['url'], backup['url']])
        self.assertNotIn('fitments', result)
        self.assertNotIn('media', result)

    def test_default_product_response_keeps_full_listing_fields(self):
        product = public_product(self.product, {'status': 'unknown'})

        self.assertEqual(product['oe_references'][0]['oe_number'], 'OE-1')
        self.assertEqual(len(product['media']), 1)
        self.assertEqual(len(product['image_fallbacks']), 2)


if __name__ == '__main__':
    unittest.main()

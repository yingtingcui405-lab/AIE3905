"""Read product context from the team's Catalog API."""
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from http.client import HTTPException


def part_number(text):
    """Accept an explicit identifier or a part-like token in a question."""
    grouped_text = re.sub(r'\b(?:OE|SKU)\b', ' ', text, flags=re.I)
    grouped = re.search(r'(?<![A-Za-z0-9])(?:[A-Z]{1,2}[ \t]+)?\d{1,5}(?:[ \t]+\d{1,5}){2,}(?![A-Za-z0-9])', grouped_text)
    if grouped:
        return grouped.group().strip()
    marked = re.search(r'(?:件号|编号|SKU|OE)\s*[:：]?\s*([A-Za-z0-9][A-Za-z0-9._/-]{1,99})', text, re.I)
    if marked:
        return marked.group(1).rstrip('.')
    tokens = re.findall(r'[A-Za-z0-9]+(?:[-./_][A-Za-z0-9]+)*', text)
    return next((t for t in tokens if 5 <= len(t) <= 100 and any(c.isdigit() for c in t)), None)


def search_number(number):
    """Return exact identities only; Catalog also returns substring matches."""
    base = os.environ.get('CATALOG_BASE_URL', 'http://127.0.0.1:8091').rstrip('/')
    def normalize(value):
        return re.sub('[^A-Z0-9]', '', str(value or '').upper())
    needle = normalize(number)
    matches = []
    try:
        page = 1
        while True:
            params = urllib.parse.urlencode({'q':number, 'page_size':60, 'page':page})
            with urllib.request.urlopen(base + '/api/catalog/products?' + params, timeout=5) as response:
                data = json.load(response)['data']
            for item in data['items']:
                if str(item['sku']).casefold() == number.casefold():
                    return [item]
                codes = [item['sku'], item.get('manufacturer_part_number')]
                codes.extend(row.get('oe_number') for row in item.get('oe_references', []))
                if any(needle == normalize(code) for code in codes):
                    matches.append(item)
                    if len(matches) == 6:
                        return matches
            if page >= data['pagination']['pages']:
                return matches
            page += 1
    except (OSError, HTTPException, ValueError, TypeError, KeyError) as exc:
        raise ConnectionError('商品目录暂不可用，请稍后重试或转人工。') from exc


def product_context(product_id):
    base = os.environ.get('CATALOG_BASE_URL', 'http://127.0.0.1:8091').rstrip('/')
    url = base + '/api/catalog/products/' + urllib.parse.quote(product_id, safe='')
    context = {'product_id': product_id}
    try:
        with urllib.request.urlopen(url, timeout=5) as response:
            product = json.load(response)['data']
        if not isinstance(product, dict) or product.get('product_id') != product_id or not product.get('sku'):
            raise ValueError('Incomplete catalog response')
        fields = ('sku', 'name', 'names', 'brand', 'manufacturer_part_number', 'inquiry_unit',
                  'price', 'availability', 'fitment_verification', 'specifications', 'dimensions',
                  'technical_attributes')
        context.update({field: product.get(field) for field in fields})
        for field in ('oe_references', 'fitments', 'manufacturer_applications'):
            rows = product.get(field) or []
            context[field] = rows[:3]
            context[field + '_total'] = len(rows)
        context['detail_url'] = base + '/product.html?' + urllib.parse.urlencode({'id': product_id})
    except urllib.error.HTTPError as exc:
        exc.close()
        return {'product_id': product_id, 'error': '目录中未找到此商品' if exc.code == 404 else '商品目录暂不可用'}
    except (OSError, HTTPException, ValueError, KeyError, TypeError):
        return {'product_id': product_id, 'error': '商品目录暂不可用'}
    return context

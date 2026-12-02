"""Exact identity lookups against the existing Catalog API; never a second catalogue."""
import copy
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from http.client import HTTPException


def normalize_number(value):
    return re.sub('[^A-Z0-9]', '', str(value or '').upper())


def part_number(text):
    """Keep the complete printed MPN (including spaces and version suffixes).

    Whole identifier input and explicitly labelled identifiers take precedence.
    This extracts candidates only: search_number must still verify exact identity.
    """
    text = str(text or '').strip()
    identifier = r'[A-Za-z0-9][A-Za-z0-9 ._/-]{0,99}'
    if re.fullmatch(identifier, text) and any(c.isdigit() for c in text):
        if not re.match(r'(?i)^(?:SKU|OE|MPN|part number|article|number)\s*[:： ]', text):
            return text
    marked = re.search(r'(?:厂家件号|制造商件号|件号|编号|SKU|OE|MPN|part\s*(?:number|no\.?\s*)|артикул|номер)\s*[:：#]?\s*(' + identifier + ')', text, re.I)
    if marked:
        value = re.split(r'\s+(?:please|price|stock|available|what|is|for|цена|наличие)\b', marked.group(1), flags=re.I)[0].strip(' .')
        if any(c.isdigit() for c in value):
            return value
    # Manufacturer formats: HU 816 x, CU 25 001, 0 242 145 541, LX 2796/1.
    grouped = re.search(r'(?<![A-Za-z0-9])(?:[A-Z]{1,4}[ \t]+)?\d{1,5}(?:[ \t]+\d{1,5})*(?:[./-]\d+)?(?:[ \t]+(?:[a-z]|[A-Z0-9]{2,6}))?(?![A-Za-z0-9])', text)
    if grouped and (' ' in grouped.group() or '/' in grouped.group()):
        return grouped.group().strip()
    tokens = re.findall(r'[A-Za-z0-9]+(?:[-./_][A-Za-z0-9]+)*', text)
    return next((t for t in tokens if 4 <= len(t) <= 100 and any(c.isdigit() for c in t) and not re.fullmatch(r'(?:19|20)\d{2}', t)), None)


def search_number(number):
    """Substring API results are filtered to exact SKU/MPN/confirmed OE only."""
    base = os.environ.get('CATALOG_BASE_URL', 'http://127.0.0.1:8093').rstrip('/')
    needle, matches, seen = normalize_number(number), [], set()
    try:
        page = 1
        while True:
            params = urllib.parse.urlencode({'q': number, 'page_size': 60, 'page': page})
            with urllib.request.urlopen(base + '/api/catalog/products?' + params, timeout=5) as response:
                data = json.load(response)['data']
            for item in data['items']:
                if str(item['sku']).casefold() == number.casefold():
                    return [item]
                codes = [item['sku'], item.get('manufacturer_part_number')]
                codes.extend(row.get('oe_number') for row in item.get('oe_references', []))
                if any(needle == normalize_number(code) for code in codes) and item['product_id'] not in seen:
                    matches.append(item)
                    seen.add(item['product_id'])
                    if len(matches) == 6:
                        return matches
            if page >= data['pagination']['pages']:
                return matches
            page += 1
    except (OSError, HTTPException, ValueError, TypeError, KeyError) as exc:
        raise ConnectionError('catalog_unavailable') from exc


def product_context(product_id):
    base = os.environ.get('CATALOG_BASE_URL', 'http://127.0.0.1:8093').rstrip('/')
    url = base + '/api/catalog/products/' + urllib.parse.quote(product_id, safe='')
    context = {'product_id': product_id}
    try:
        with urllib.request.urlopen(url, timeout=5) as response:
            product = json.load(response)['data']
        if not isinstance(product, dict) or product.get('product_id') != product_id or not product.get('sku'):
            raise ValueError('Incomplete catalog response')
        fields = ('sku', 'name', 'names', 'brand', 'manufacturer_part_number', 'inquiry_unit',
                  'price', 'availability', 'fitment_verification', 'specifications', 'dimensions',
                  'technical_attributes', 'category_name', 'part_class', 'quantity_basis',
                  'application_coverage', 'oe_coverage', 'field_status', 'spec_details',
                  'source_records', 'provenance', 'data_verified_at', 'lifecycle_status',
                  'regional_article_forms', 'catalogue_variants', 'package_quantity', 'uom')
        context.update({field: product.get(field) for field in fields})
        for field in ('oe_references', 'fitments', 'manufacturer_applications', 'cross_references', 'lifecycle_relations'):
            rows = product.get(field) or []
            context[field] = rows
            context[field + '_total'] = len(rows)
        context['detail_url'] = '/product.html?' + urllib.parse.urlencode({'id': product_id})
    except urllib.error.HTTPError as exc:
        exc.close()
        return {'product_id': product_id, 'error': 'catalog_not_found' if exc.code == 404 else 'catalog_unavailable'}
    except (OSError, HTTPException, ValueError, KeyError, TypeError):
        return {'product_id': product_id, 'error': 'catalog_unavailable'}
    return context


def model_context(product, question):
    """Bound prompt size while making omitted relationships explicitly visible.

    Whole source rows stay intact. Matching ranks rows, never creates fitments or
    copies values from adjacent rows. The durable thread keeps all API records.
    """
    if not product:
        return None
    result = copy.deepcopy(product)
    terms = set(re.findall(r'[A-Za-z0-9]{2,}', question.lower()))
    for field in ('oe_references', 'fitments', 'manufacturer_applications', 'cross_references', 'lifecycle_relations'):
        rows = result.get(field) or []
        ranked = sorted(enumerate(rows), key=lambda pair: (-sum(term in json.dumps(pair[1], ensure_ascii=False).lower() for term in terms), pair[0]))
        chosen, length = [], 0
        for index, row in ranked:
            size = len(json.dumps(row, ensure_ascii=False))
            if chosen and (len(chosen) >= 12 or length + size > 12000):
                break
            chosen.append((index, row)); length += size
        result[field] = [r for _, r in chosen]
        result[field + '_scope'] = {'shown': len(chosen), 'total': len(rows),
            'source_row_indexes': [i for i, _ in chosen], 'partial': len(chosen) < len(rows),
            'rule': 'Question-token ranking, source rows unchanged. Unlisted applications remain unconfirmed, not incompatible.'}
    return result

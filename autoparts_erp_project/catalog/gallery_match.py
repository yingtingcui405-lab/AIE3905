"""Small, local CSV gallery demo. Only the five explicitly listed test SKUs opt in."""
import base64, copy, csv, json, logging, pathlib, uuid
from adapter import now

DEMO_SKUS = tuple('CAT-TEST-GALLERY-' + suffix for suffix in ('BP6ES', 'CR9EK', 'BKR6E', 'WRONG-MPN', 'WRONG-BRAND'))

class DemoGallery:
    def __init__(self, directory, pim):
        self.root = pathlib.Path(directory)
        self.pim = pim
        self.cache = {}

    def media(self, product, rows):
        brand, mpn = product['brand'], product.get('manufacturer_part_number')
        # Deliberately exact: no case folding, punctuation removal, names, OE or fuzzy match.
        matches = [r for r in rows if brand and mpn and (r['brand'], r['mpn']) == (brand, mpn)]
        result = []
        for row in matches[:24]:
            path = (self.root / row['file']).resolve()
            if (self.root/'images').resolve() not in path.parents or not path.is_file():
                continue
            stamp = (product['product_id'], brand, mpn, json.dumps(row, sort_keys=True), path.stat().st_mtime_ns, path.stat().st_size)
            if stamp not in self.cache:
                raw = path.read_bytes()
                data = dict(filename=path.name, data_base64=base64.b64encode(raw).decode(), scope=row.get('scope') or 'series',
                            source_type=row.get('source_type') or 'synthetic', source=row['source'], license=row['license'], verified=True,
                            alt_zh=row['caption'], alt_ru=row.get('caption_ru') or row['caption'], role='detail')
                # Reuse the existing validator, content-addressed storage and responsive images.
                with self.pim.lock, self.pim.db() as db:
                    plan = self.pim.prepare(product['product_id'], data, db)
                    if plan['kind'] != 'image':
                        raise ValueError('Gallery rows must refer to images')
                    self.pim.store_asset(plan, db)
                    link = (str(uuid.uuid5(uuid.UUID(product['product_id']),plan['hash'])), product['product_id'], plan['hash'], 'detail', 0,
                            json.dumps(plan['metadata']), 1, 1, now())
                    self.cache[stamp] = self.pim.media_public(self.pim.link(link, db))
            media = copy.deepcopy(self.cache[stamp])
            # The CSV is the association source; no manual SKU link or publication is needed.
            if any(m['hash'] == media['hash'] for m in result):
                continue
            try:
                self.pim.resolve_asset(media['hash'], 'original')
            except OSError:
                continue
            media.update(sort_order=len(result), role='main' if not result else 'detail')
            result.append(media)
        return result

    def apply(self, snapshot):
        try:
            with (self.root/'mapping.csv').open(encoding='utf-8-sig', newline='') as file:
                rows = list(csv.DictReader(file))
            if len(rows) > 100:
                raise ValueError('Demo CSV limited to 100 rows')
        except (OSError, ValueError, csv.Error):
            rows = []
        products = []
        for original in snapshot['products']:
            if original['sku'] not in DEMO_SKUS:
                products.append(original)
                continue
            p = copy.deepcopy(original)
            try:
                p['media'] = self.media(p, rows)
            except Exception as error:
                logging.getLogger('catalog.gallery').warning('demo_media_failed sku=%s type=%s', p['sku'], type(error).__name__)
                p['media'] = []
            p['images'] = [dict(m, view_type=m['role'], alt={'zh':m['alt_zh'], 'ru':m['alt_ru']}) for m in p['media']]
            p['main_image'] = p['images'][0] if p['images'] else None
            p['gallery_match'] = {'status':'matched' if p['media'] else 'unmatched', 'brand':p['brand'],
                                  'manufacturer_part_number':p.get('manufacturer_part_number'), 'image_count':len(p['media'])}
            # Explicit demo opt-in; normal ERP sale/publication flags still govern visibility.
            p['_pim_published'] = True
            p['content_status'] = {'missing_media':not bool(p['media']), 'placeholder':not bool(p['media'])}
            products.append(p)
        return dict(snapshot, products=products)

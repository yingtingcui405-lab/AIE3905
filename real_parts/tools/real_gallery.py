"""Attach reviewed camera photographs to catalogue identities; keep drawings in documentation."""
import hashlib
import json
import logging
import re
import threading
import time
from collections import Counter, defaultdict
from pathlib import Path

from gallery_match import DemoGallery
from service import CatalogError

PHOTO_TYPES = {'product_photo', 'detail_photo', 'packaging_photo'}
PHOTO_SOURCES = {'company_photo', 'supplier_authorized', 'manufacturer_authorized', 'open_license'}
TECH_TYPES = {'dimension_drawing', 'assembly_drawing', 'technical_drawing'}
REVIEW_FIELDS = ('structure', 'position', 'side', 'interface', 'dimensions', 'packaging', 'finish')
logger = logging.getLogger('catalog.gallery')


def signature(path):
    try:
        s = path.stat()
        return s.st_mtime_ns, s.st_size, s.st_ino
    except OSError:
        return None


def filled(row, fields):
    return all(isinstance(row.get(k), str) and row[k].strip() for k in fields)


def version_key(product):
    """Reopen a review if the target article's selection or packaging record changes."""
    fields = ('brand','manufacturer_part_number','category_name','technical_attributes','gtin','packaging',
              'package_quantity','catalogue_variants')
    data = {key:product.get(key) for key in fields}
    return hashlib.sha256(json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(',',':')).encode()).hexdigest()


class RealGallery(DemoGallery):
    def __init__(self, directory, pim, *, enterprise=True):
        super().__init__(directory, pim)
        self.enterprise = enterprise
        self.generation = 0
        self.lock = threading.RLock()
        self.manifests = [self.root / x for x in ('photos.json', 'mapping.json', 'photo-references.json', 'technical.json')]
        if enterprise:
            self.manifests.append(self.root / 'website-primaries.json')
            self.manifests.append(self.root / 'type-references.json')
        self.revision = None
        self.base = None
        self.result = None

    def _read(self, path, kind):
        try:
            value = json.loads(path.read_bytes())
        except (ValueError, OSError):
            return kind()
        return value if isinstance(value, kind) else kind()

    def _file(self, value, directory, digest=None):
        if not isinstance(value, str) or not value:
            return None
        try:
            path = (self.root / value).resolve()
            if not path.is_relative_to((self.root / directory).resolve()):
                return None
            sig = signature(path)
            if not sig or not sig[1] or not path.is_file():
                return None
            if digest is not None and (not isinstance(digest, str) or not re.fullmatch('[a-f0-9]{64}', digest)
                                       or hashlib.sha256(path.read_bytes()).hexdigest() != digest):
                return None
        except (OSError, RuntimeError):
            return None
        return path

    def _photograph(self, row):
        required = ('actual_brand', 'actual_mpn', 'actual_version', 'media_type', 'file', 'sha256',
                    'source', 'original_url', 'license', 'credit', 'rights_evidence_file', 'capture_evidence',
                    'identity_evidence', 'caption', 'caption_ru')
        if not filled(row, required) or row.get('capture_method') != 'camera_photograph':
            return None
        if row.get('source_type') not in PHOTO_SOURCES or row['media_type'] not in PHOTO_TYPES:
            return None
        if row.get('photo_verified') is not True or row.get('shows_physical_part') is not True or row.get('license_status') != 'approved':
            return None
        proof_path = self._file(row['rights_evidence_file'], 'rights')
        if not proof_path:
            return None
        proof_signature_before = signature(proof_path)
        proof = self._read(proof_path, dict)
        proof_signature = signature(proof_path)
        if not proof_signature or proof_signature != proof_signature_before:
            return None
        permitted = proof.get('website_use') is True and not proof.get('classroom_use_only')
        if (not permitted or proof.get('sha256') != row['sha256']
            or proof.get('actual_brand') != row['actual_brand'] or proof.get('actual_mpn') != row['actual_mpn']
            or proof.get('license') != row['license'] or proof.get('shows_physical_part') is not True or not filled(proof, ('evidence', 'verified_at'))):
            return None
        path = self._file(row['file'], 'photos', row['sha256'])
        if not path or path.suffix.lower() not in {'.jpg', '.jpeg', '.png', '.webp'}:
            return None
        photo_signature = signature(path)
        if not photo_signature:
            return None
        # The signed review identifies the original bytes. Also reject wrong containers and animated files.
        from PIL import Image
        try:
            with Image.open(path) as photo:
                if photo.format != {'.jpeg': 'JPEG', '.jpg': 'JPEG', '.webp': 'WEBP', '.png': 'PNG'}[path.suffix.lower()] or getattr(photo, 'is_animated', False):
                    return None
                photo.verify()
        except (OSError, ValueError, Image.DecompressionBombError):
            return None
        if signature(path) != photo_signature:
            return None
        url = '/assets/catalog/gallery/' + row['sha256'] + path.suffix.lower()
        return dict(hash=row['sha256'], url=url, thumbnail_url=url, srcset='', kind='image',
                    media_type=row['media_type'], source_type=row['source_type'], source=row['source'],
                    license=row['license'], license_url=row.get('license_url',''), credit=row['credit'],
                    actual_brand=row['actual_brand'], actual_mpn=row['actual_mpn'], actual_version=row['actual_version'],
                    photo_verified=True, verified=True, is_illustration=False,
                    alt_zh=row['caption'], alt_ru=row['caption_ru']), path, photo_signature, proof_path, proof_signature

    def _load(self):
        self.public_files = {}
        self.links = defaultdict(list)
        self.tech = defaultdict(list)
        if self.enterprise:
            entries = self._read(self.manifests[4], list)
            valid = [r for r in entries if isinstance(r, dict) and isinstance(r.get('link'), dict)
                     and isinstance(r.get('photo'), dict) and filled(r, ('original_sha256', 'original_file', 'capture_id'))
                     and filled(r['photo'], ('original_url','sha256')) and filled(r['link'], ('sku','sha256'))]
            def identities(r):
                return (r['link']['sku'], r['original_sha256'], r['capture_id'], r['photo']['original_url'], r['photo']['sha256'])
            counts = [Counter(v) for v in zip(*(identities(r) for r in valid))]
            approved = [r for r in valid if all(c[k] == 1 for c,k in zip(counts, identities(r)))
                        and r['photo']['sha256'] == r['link']['sha256']
                        and r['photo'].get('original_sha256') == r['original_sha256']
                        and self._file(r['original_file'], 'originals', r['original_sha256'])]
            photo_rows = [r['photo'] for r in approved]
            groups = [(scope, [r['link'] for r in approved if r['link'].get('scope') == scope]) for scope in ('sku','reference')]
            # Explicitly reviewed part-type references may be shared across SKUs.
            # Keep the legacy exact/individual registry and its evidence checks intact.
            shared = self._read(self.manifests[5], dict)
            type_photos = {}
            for row in shared.get('types', []):
                if (isinstance(row, dict) and filled(row, ('type_id','original_file','original_sha256'))
                    and isinstance(row.get('photo'), dict)
                    and row['photo'].get('original_sha256') == row['original_sha256']
                    and self._file(row['original_file'], 'originals', row['original_sha256'])):
                    type_photos[row['type_id']] = row['photo']
            photo_rows += list(type_photos.values())
            assignments = shared.get('assignments', [])
            sku_counts = Counter(r.get('sku') for r in assignments if isinstance(r, dict))
            groups.append(('reference', [r for r in assignments if isinstance(r, dict)
                and sku_counts[r.get('sku')] == 1 and r.get('shared_type_id') in type_photos
                and r.get('sha256') == type_photos[r['shared_type_id']]['sha256']
                and r.get('reference_kind') == 'same_type']))
        else:
            photo_rows = self._read(self.manifests[0], list)
            groups = [(scope,self._read(path,list)) for path,scope in zip(self.manifests[1:3],('sku','reference'))]
        photos = {}
        for row in photo_rows:
            if isinstance(row, dict):
                if row.get('sha256') in photos:
                    continue
                item = self._photograph(row)
                if item:
                    item[0].update(original_sha256=row.get('original_sha256'), known_number=row.get('known_number'))
                    photos[item[0]['hash']] = item
        for scope, rows in groups:
            for row in rows:
                if not isinstance(row, dict) or not filled(row, ('sha256', 'sku', 'brand', 'mpn', 'target_version_sha256', 'version_review', 'reviewed_at')):
                    continue
                if row.get('scope') != scope or row.get('reviewed') is not True or row['sha256'] not in photos:
                    continue
                photo, file, file_signature, proof_path, proof_signature = photos[row['sha256']]
                if scope == 'sku':
                    if row.get('actual_version') != photo['actual_version'] or (row['brand'], row['mpn']) != (photo['actual_brand'], photo['actual_mpn']):
                        continue
                else:
                    if not filled(row, ('difference_zh','difference_ru')) or not isinstance(row.get('comparison'), dict) or not filled(row['comparison'], REVIEW_FIELDS):
                        continue
                key = (row['sku'], row['brand'], row['mpn'])
                self.links[key].append((row['target_version_sha256'], dict(photo, scope=scope, reference_kind=row.get('reference_kind','similar') if scope=='reference' else None, difference_zh=row.get('difference_zh',''),
                                            difference_ru=row.get('difference_ru',''),shared_type_id=row.get('shared_type_id'))))
                self.public_files[photo['url']] = (file, file_signature, proof_path, proof_signature)
        for row in self._read(self.manifests[3], list):
            if not isinstance(row, dict) or row.get('scope') != 'sku' or row.get('media_type') not in TECH_TYPES:
                continue
            if not filled(row, ('brand', 'mpn', 'source', 'sha256', 'caption', 'caption_ru', 'license')):
                continue
            if (row.get('license_status') == 'approved' and row.get('source_type') in PHOTO_SOURCES | {'project_drawing'}
                and row.get('identity_status') in {'verified_item_dimensions','visually_verified_exact_product'}
                and self._file(row.get('rights_evidence_file'), 'rights') and self._file(row.get('file'), 'images', row['sha256'])):
                self.tech[row['brand'], row['mpn']].append(row)

    def _refresh(self):
        revision = tuple(signature(p) for p in self.manifests)
        changed = revision != self.revision
        if changed:
            self._load()
            self.revision = revision
            self.generation += 1
            self.base = None

    def asset_path(self, url):
        with self.lock:
            self._refresh()
            item = self.public_files.get(url)
            return item[0] if item and signature(item[0]) == item[1] and signature(item[2]) == item[3] else None

    def _attach(self, original):
        p = dict(original)
        sku, brand, mpn = p['sku'], p['brand'], p.get('manufacturer_part_number')
        docs = []
        for row in self.tech.get((brand, mpn), ()):
            try:
                for m in self.media(p, [row]):
                    docs.append(dict(m, media_type=row['media_type'], scope='technical', is_illustration=True,
                                     alt={'zh':row['caption'], 'ru':row['caption_ru']}))
            except (OSError, ValueError, RuntimeError, CatalogError) as e:
                logger.warning('technical document unavailable: %s %s', sku, type(e).__name__)
        # File identity, order and selected captions belong to the particular target SKU.
        seen = set()
        images = []
        identity = (sku, brand, mpn)
        approved = list(self.links.get(identity, ()))
        current_version = version_key(p) if approved else None
        photo_order = {'product_photo':0, 'detail_photo':1, 'packaging_photo':2}
        for target_version, m in sorted(approved, key=lambda v:(v[1]['scope']!='sku', bool(v[1].get('shared_type_id')),photo_order[v[1]['media_type']])):
            if target_version != current_version or m['hash'] in seen:
                continue
            seen.add(m['hash'])
            role = 'main' if not images else 'detail'
            images.append(dict(m, role=role, view_type=role, sort_order=len(images), alt={'zh':m['alt_zh'], 'ru':m['alt_ru']}))
        p.update(media=images, images=images, image_fallbacks=images, main_image=images[0] if images else None,
                 technical_documents=docs, _pim_published=True)
        scope = images[0]['scope'] if images else None
        p['gallery_match'] = dict(status=scope or 'missing', brand=brand, manufacturer_part_number=mpn, primary_scope=scope,
                                  exact_appearance_count=sum(m['scope']=='sku' for m in images),
                                  reference_count=sum(m['scope']=='reference' for m in images),
                                  technical_count=len(docs), image_count=len(images), matching_rule='full_identity_and_version_then_reviewed_reference')
        p['content_status'] = dict(missing_media=not images, placeholder=False)
        return p

    def apply(self, snapshot):
        with self.lock:
            self._refresh()
            if snapshot is not self.base:
                self.result = dict(snapshot, products=[self._attach(p) for p in snapshot['products']])
                self.base = snapshot
            return self.result

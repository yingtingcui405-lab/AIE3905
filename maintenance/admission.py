"""Current category admission rules; extracted from the verified publisher, without historical stages."""
import hashlib,json,re,uuid
from pathlib import Path
from urllib.parse import urlparse
from common import DATA_ROOT as BASE,ROOT
POLICY='GDSTAR-WEB-20261121'
REQUIRED_BY_CATEGORY=json.loads((ROOT/'maintenance/category-rules.json').read_text())
if not __debug__:raise RuntimeError('Admission checks require normal Python; do not use python -O')

def validate(products):
    expected_sources={}
    identities=set(); skus=set();ids=set();gtins=set()
    for p in products:
        key=(p['brand'],p['normalized_mpn'])
        assert key not in identities and p['sku'] not in skus and p['product_id'] not in ids,('duplicate',key)
        identities.add(key);skus.add(p['sku']);ids.add(p['product_id']);uuid.UUID(p['product_id'])
        assert p['eligible_for_admission'] and p['quality_status']=='admitted_category_required_fields_v1' and p['quality_policy']==POLICY
        assert p['part_class'] in ('Genuine OE Part','Aftermarket Branded Part')
        assert all(p.get(k) is None for k in ['stock','purchase_cost','price'])
        assert all(p['localized_names'].get(k) for k in ['zh','ru'])
        for k in ['brand','mpn','name','category']:assert p.get(k) and p['field_sources'].get(k),(p['sku'],k)
        floor=set(REQUIRED_BY_CATEGORY[p['category']].split())
        assert floor<=set(p['category_required_fields']),('category policy',key,floor-set(p['category_required_fields']))
        assert all(p['specifications'].get(k) not in ('',None) for k in p['category_required_fields']),(p['sku'],'necessary spec')
        if p['category']=='Engine Oil':assert p['specifications'].get('formulation') or p['specifications'].get('manufacturer_approval')
        if p['category']=='Brake Disc':assert p['specifications'].get('axle') or all(f.get('position') for f in p['fitments'])
        if p['part_class']=='Genuine OE Part':assert not p['oe_references'],'Use the original order number'
        assert all(c['reference_type']!='OE Cross-reference' and c.get('source') for c in p['cross_references'])
        assert p['fitments'] and p['sources'] and p['inquiry_unit']['basis']=='project_configuration'
        if p.get('gtin'):
            g=p['gtin'];assert g.isdigit() and len(g) in (8,12,13,14) and sum(int(c)*(3 if i%2 else 1) for i,c in enumerate(reversed(g)))%10==0,(key,g)
            assert g not in gtins,('Shared GTIN requires product/packaging review',key,g)
            gtins.add(g)
        for r in p['oe_references']:
            assert r['reference_type']=='OE Cross-reference' and r['source'] and r['oe_number'] and r['vehicle_manufacturer'],(key,r)
            assert r['vehicle_manufacturer'].upper() not in {'ELRING','MAHLE','BOSCH','NGK','DENSO'}
        for f in p['fitments']:
            v=f['vehicle'];assert v['make'] and v['model'] and v['vehicle_id'] and f['source']
            for k in ['year_from','year_to']:assert f.get(k) is None or 1900<=f[k]<=2100,(key,k,f.get(k))
            assert not (f.get('year_from') and f.get('year_to') and f['year_from']>f['year_to'])
            if f.get('fitment_basis')=='manufacturer_approval':assert f['fitment_status']=='unknown' and f['requires_restriction_review']
        evidence=[*p['sources'],*p['field_sources'].values(),*(f['source'] for f in p['fitments']),*(r['source'] for r in p['oe_references']),*(r['source'] for r in p['cross_references'])]
        evidence.extend(r['source'] for r in p.get('lifecycle_relations',[]) if r.get('source'))
        evidence.extend(r['additional_source'] for r in p['oe_references'] if r.get('additional_source'))
        for media in p['media_candidates']:
            assert media['brand']==key[0] and media['normalized_mpn']==key[1] and media['use_status']=='research_only_no_publication'
            if media.get('file'):
                assert len(media['sha256'])==64 and expected_sources.setdefault(media['file'],media['sha256'])==media['sha256']
        for e in evidence:
            if isinstance(e,list):entries=e
            else:entries=[e]
            for s in entries:
                assert s.get('file') and s.get('sha256') and urlparse(s['url']).scheme in ('http','https'),(key,s)
                assert expected_sources.setdefault(s['file'],s['sha256'])==s['sha256'],s['file']
    for rel,sha in expected_sources.items():
        path=(BASE/rel).resolve()
        assert path.is_relative_to(BASE) and path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest()==sha,rel
    return expected_sources

def check_products(products,check_sources=True):
    if not isinstance(products,list) or not products:raise ValueError('A full, nonempty target manifest is required')
    if check_sources:
        sources=validate(products)
    else:
        # Structural checks are not a substitute for source hashes. Only used in negative tests.
        sources={}
    for p in products:
        if p['identity_status']!='verified_official_document':raise ValueError((p['sku'],'unverified identity'))
        if p['normalized_mpn']!=re.sub('[^A-Z0-9]','',p['mpn'].upper()):raise ValueError((p['sku'],'normalized identity'))
        if p.get('public_commercial_publish') is True:raise ValueError((p['sku'],'inquiry-only catalogue'))
        if not all(p['inquiry_unit'].get(l) and p['application_coverage'].get(l) for l in ('zh','ru')):raise ValueError((p['sku'],'missing localized unit or coverage'))
        for k,v in p['specifications'].items():
            d=p['spec_details'][k]
            if d['value']!=v or d['source']!=p['field_sources']['specifications.'+k]:raise ValueError((p['sku'],k,'spec provenance disagreement'))
        for f in p['fitments']:
            if f.get('production_from') and f.get('production_to') and f['production_from']>f['production_to']:raise ValueError((p['sku'],'reversed production range'))
            if f.get('vin_confirmed'):raise ValueError((p['sku'],'unsubstantiated VIN confirmation'))
    return sources

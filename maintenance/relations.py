"""Preserve SKU, website ID and exact previous revision on every update."""
from common import digest

def lean(p):
    s=p['sources'][0];url=s['url'].split('#')[0]+('#page='+str(s['page']) if s.get('page') else '')
    return {k:p[k] for k in ['sku','brand','mpn','name','category','gtin','source_version','rights_status','product_id','quality_status','quality_policy','part_class','verified_at','lifecycle_status','business_scope']}|dict(hash=digest(p),source_url=url,source_url_variants=list(dict.fromkeys([url,s['url']])))

def journal_rows(old,products,withdrawals):
    listed={r['sku']:r for r in old}
    target={r['sku'] for r in products}
    assert not (target & set(withdrawals)) and set(listed)-target<=set(withdrawals),'Omission cannot withdraw a product'
    rows=[]
    for p in products:
        previous=listed.get(p['sku'])
        if previous:assert (p['brand'],p['mpn'],p['product_id'])==(previous['brand'],previous['mpn'],previous['product_id'])
        prior={} if not previous else dict(item_name=previous['name'],item_group=previous['category'],custom_gtin=previous['gtin'],custom_catalog_published=1,disabled=0,
              custom_part_class=previous['part_class'],custom_quality_status=previous['quality_status'],custom_quality_policy=previous['quality_policy'],
              is_sales_item=0 if previous.get('inquiry_unit') else 1,stock_uom=previous.get('inquiry_unit',{}).get('code','Nos'))
        rows.append(lean(p)|dict(inquiry_unit=p['inquiry_unit']['code'],previous_hash=digest(previous) if previous else None,prior_fields=prior))
    for sku,d in withdrawals.items():
        if sku in listed:rows.append(dict(d,explicit_withdraw=True,reasons=[d['reason']]))
    return rows

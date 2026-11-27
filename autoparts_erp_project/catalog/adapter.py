"""REST-only source adapters and canonical mapping. No Docker or operational DB access."""
import collections, copy, datetime as dt, decimal, json, logging, pathlib, time, urllib.error, urllib.parse, urllib.request, uuid
from typing import Protocol
from zoneinfo import ZoneInfo

LOG=logging.getLogger('catalog.sync')
def now():return dt.datetime.now(dt.timezone.utc).isoformat()
def money(value):return str(decimal.Decimal(str(value)).quantize(decimal.Decimal('.01'),rounding=decimal.ROUND_HALF_UP))
def number(value):return float(decimal.Decimal(str(value or 0)))
def safe_json(value,default):
    try:return json.loads(value) if value else default
    except (TypeError,ValueError):return default
def slug(value):return '-'.join(value.lower().split())
def source_time(value):
    # Source audit records naive Frappe timestamps separately; public time is observation time.
    return str(value or '')

class SourceUnavailable(Exception):pass
class NoCrossOriginRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        old=urllib.parse.urlsplit(req.full_url);new=urllib.parse.urlsplit(newurl)
        if (old.scheme,old.hostname,old.port)!=(new.scheme,new.hostname,new.port):raise SourceUnavailable('Cross-origin redirect rejected')
        return super().redirect_request(req,fp,code,msg,headers,newurl)

class ERPAdapter(Protocol):
    def refresh(self,previous:dict|None,full:bool)->dict:...

class ERPNextAdapter:
    def __init__(self,config,credential_file):
        self.config=config;self.base=config['erp_url'].rstrip('/')
        parsed=urllib.parse.urlsplit(self.base)
        if parsed.scheme not in {'http','https'} or parsed.username or parsed.password or parsed.query or parsed.fragment:raise ValueError('Invalid ERP URL')
        if parsed.scheme!='https' and parsed.hostname not in {'localhost','127.0.0.1'}:raise ValueError('Remote ERP requires HTTPS')
        path=pathlib.Path(credential_file)
        if path.stat().st_mode&0o077:raise ValueError('Credential file must not be accessible to group/other')
        credentials=json.loads(path.read_text());self._authorization='token '+credentials['api_key']+':'+credentials['api_secret']
        self.opener=urllib.request.build_opener(NoCrossOriginRedirect())
        self.request_count=0
    def request(self,path,parameters=None,method='GET',body=None):
        if method!='GET':raise ValueError('Adapter is read-only')
        url=self.base+path+('?' + urllib.parse.urlencode(parameters) if parameters else '')
        for attempt in range(self.config['retry_count']+1):
            began=time.monotonic();self.request_count+=1
            try:
                request=urllib.request.Request(url,headers={'Authorization':self._authorization,'Accept':'application/json'},method='GET')
                with self.opener.open(request,timeout=self.config['request_timeout_seconds']) as response:data=json.load(response)
                LOG.info('erp_read path=%s status=200 duration_ms=%d',path,int((time.monotonic()-began)*1000));return data
            except urllib.error.HTTPError as error:
                LOG.warning('erp_read path=%s status=%s attempt=%s',path,error.code,attempt)
                if error.code<500 and error.code!=429:raise SourceUnavailable('ERP permission or request rejected') from None
            except (OSError,ValueError,SourceUnavailable):LOG.warning('erp_read path=%s status=unavailable attempt=%s',path,attempt)
            if attempt<self.config['retry_count']:time.sleep(.15*2**attempt)
        raise SourceUnavailable('ERP unavailable')
    def records(self,doctype,fields,filters=None):
        result=[];last='';seen=set()
        while True:
            conditions=list(filters or [])+([['name','>',last]] if last else [])
            rows=self.request('/api/resource/'+urllib.parse.quote(doctype,safe=''),{
                'fields':json.dumps(list(dict.fromkeys(['name',*fields]))),'filters':json.dumps(conditions),
                'order_by':'name asc','limit_page_length':self.config['page_size']})['data']
            if not rows:break
            for row in rows:
                if row['name'] in seen:raise SourceUnavailable('ERP pagination repeated a record')
                seen.add(row['name']);result.append(row)
            if len(result)>50000:raise SourceUnavailable('Source exceeds configured bounded read')
            last=rows[-1]['name']
            if len(rows)<self.config['page_size']:break
        return result
    def refresh(self,previous=None,full=True):
        c=self.config;began=time.monotonic()
        states=self.records('Item',['custom_catalog_id','custom_catalog_published','disabled','is_sales_item','is_stock_item','modified'])
        known={r['name'] for r in previous.get('raw',{}).get('items',[])} if previous else set()
        if any(r['name'] not in known for r in states):full=True
        if full or not previous:
            raw={
                'items':self.records('Item',['item_code','item_name','item_group','brand','stock_uom','custom_catalog_id','custom_catalog_published','disabled','is_sales_item','is_stock_item','modified']),
                'brands':self.records('Brand',['name']),
                'groups':self.records('Item Group',['name','parent_item_group','is_group']),
                'warehouses':self.records('Warehouse',['name','disabled','is_group','company'],[['name','in',c['warehouses']]]),
                'enrichment':self.records('AP Catalog Product',['item','external_id','manufacturer','mpn','name_zh','name_ru','description_zh','description_ru','specifications_json','dimensions_json','condition','package_quantity','weight_kg','packaging','warranty_zh','warranty_ru','returns_zh','returns_ru','source_type','minimum_order_quantity','order_multiple','modified']),
                'oe':self.records('AP OE Reference',['item','oe_number','normalized_number','vehicle_manufacturer','reference_type','source_type','verification_status']),
                'vehicles':self.records('AP Vehicle',['external_id','make','model','year_from','year_to','engine','generation','trim','transmission','region','source_type']),
                'fitments':self.records('AP Fitment',['item','vehicle','position','qualifiers','fitment_status','year_from','year_to','source_type']),
                'interchanges':self.records('AP Cross Reference',['item','alternative_item','relation_type','interchange_status','notes','source_type']),
                'media':self.records('AP Catalog Media',['item','url','alt_zh','alt_ru','view_type','sort_order','source_type','is_illustration'])
            }
        else:raw=copy.deepcopy(previous['raw'])
        raw['states']=states
        raw['prices']=self.records('Item Price',['item_code','price_list','price_list_rate','currency','uom','valid_from','valid_upto','selling','buying','supplier','customer','modified'],[['price_list','=',c['price_list']]])
        raw['bins']=self.records('Bin',['item_code','warehouse','actual_qty','reserved_qty','reserved_stock','ordered_qty','reserved_qty_for_production','reserved_qty_for_sub_contract','reserved_qty_for_production_plan','modified'],[['warehouse','in',c['warehouses']]])
        stamp=now();products=canonical_products(raw,c,stamp)
        result={'products':products,'vehicles':[canonical_vehicle(x) for x in raw['vehicles']], 'raw':raw,'synced_at':stamp,
            'full_synced_at':stamp if full or not previous else previous['full_synced_at'],'source':'erpnext','source_requests':self.request_count}
        LOG.info('sync_success products=%s full=%s duration_ms=%d',len(products),full,int((time.monotonic()-began)*1000));return result

def canonical_vehicle(row):
    return {k:row.get(k) for k in ['make','model','year_from','year_to','engine','generation','trim','transmission','region','source_type']}|{'vehicle_id':row['external_id']}
def canonical_products(raw,config,stamp):
    by_item={x['item']:x for x in raw['enrichment']};states={x['name']:x for x in raw['states']}
    itemids={x['name']:x.get('custom_catalog_id') for x in raw['items']}
    vehicles={x['name']:canonical_vehicle(x) for x in raw['vehicles']}
    oe=collections.defaultdict(list);media=collections.defaultdict(list);fits=collections.defaultdict(list);relations=collections.defaultdict(list);bins=collections.defaultdict(list);prices=collections.defaultdict(list)
    for row in raw['oe']:oe[row['item']].append({k:row.get(k) for k in ['oe_number','normalized_number','vehicle_manufacturer','reference_type','source_type','verification_status']})
    for row in raw['media']:
        url=row.get('url','')
        # Only known hosted assets enter the public surface, never arbitrary file or credential URLs.
        if not url.startswith('/assets/catalog/') or '..' in url or '?' in url:continue
        media[row['item']].append({'url':url,'alt':{'zh':row['alt_zh'],'ru':row['alt_ru']},'view_type':row['view_type'],'sort_order':row['sort_order'],'is_illustration':bool(row['is_illustration']),'source_type':row['source_type']})
    for row in raw['fitments']:
        vehicle=vehicles.get(row['vehicle'])
        if vehicle:fits[row['item']].append({'vehicle':vehicle,**{k:row.get(k) for k in ['position','qualifiers','fitment_status','year_from','year_to','source_type']}})
    for row in raw['interchanges']:
        related=itemids.get(row['alternative_item'])
        if related:relations[row['item']].append({'related_product_id':related,**{k:row.get(k) for k in ['relation_type','interchange_status','notes','source_type']}})
    allowed={x['name'] for x in raw['warehouses'] if not x['disabled'] and not x['is_group']} & set(config['warehouses'])
    for row in raw['bins']:
        if row['warehouse'] in allowed:bins[row['item_code']].append(row)
    today=dt.datetime.now(ZoneInfo('Asia/Shanghai')).date().isoformat()
    for row in raw['prices']:
        if row['price_list']!=config['price_list'] or row.get('supplier') or row.get('customer') or row.get('buying') or not row.get('selling'):continue
        if row['currency']!=config['currency'] or decimal.Decimal(str(row['price_list_rate']))<=0:continue
        if row.get('valid_from') and row['valid_from']>today or row.get('valid_upto') and row['valid_upto']<today:continue
        prices[row['item_code']].append(row)
    result=[]
    for item in raw['items']:
        sku=item['name'];ext=by_item.get(sku);state=states.get(sku)
        if not state:continue
        p_id=item.get('custom_catalog_id') or str(uuid.uuid5(uuid.UUID('4ad8c2dc-3247-4bcd-a596-59fcd5f552af'),'product:'+sku))
        if ext and ext['external_id']!=p_id:raise SourceUnavailable('Stable product identity mismatch')
        ext=ext or {}
        matches=sorted([p for p in prices[sku] if p['uom'] in [None,'',item['stock_uom']]],key=lambda p:(p.get('valid_from') or '',p['modified'],p['name']),reverse=True)
        price={'amount':money(matches[0]['price_list_rate']),'currency':config['currency'],'price_list':config['price_list'],'updated_at':stamp} if matches else None
        stock=bins[sku];physical=sum(number(x['actual_qty']) for x in stock);reserved=sum(max(0,number(x['reserved_qty'])) for x in stock)
        other=sum(max(0,number(x[k])) for x in stock for k in ['reserved_qty_for_production','reserved_qty_for_sub_contract','reserved_qty_for_production_plan'])
        sre=sum(max(0,number(x['reserved_stock'])) for x in stock)
        known_stock=bool(state['is_stock_item']) and len(allowed)==len(config['warehouses']) and sre==0
        # Clamp per warehouse; negative or reserved stock at one warehouse cannot be sold from another.
        available=sum(max(0,number(x['actual_qty'])-max(0,number(x['reserved_qty']))-sum(max(0,number(x[k])) for k in ['reserved_qty_for_production','reserved_qty_for_sub_contract','reserved_qty_for_production_plan'])) for x in stock) if known_stock else None
        images=sorted(media[sku],key=lambda x:(x['sort_order'],x['url']))
        result.append({'product_id':p_id,'sku':sku,'name':item['item_name'],'names':{'zh':ext.get('name_zh'),'ru':ext.get('name_ru')},
            'brand':item.get('brand') or 'Unknown','brand_image':'/assets/catalog/brand-demo.svg','manufacturer':ext.get('manufacturer'),
            'manufacturer_part_number':ext.get('mpn'),'category_id':slug(item['item_group']),'category_name':item['item_group'],
            'description':{'zh':ext.get('description_zh'),'ru':ext.get('description_ru')},'specifications':safe_json(ext.get('specifications_json'),{}),
            'condition':ext.get('condition') or None,'uom':item['stock_uom'],'package_quantity':number(ext.get('package_quantity')) or None,
            'status':'disabled' if state['disabled'] else 'active','is_published':bool(state['custom_catalog_published'] and item.get('item_name') and item.get('stock_uom')),
            'can_sell':bool(state['is_sales_item'] and not state['disabled']),'oe_references':oe[sku],'fitments':fits[sku],'interchanges':relations[sku],
            'images':images,'main_image':images[0] if images else None,'price':price,
            'availability':{'quantity_available':available,'stock_status':'unknown' if available is None else 'in_stock' if available>0 else 'out_of_stock','estimated_availability':None,'updated_at':stamp},
            'dimensions':safe_json(ext.get('dimensions_json'),{}),'weight_kg':number(ext.get('weight_kg')) or None,'packaging':ext.get('packaging'),
            'warranty':{'zh':ext.get('warranty_zh'),'ru':ext.get('warranty_ru')},'returns_policy':{'zh':ext.get('returns_zh'),'ru':ext.get('returns_ru')},
            'order_rules':{'minimum_order_quantity':int(ext.get('minimum_order_quantity') or 1),'order_multiple':int(ext.get('order_multiple') or 1)},
            'product_type':{'Brake System':'brake-pads','Engine Parts':'gaskets','Filters':'oil-filter','Electrical Parts':'ignition-coil','Suspension Parts':'shock-absorber','Transmission Parts':'cv-joint','Cooling System':'water-pump','Body Parts':'mirror'}.get(item['item_group'],'other'),
            'source_type':ext.get('source_type') or 'unknown','updated_at':stamp,'source_modified':max(str(state.get('modified') or ''),str(ext.get('modified') or '')),
            '_inventory':{'actual_qty':physical,'reserved_qty':reserved,'other_reserved_qty':other,'reserved_stock':sre,'ordered_qty':sum(number(x['ordered_qty']) for x in stock),'warehouses':stock},'_source_key':sku})
    return result

class EnterpriseERPAdapter:
    """Configurable HTTP adapter; fixture uses the same contract as a future enterprise bridge.
    Mapping translates vendor records; no ERPNext field names reach the frontend.
    """
    def __init__(self,base_url,mapping,timeout=2,enrichment=None):
        self.base=base_url.rstrip('/');self.mapping=mapping;self.timeout=timeout;self.enrichment=enrichment
        parsed=urllib.parse.urlsplit(self.base)
        if parsed.scheme not in {'http','https'} or parsed.username or parsed.password or parsed.query or parsed.fragment:raise ValueError('Invalid enterprise URL')
        if parsed.scheme!='https' and parsed.hostname not in {'localhost','127.0.0.1'}:raise ValueError('Remote enterprise API requires HTTPS')
        self.opener=urllib.request.build_opener(NoCrossOriginRedirect())
    def get(self,path):
        try:
            with self.opener.open(self.base+path,timeout=self.timeout) as response:return json.load(response)
        except (OSError,ValueError):raise SourceUnavailable('Enterprise source unavailable') from None
    def refresh(self,previous=None,full=True):
        records=[];cursor='';seen=set()
        for _ in range(1000):
            page=self.get('/v1/products?'+urllib.parse.urlencode({'cursor':cursor,'limit':200}))
            records.extend(page['records']);cursor=page.get('next_cursor')
            if not cursor:break
            if cursor in seen:raise SourceUnavailable('Enterprise repeated cursor')
            seen.add(cursor)
        else:raise SourceUnavailable('Enterprise pagination bound exceeded')
        products=[];stamp=now()
        for row in records:
            mapped={canonical:row.get(source) for canonical,source in self.mapping.items()}
            # Extension object is explicitly part of the configured integration contract.
            attributes=copy.deepcopy(row.get('catalog_attributes',{}))
            if set(attributes)&set(mapped):raise SourceUnavailable('Conflicting enterprise field mapping')
            mapped.update(attributes)
            if self.enrichment:mapped.update(self.enrichment.get(mapped['product_id']))
            defaults={'names':{},'description':{},'specifications':{},'dimensions':{},'warranty':{},'returns_policy':{},'images':[],'oe_references':[],'fitments':[],'interchanges':[], 'main_image':None,'price':None,'source_type':'unknown','is_published':False,'can_sell':False,'status':'disabled','brand':'Unknown','category_id':'uncategorized','category_name':'Uncategorized','uom':'Unit','updated_at':stamp,'source_modified':'','order_rules':{'minimum_order_quantity':1,'order_multiple':1},'product_type':'other','availability':{'quantity_available':None,'stock_status':'unknown','estimated_availability':None,'updated_at':stamp}}
            for key,value in defaults.items():
                if key not in mapped or mapped[key] is None:mapped[key]=value
            products.append(mapped)
        vehicles=self.get('/v1/vehicles')['records']
        return {'products':products,'vehicles':vehicles,'raw':{},'synced_at':stamp,'full_synced_at':stamp,'source':'enterprise'}

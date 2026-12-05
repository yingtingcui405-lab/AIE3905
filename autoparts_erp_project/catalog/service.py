import collections, copy, datetime as dt, decimal, logging, math, re, threading, time, unicodedata, uuid
from adapter import SourceUnavailable,now

class CatalogError(Exception):
    def __init__(self,status,code,message):self.status=status;self.code=code;self.message=message
def normalized(value):return ''.join(c for c in unicodedata.normalize('NFKC',str(value)).upper() if c.isascii() and c.isalnum())
def age(value):return (dt.datetime.now(dt.timezone.utc)-dt.datetime.fromisoformat(value)).total_seconds()
ALLOWED={'q','brand','category','make','model','year','engine','vehicle_id','fitment_status','in_stock','price_min','price_max','sort','page','page_size','condition','position','has_alternatives','stock_status','product_type'}
SPEC_KEYS={'material','pieces','axle','thread','filter_type','voltage_v','pins','connector','type','mount','outer_splines','inner_splines','housing','impeller_blades','side','adjustment','heated','diameter_mm'}
VEHICLE_KEYS=['vehicle_id','make','model','year_from','year_to','engine','generation','trim','transmission','region','source_type']

def browse_order(items):
    """Stable category rotation over the full result set, before pagination."""
    priority=['oil-filter-element','brake-disc','spark-plug','engine-air-filter',
              'lambda-sensor','genuine-body-trim','accessory-drive-belt','cabin-air-filter',
              'genuine-bmw-headlamp-unit','genuine-bmw-grille','engine-oil','glow-plug',
              'starter','genuine-o-ring-seal','defender-floor-mat-kit']
    buckets=collections.defaultdict(collections.deque)
    for pair in sorted(items,key=lambda x:(x[0]['name'].casefold(),x[0]['product_id'])):
        buckets[pair[0]['category_id']].append(pair)
    keys=sorted(buckets,key=lambda k:(priority.index(k) if k in priority else len(priority),k))
    ordered=[]
    while keys:
        for key in keys:ordered.append(buckets[key].popleft())
        keys=[key for key in keys if buckets[key]]
    return ordered

def validate_product(product):
    """Reject ambiguous money/stock/publication instead of publishing malformed vendor data."""
    uuid.UUID(product['product_id'])
    if not all(isinstance(product.get(k),str) and product[k] for k in ['sku','name','brand','category_id','category_name','uom']):raise SourceUnavailable('Missing canonical identity')
    if any(type(product.get(key)) is not bool for key in ['is_published','can_sell']):raise SourceUnavailable('Publication flags must be booleans')
    if product.get('status') not in {'active','disabled'}:raise SourceUnavailable('Unknown product status')
    for key in ['names','description','specifications','dimensions','warranty','returns_policy']:
        if not isinstance(product.get(key,{}),dict):raise SourceUnavailable('Invalid canonical object')
    for key in ['oe_references','fitments','images','interchanges']:
        if not isinstance(product.get(key,[]),list):raise SourceUnavailable('Invalid canonical relation')
    price=product.get('price')
    if price is not None:
        amount=price.get('amount')
        if not isinstance(amount,str) or not re.fullmatch(r'\d+\.\d{2}',amount) or decimal.Decimal(amount)<=0:raise SourceUnavailable('Invalid decimal money')
        if not isinstance(price.get('currency'),str) or not re.fullmatch('[A-Z]{3}',price['currency']):raise SourceUnavailable('Invalid currency')
    stock=product['availability'];qty=stock['quantity_available']
    if qty is not None and (type(qty) not in {int,float} or not math.isfinite(qty) or qty<0):raise SourceUnavailable('Invalid stock quantity')
    expected='unknown' if qty is None else 'in_stock' if qty>0 else 'out_of_stock'
    if stock.get('stock_status')!=expected:raise SourceUnavailable('Conflicting stock status')

def validate_query(query):
    if set(query)-ALLOWED:raise CatalogError(400,'INVALID_PARAMETER','Unsupported query parameter')
    if any(not isinstance(v,str) or len(v)>160 for v in query.values()):raise CatalogError(400,'INVALID_PARAMETER','Query value too long')
    q=dict(query)
    for key,default,lo,hi in [('page',1,1,100000),('page_size',12,1,60),('year',None,1950,2100)]:
        try:value=int(q[key]) if q.get(key) else default
        except ValueError:raise CatalogError(400,'INVALID_PARAMETER',key+' must be an integer') from None
        if value is not None and not lo<=value<=hi:raise CatalogError(400,'INVALID_PARAMETER',key+' out of range')
        q[key]=value
    for key in ['price_min','price_max']:
        try:value=decimal.Decimal(q[key]) if q.get(key) else None
        except decimal.InvalidOperation:raise CatalogError(400,'INVALID_PARAMETER','Invalid price') from None
        if value is not None and (not value.is_finite() or not 0<=value<=1000000000):raise CatalogError(400,'INVALID_PARAMETER','Invalid price')
        q[key]=value
    if q['price_min'] is not None and q['price_max'] is not None and q['price_min']>q['price_max']:raise CatalogError(400,'INVALID_PARAMETER','Invalid price range')
    if q.get('in_stock','') not in {'','1','0','true','false'}:raise CatalogError(400,'INVALID_PARAMETER','Invalid stock filter')
    q['sort']=q.get('sort') or 'name_asc'
    if q['sort'] not in {'name_asc','price_asc','price_desc','updated_desc','brand_asc','stock_desc','relevance'}:raise CatalogError(400,'INVALID_PARAMETER','Invalid sort')
    if q.get('fitment_status','') not in {'','confirmed','not_compatible','unknown','all'}:raise CatalogError(400,'INVALID_PARAMETER','Invalid fitment status')
    if q.get('stock_status','') not in {'','in_stock','out_of_stock','unknown'}:raise CatalogError(400,'INVALID_PARAMETER','Invalid stock status')
    if q.get('condition','') not in {'','new','remanufactured'}:raise CatalogError(400,'INVALID_PARAMETER','Invalid condition')
    if q.get('has_alternatives','') not in {'','true','false','1','0'}:raise CatalogError(400,'INVALID_PARAMETER','Invalid alternative filter')
    return q

def within_catalogue_year(row, year):
    start,end=row.get('year_from'),row.get('year_to')
    return (start is not None or end is not None) and (start is None or start<=year) and (end is None or year<=end)

def fitment(product,query,vehicles):
    selected={k:query.get(k) for k in ['make','model','year','engine']}
    if query.get('vehicle_id'):
        v=next((v for v in vehicles if v['vehicle_id']==query['vehicle_id']),None)
        if not v:raise CatalogError(400,'UNKNOWN_VEHICLE','Unknown vehicle')
        for k in ['make','model','engine']:
            if selected[k] and selected[k]!=v[k]:raise CatalogError(400,'INVALID_PARAMETER','Vehicle conditions conflict')
            selected[k]=v[k]
    base={'status':'unknown','qualifiers':[],'positions':[],'source_type':'synthetic' if product.get('source_type')=='synthetic' else 'unknown'}
    if not all(selected[k] for k in ('make','model','year')):return base
    rows=[r for r in product.get('fitments',[]) if r['vehicle']['make']==selected['make'] and r['vehicle']['model']==selected['model'] and (not r['vehicle'].get('engine') or r['vehicle']['engine']==selected['engine'])]
    matching=[r for r in rows if within_catalogue_year(r,selected['year']) and within_catalogue_year(r['vehicle'],selected['year'])]
    if matching:
        # A year-only selection cannot resolve a manufacturer's month boundary.
        def full_year(r):
            start=r.get('production_from');end=r.get('production_to');year=selected['year']
            return not ((start and int(start[:4])==year and start[5:7]!='01') or (end and int(end[:4])==year and end[5:7]!='12'))
        resolved=[r for r in matching if full_year(r)]
        if not resolved:
            return base|{'catalogue_match':True,'qualifiers':['Manufacturer application has a production-month boundary; verify build month and VIN.']+list(dict.fromkeys(r['qualifiers'] for r in matching if r.get('qualifiers'))),'source_type':product.get('source_type','unknown')}
        matching=resolved
        if all(r.get('year_from') is None or r.get('year_to') is None for r in matching):
            return base|{'catalogue_match':True,'qualifiers':['The published date range is open; confirm production date.'],'source_type':product.get('source_type','unknown')}
        matching=[r for r in matching if r.get('year_from') is not None and r.get('year_to') is not None]
        if all(r.get('fitment_basis')=='manufacturer_approval' for r in matching):
            return base | {
                'fitment_basis': 'manufacturer_approval',
                'source_type': 'manufacturer_manual_approval',
                'approval_match': True,
                'qualifiers': list(dict.fromkeys(r['qualifiers'] for r in matching if r.get('qualifiers')))
            }
        if all(r.get('requires_restriction_review') for r in matching):
            return base|{'status':'unknown','catalogue_match':True,'qualifiers':['Catalogue application found; fuel/equipment restriction still needs confirmation.']+list(dict.fromkeys(r['qualifiers'] for r in matching if r.get('qualifiers'))),'source_type':'manufacturer_catalogue'}
        matching=[r for r in matching if not r.get('requires_restriction_review')]
        # Conflicting assertions fail closed to unknown, never invent a compatible result.
        statuses={r['fitment_status'] for r in matching}
        status=next(iter(statuses)) if len(statuses)==1 else 'unknown'
        return base|{'status':status,'qualifiers':list(dict.fromkeys(r['qualifiers'] for r in matching if r.get('qualifiers'))),'positions':list(dict.fromkeys(r['position'] for r in matching if r.get('position'))),'source_type':product.get('source_type','unknown')}
    if rows and product.get('source_type')=='manufacturer_catalogue':return base|{'qualifiers':['Outside the verified catalogue application; incompatibility has not been established.'],'source_type':'manufacturer_catalogue'}
    if rows:return base|{'status':'not_compatible','qualifiers':['Outside the explicitly specified year range.']}
    return base

PHOTO_PUBLIC_FIELDS = ['hash','original_sha256','reference_kind','known_number','photo_verified','actual_brand','actual_mpn','actual_version','difference_zh','difference_ru','license_url']


def public_image(image):
    if not isinstance(image,dict):return None
    url=image.get('url','')
    if not (url.startswith('/assets/catalog/') or re.fullmatch(r'/media/[a-f0-9]{64}/original',url)) or '..' in url or '?' in url:return None
    result={k:copy.deepcopy(image.get(k)) for k in ['url','view_type','is_illustration','source_type','scope','media_type','credit','source','license',*PHOTO_PUBLIC_FIELDS]}|{'alt':{k:image.get('alt',{}).get(k) for k in ['zh','ru']}}
    result['thumbnail_url']=image.get('thumbnail_url') if re.fullmatch(r'/media/[a-f0-9]{64}/thumb|/assets/catalog/gallery/[a-f0-9]{64}\.(?:webp|png|jpe?g)',image.get('thumbnail_url') or '') else None
    result['srcset']=image.get('srcset') if re.fullmatch(r'/media/[a-f0-9]{64}/(?:small|medium|large) \d+w(?:, /media/[a-f0-9]{64}/(?:small|medium|large) \d+w)*',image.get('srcset') or '') else ''
    return result

def public_media(m):
    keys=['media_id','hash','role','sort_order','version','kind','mime_type','url','thumbnail_url','srcset','scope','source_type','source','license','verified','alt_zh','alt_ru','updated_at','is_illustration','media_type','credit',*PHOTO_PUBLIC_FIELDS]
    d={k:copy.deepcopy(m.get(k)) for k in keys};d['info']={k:v for k,v in m.get('info',{}).items() if k in {'width','height','pages','duration_seconds'} and type(v) in {int,float}};return d

def public_evidence(source):
    """Expose catalogue row provenance without arbitrary private/source metadata."""
    allowed = {'url','provider','record_id','locator','page','sha256','market','version',
               'accessed_at','verified_at','raw_value','manufacturer_group','raw_cells'}
    if not isinstance(source,dict): return None
    return {k:copy.deepcopy(v) for k,v in source.items() if k in allowed and isinstance(v,(str,int,float,list))}


def public_product(p,status,detail=False,compact=False):
    keys=['product_id','sku','name','names','brand','manufacturer_part_number','category_id','category_name','condition','uom','package_quantity','status','is_published','can_sell','source_type','updated_at','product_type']
    result={k:copy.deepcopy(p.get(k)) for k in keys};result['names']={k:p.get('names',{}).get(k) for k in ['zh','ru','en']}
    if not compact:result['main_image']=public_image(p.get('main_image'))
    result['fitment']=status
    price=p.get('price');result['price']={k:price.get(k) for k in ['amount','currency','price_list','updated_at']} if price else None
    result['order_rules']={k:p.get('order_rules',{}).get(k,1) for k in ['minimum_order_quantity','order_multiple']}
    result['availability']={k:p.get('availability',{}).get(k) for k in ['quantity_available','stock_status','estimated_availability','updated_at']}
    if not compact:
        result['oe_references']=[{k:r.get(k) for k in ['oe_number','vehicle_manufacturer','reference_type','source_type','verification_status']} for r in p.get('oe_references',[])]
        result['specifications']={k:v for k,v in p.get('specifications',{}).items() if k in SPEC_KEYS and isinstance(v,(str,int,float,bool))}
        result['media']=[public_media(m) for m in p.get('media',[]) if isinstance(m,dict) and re.fullmatch(r'/media/[a-f0-9]{64}/original|/assets/catalog/gallery/[a-f0-9]{64}\.(?:webp|png|jpe?g)',m.get('url',''))];result['content_status']={k:p.get('content_status',{}).get(k) for k in ['revision','reviewed_at','missing_media','placeholder']}
        result['positions']=sorted({r.get('position') for r in p.get('fitments',[]) if r.get('position')})
    if detail:
        for k in ['manufacturer','packaging','weight_kg']:result[k]=copy.deepcopy(p.get(k))
        for k in ['description','warranty','returns_policy']:result[k]={lang:p.get(k,{}).get(lang) for lang in ['zh','ru']}
        if not p.get('_real_research'):
            result['brand_image']='/assets/catalog/brand-demo.svg'
        if 'technical_documents' in p:
            result['technical_documents']=[doc for row in p['technical_documents'] if (doc:=public_image(row))]
        result['specifications']={k:v for k,v in p.get('specifications',{}).items() if k in SPEC_KEYS and isinstance(v,(str,int,float,bool))}
        result['dimensions']={k:p.get('dimensions',{}).get(k) for k in ['length_mm','width_mm','height_mm']}
        result['images']=[v for x in p.get('images',[]) if (v:=public_image(x))]
        result['oe_references']=[{k:r.get(k) for k in ['oe_number','vehicle_manufacturer','reference_type','source_type','verification_status','restriction_labels','qualifiers','usage_scope']} for r in p.get('oe_references',[])]
        result['fitments']=[{k:r.get(k) for k in ['position','qualifiers','fitment_status','year_from','year_to','production_from','production_to','year_precision','fitment_basis','application_basis','requires_restriction_review','source_type','restriction_labels','selection_evidence','installation_quantity','steering_layout','seat_count','equipment_code_raw','transmission_code','illustration','position_number','installation_assembly','catalogue_quantity_mark','vin_verified']}|{'vehicle':{k:r['vehicle'].get(k) for k in VEHICLE_KEYS+['cylinders','displacement_liters','displacement_cc','power_kw','power_kw_raw','power_hp','production_code','type_code','engine_code','displacement_l','transmission_code','body','body_style','drive','steering','market']}} for r in p.get('fitments',[])]
        for relation in ('oe_references','fitments'):
            for public,original in zip(result[relation],p.get(relation,[])):
                evidence=public_evidence(original.get('source'))
                if evidence:public['source']=evidence
    if not compact and p.get('gallery_match'):result['gallery_match']=copy.deepcopy(p['gallery_match'])
    if compact:
        # Keep the reviewed fallback queue; only the first image is loaded by the card.
        # Dropping alternate URLs made a failed primary turn an otherwise covered SKU blank.
        result['image_fallbacks']=[]
        seen_photo_urls=set()
        for image in p.get('image_fallbacks',[]):
            if not isinstance(image,dict):continue
            url=image.get('url','')
            if image.get('media_type') not in {'product_photo','packaging_photo','detail_photo'} or image.get('photo_verified') is not True:continue
            if not re.fullmatch(r'/media/[a-f0-9]{64}/(?:original|thumb|small|medium|large)|/assets/catalog/gallery/[a-f0-9]{64}\.(?:webp|jpg|jpeg|png)',url):continue
            if not image.get('actual_brand') or not image.get('actual_mpn') or not image.get('source'):continue
            if image.get('scope')=='sku':
                if image['actual_brand']!=p.get('brand') or image['actual_mpn']!=p.get('manufacturer_part_number'):continue
            elif image.get('scope')!='reference' or not image.get('difference_zh') or not image.get('difference_ru'):continue
            public=public_image(image)
            if public and public['url'] not in seen_photo_urls:
                seen_photo_urls.add(public['url'])
                result['image_fallbacks'].append(public)
    elif 'image_fallbacks' in p:result['image_fallbacks']=[v for m in p['image_fallbacks'] if (v:=public_image(m))]
    if p.get('_real_research') and not compact:
        for k in ['inquiry_only','inquiry_unit','quantity_basis','normalized_mpn','application_coverage','oe_coverage','part_class','quality_status','data_verified_at','quality_policy','business_scope','fitment_verification']:
            result[k]=copy.deepcopy(p.get(k))
        result['provenance']={k:copy.deepcopy(p.get('provenance',{}).get(k)) for k in ['source_url','source_version','identity_status','rights_status','local_research_only','commercial_publish_allowed']}
        if detail:
            result['technical_attributes']={str(k)[:128]:v for k,v in p.get('technical_attributes',{}).items() if isinstance(v,(str,int,float,bool)) and len(str(v))<=(16384 if k=='manufacturer_selection_note' else 500)}
            result['gtin']=p.get('gtin')
            result['spec_details']=p.get('spec_details') or {}
            result['field_status']=copy.deepcopy(p.get('field_status') or {})
            result['sector']=p.get('sector')
            result['lifecycle_status']=p.get('lifecycle_status')
            result['source_records']=copy.deepcopy(p.get('source_records',[]))
            result['regional_article_forms']=[{k:r.get(k) for k in ('market','mpn','stock')} for r in p.get('regional_article_forms',[])]
            result['catalogue_variants']=copy.deepcopy(p.get('catalogue_variants',[]))
            result['lifecycle_relations']=copy.deepcopy(p.get('lifecycle_relations',[]))
            result['field_applicability']=copy.deepcopy(p.get('field_applicability',{}))
            result['cross_references']=copy.deepcopy(p.get('cross_references',[]))
            result['manufacturer_applications']=[{k:v for k,v in r.items() if k!='source' and isinstance(v,(str,int,float,bool))} for r in p.get('manufacturer_applications',[])]
    return result

class CatalogService:
    def __init__(self,adapter,repository,config):
        self.adapter=adapter;self.repository=repository;self.config=config;self.snapshot=repository.read();self.lock=threading.RLock();self._validated=False;self.content=None
    def ensure(self,force=False):
        with self.lock:
            if force or not self._validated or not self.snapshot or age(getattr(self,'_checked_at',None) or self.snapshot['synced_at'])>=self.config['fast_ttl_seconds']:
                full=force or not self.snapshot or age(self.snapshot['full_synced_at'])>=self.config['slow_ttl_seconds']
                try:
                    candidate=self.adapter.refresh(self.snapshot,full)
                    if self._validated and candidate is self.snapshot:
                        self._checked_at=now()
                    else:
                        ids=[p['product_id'] for p in candidate['products']]
                        if len(ids)!=len(set(ids)):raise SourceUnavailable('Duplicate canonical product ID')
                        for product in candidate['products']:validate_product(product)
                        self.repository.replace(candidate);self.snapshot=candidate;self._validated=True
                        self._checked_at=None
                except Exception as error:
                    logging.getLogger('catalog.sync').warning('sync_failed type=%s',type(error).__name__)
                    self._validated=False
                    raise CatalogError(503,'SOURCE_UNAVAILABLE','Catalog is temporarily unavailable. Please retry.') from None
            if self.content:
                if getattr(self.content,'source_stamp',None)!=self.snapshot['synced_at']:
                    self.content.sync(self.snapshot['products']);self.content.source_stamp=self.snapshot['synced_at']
                snapshot=self.content.overlay(self.snapshot)
                return self.gallery.apply(snapshot) if getattr(self,'gallery',None) else snapshot
            return self.snapshot
    def public_pool(self,snapshot):return [p for p in snapshot['products'] if p.get('is_published') and (p.get('can_sell') or p.get('inquiry_only')) and p.get('status')=='active' and p.get('_pim_published',True)]
    def meta(self,snapshot):return {'data_updated_at':snapshot['synced_at'],'data_status':'current','price_stock_refresh_seconds':self.config['fast_ttl_seconds'],'source_system':self.config.get('source_system','unknown')}
    def search_terms(self,snapshot):
        cached=getattr(self,'_search_terms',None)
        if cached is not None and cached[0] is snapshot:return cached[1]
        terms={}
        for p in self.public_pool(snapshot):
            values=(p['name'],p['sku'],p['brand'],p.get('manufacturer_part_number') or '',*p.get('names',{}).values())
            terms[p['product_id']]=(tuple(str(v).casefold() for v in values),
                                    normalized(p['sku']),normalized(p.get('manufacturer_part_number') or ''),
                                    {normalized(r['oe_number']) for r in p.get('oe_references',[])})
        self._search_terms=(snapshot,terms)
        return terms
    def select(self,query,snapshot):
        q=validate_query(query);items=[];vehicles=snapshot['vehicles']
        search=(q.get('q') or '').strip().casefold()
        norm=normalized(search)
        terms=self.search_terms(snapshot) if search else None
        pool=self.public_pool(snapshot)
        if pool and q.get('vehicle_id'):
            # Invalid vehicle IDs or conflicting selectors must still be rejected on an empty text match.
            fitment(pool[0],q,vehicles)
        for p in pool:
            if search:
                texts,sku,mpn,numbers=terms[p['product_id']]
                number_match=norm and norm in numbers
                if norm.startswith('SIMOE'):
                    if not number_match:continue
                else:
                    if not number_match and norm!=sku and norm!=mpn and not any(search in x for x in texts):continue
            if q.get('condition') and p.get('condition')!=q['condition']:continue
            if q.get('product_type') and p.get('product_type')!=q['product_type']:continue
            if q.get('position') and q['position'] not in {r.get('position') for r in p.get('fitments',[])}:continue
            if q.get('stock_status') and p['availability']['stock_status']!=q['stock_status']:continue
            if q.get('has_alternatives') and (q['has_alternatives'] in {'1','true'})!=any(r.get('relation_type') in {'equivalent','conditional'} for r in p.get('interchanges',[])):continue
            if q.get('brand') and p['brand']!=q['brand']:continue
            if q.get('category') and p['category_id']!=q['category']:continue
            status=fitment(p,q,vehicles)
            complete=bool((q.get('vehicle_id') and q.get('year')) or all(q.get(k) for k in ['make','model','year','engine']))
            desired=q.get('fitment_status') or ('confirmed' if complete else 'all')
            catalogue_candidate=p.get('inquiry_only') and complete and not q.get('fitment_status') and (status.get('catalogue_match') or status.get('approval_match'))
            if desired!='all' and status['status']!=desired and not catalogue_candidate:continue
            if q.get('in_stock') in {'true','1'} and p['availability']['stock_status']!='in_stock':continue
            if q.get('in_stock') in {'false','0'} and p['availability']['stock_status']!='out_of_stock':continue
            amount=decimal.Decimal(p['price']['amount']) if p.get('price') else None
            if q['price_min'] is not None and (amount is None or amount<q['price_min']):continue
            if q['price_max'] is not None and (amount is None or amount>q['price_max']):continue
            items.append((p,status))
        if q['sort'].startswith('price_'):
            direction=-1 if q['sort']=='price_desc' else 1
            items.sort(key=lambda pair:(pair[0]['price'] is None,direction*decimal.Decimal(pair[0]['price']['amount']) if pair[0]['price'] else 0,pair[0]['product_id']))
        elif q['sort']=='brand_asc':items.sort(key=lambda pair:(pair[0]['brand'].casefold(),pair[0]['name'].casefold(),pair[0]['product_id']))
        elif q['sort']=='stock_desc':items.sort(key=lambda pair:(-float(pair[0]['availability']['quantity_available'] or 0),pair[0]['product_id']))
        elif q['sort']=='relevance':
            search=normalized(q.get('q',''));items.sort(key=lambda pair:(0 if search and search==normalized(pair[0]['sku']) else 1 if search and search==normalized(pair[0].get('manufacturer_part_number')) else 2 if search and search in {normalized(r['oe_number']) for r in pair[0].get('oe_references',[])} else 3,pair[0]['name'].casefold(),pair[0]['product_id']))
            if not q.get('q','').strip() and not q.get('category'):items=browse_order(items)
        elif q['sort']=='updated_desc':items.sort(key=lambda pair:(pair[0].get('source_modified',''),pair[0]['product_id']),reverse=True)
        else:items.sort(key=lambda pair:(pair[0]['name'].casefold(),pair[0]['product_id']))
        return q,items
    def list(self,query,compact=False):
        s=self.ensure();q,items=self.select(query,s);start=(q['page']-1)*q['page_size']
        facet=lambda key:[{'id':k,'count':v} for k,v in sorted(collections.Counter(p[key] for p,_ in items).items())]
        return {'items':[public_product(p,f,compact=compact) for p,f in items[start:start+q['page_size']]],'pagination':{'page':q['page'],'page_size':q['page_size'],'total':len(items),'pages':math.ceil(len(items)/q['page_size'])},'facets':{'brands':facet('brand'),'categories':facet('category_id'),'stock':dict(collections.Counter(p['availability']['stock_status'] for p,_ in items))}},self.meta(s)
    def detail(self,pid,query):
        s=self.ensure();q=validate_query(query);p=next((p for p in self.public_pool(s) if p['product_id']==pid),None)
        if not p:raise CatalogError(404,'PRODUCT_NOT_FOUND','Product not found or unavailable')
        result=public_product(p,fitment(p,q,s['vehicles']),True);result['alternatives']=self._alternatives(p,q,s)
        return result,self.meta(s)
    def _alternatives(self,p,q,s):
        public={x['product_id']:x for x in self.public_pool(s)};result=[]
        for r in p.get('interchanges',[]):
            other=public.get(r['related_product_id'])
            if other:result.append({k:r.get(k) for k in ['relation_type','interchange_status','notes','source_type']}|{'product':public_product(other,fitment(other,q,s['vehicles']))})
        return result
    def facets(self,kind):
        s=self.ensure();pool=self.public_pool(s);key='brand' if kind=='brands' else 'category_id';counts=collections.Counter(p[key] for p in pool)
        names={p['category_id']:p['category_name'] for p in pool}
        return [{'id':v,'name':v if key=='brand' else names[v],'count':n} for v,n in sorted(counts.items())],self.meta(s)
    def vehicles(self,query,include_vehicles=True):
        q=validate_query(query);s=self.ensure();rows=s['vehicles']
        makes=sorted({v['make'] for v in rows})
        models=sorted({v['model'] for v in rows if not q.get('make') or v['make']==q['make']}) if include_vehicles or q.get('make') else []
        scope=[v for v in rows if (not q.get('make') or v['make']==q['make']) and (not q.get('model') or v['model']==q['model'])] if include_vehicles or q.get('make') else []
        years=sorted({y for v in scope for y in (range(v['year_from'],v['year_to']+1) if v.get('year_from') and v.get('year_to') else [n for n in [v.get('year_from'),v.get('year_to')] if n])},reverse=True) if include_vehicles or q.get('model') else []
        engines=sorted({v['engine'] for v in scope if v.get('engine') and (not q.get('year') or within_catalogue_year(v,q['year']))}) if include_vehicles or (q.get('model') and q.get('year')) else []
        selected=[{k:v.get(k) for k in VEHICLE_KEYS} for v in scope if (not q.get('year') or within_catalogue_year(v,q['year'])) and (not q.get('engine') or v['engine']==q['engine'])] if include_vehicles else []
        return {'makes':makes,'models':models,'years':years,'engines':engines,'vehicles':selected},self.meta(s)

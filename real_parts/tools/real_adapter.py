"""ERP REST identity + source-hashed PIM master; never reuse synthetic prices/stock."""
import copy, hashlib, json, pathlib, sqlite3, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent/'autoparts_erp_project/catalog'))
from adapter import ERPNextAdapter, SourceUnavailable, now, slug

class RealERPAdapter(ERPNextAdapter):
    def refresh(self,previous=None,full=True):
        fields=['item_code','item_name','item_group','brand','custom_mpn','custom_catalog_id','custom_catalog_published',
            'custom_source_hash','custom_source_url','custom_source_version','custom_rights_status','disabled','is_sales_item','modified']
        if self.config.get('require_strict_quality'):
            fields.extend(['custom_part_class','custom_quality_status','custom_quality_policy','custom_gtin'])
        if self.config.get('quality_policy')=='GDSTAR-WEB-20261121':fields.extend(['custom_inquiry_unit','custom_unit_basis','stock_uom'])
        items=self.records('Item',fields,
            [['custom_real_dataset','=','REAL-PARTS-20261029']])
        master_path=ROOT/'data/master.sqlite'
        stat=master_path.stat()
        version=(stat.st_ino,stat.st_mtime_ns,stat.st_size)
        # All published ERP fields have just been read. The PIM publishes by atomic rename.
        if previous is not None and previous is getattr(self,'_last_verified',None) and self._master_version==version and previous['raw']['items']==items:
            return previous
        with sqlite3.connect(master_path) as db:
            master={sku:json.loads(payload) for sku,payload in db.execute("SELECT sku,payload FROM product WHERE identity_status='verified_official_document'")}
        products=[];vehicles={};stamp=now()
        for item in items:
            p=master.get(item['name'])
            if not p:raise SourceUnavailable('ERP identity missing from verified master')
            h=hashlib.sha256(json.dumps(p,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
            if (item['brand'],item['custom_mpn'],item['custom_source_hash'])!=(p['brand'],p['mpn'],h):raise SourceUnavailable('ERP/PIM identity or version mismatch')
            # A verified part number alone is insufficient for the strict catalogue.
            if self.config.get('require_strict_quality') and p.get('quality_status')!='admitted_category_required_fields_v1':
                continue
            if self.config.get('require_strict_quality'):
                required={'item_name':p['name'],'item_group':p['category'],'custom_catalog_id':p['product_id'],
                    'custom_part_class':p['part_class'],'custom_quality_status':p['quality_status'],'custom_quality_policy':p['quality_policy'],'custom_gtin':p['gtin']}
                if p.get('inquiry_unit'):
                    required.update(custom_inquiry_unit=p['inquiry_unit']['code'],custom_unit_basis='Project inquiry configuration',stock_uom=p['inquiry_unit']['code'])
                if any((item.get(key) or None)!=(value or None) for key,value in required.items()):
                    raise SourceUnavailable('ERP fields differ from the reviewed master')
            fits=copy.deepcopy(p['fitments'])
            for f in fits:vehicles[f['vehicle']['vehicle_id']]=f['vehicle']
            spec={}
            for key,value in p['specifications'].items():
                if key in {'Thickness [mm]','Diameter [mm]','Outer Diameter [mm]','Length [mm]','Width [mm]','Height [mm]','Thread Size','Number of Holes','Brake System','Piston Diameter [mm]','manufacturer_stock_code','manufacturer_article_code'}:
                    spec[key]=value
            description='厂家原始目录已核对；仅供本地研究。商业复用授权待确认。价格、库存、包装规格未取得企业数据。'
            products.append(dict(product_id=item['custom_catalog_id'],sku=item['name'],name=item['item_name'],names=p.get('localized_names') or {'zh':item['item_name'],'ru':item['item_name']},
              brand=item['brand'],manufacturer=item['brand'],manufacturer_part_number=item['custom_mpn'],category_id=slug(item['item_group']),category_name=item['item_group'],
              description=p.get('localized_description') or {'zh':description,'ru':'Проверено по каталогу производителя. Только локальное исследование; коммерческие права не подтверждены. Цена, остаток и упаковка неизвестны.'},
              specifications=spec,technical_attributes=p['specifications'],dimensions=p['dimensions'],gtin=p['gtin'],condition=None,uom=(p.get('inquiry_unit') or {}).get('code') or p.get('sales_unit') or 'Unknown',package_quantity=p.get('package_quantity'),
              status='disabled' if item['disabled'] else 'active',is_published=bool(item['custom_catalog_published']),can_sell=bool(item['is_sales_item'] and not item['disabled']),
              oe_references=copy.deepcopy(p['oe_references']),fitments=fits,interchanges=[],images=[],media=[],main_image=None,price=None,
              manufacturer_applications=copy.deepcopy(p.get('applications_raw',[])),sector=p.get('sector'),
              lifecycle_status=p.get('lifecycle_status','historical_catalogue_current_supply_unconfirmed'),
              part_class=p.get('part_class'),quality_status=p.get('quality_status'),data_verified_at=p.get('verified_at'),
              quality_policy=p.get('quality_policy'),business_scope=p.get('business_scope'),
              fitment_verification=('manufacturer_approval_not_vin' if fits and all(f.get('fitment_basis')=='manufacturer_approval' for f in fits) else 'manufacturer_catalogue_not_vin'),
              lifecycle_relations=copy.deepcopy(p.get('lifecycle_relations',[])),
              field_applicability=copy.deepcopy(p.get('field_applicability',{})),
              cross_references=[{k:r.get(k) for k in ['reference_type','relation_type','brand','number','oe_number','vehicle_manufacturer','verification_status','qualifiers']} for r in p.get('cross_references',[])],
              source_records=[{k:s.get(k) for k in ['url','provider','page','accessed_at','record_id','locator','sha256','market','version']} for s in p.get('sources',[])],
              availability={'quantity_available':None,'stock_status':'unknown','estimated_availability':None,'updated_at':stamp},
              weight_kg=None,packaging=None,warranty={'zh':'待企业确认','ru':'Требует подтверждения'},returns_policy={'zh':'待企业确认','ru':'Требует подтверждения'},
              inquiry_only=bool(p.get('inquiry_unit')),inquiry_unit=p.get('inquiry_unit'),quantity_basis=p.get('quantity_basis'),
              application_coverage=p.get('application_coverage'),oe_coverage=p.get('oe_coverage'),normalized_mpn=p.get('normalized_mpn'),
              regional_article_forms=copy.deepcopy(p.get('regional_article_forms',[])),catalogue_variants=copy.deepcopy(p.get('catalogue_variants',[])),field_status=p.get('field_status'),spec_details=p.get('spec_details'),order_rules=({'minimum_order_quantity':None,'order_multiple':None} if p.get('inquiry_unit') else {'minimum_order_quantity':1,'order_multiple':1}),product_type={'Oil Filter Element':'oil-filter','Spark Plug':'spark-plug','Glow Plug':'glow-plug','Brake Pad Set, disc brake':'brake-pads','Brake Disc':'brake-disc','Wheel Speed Sensor':'wheel-speed-sensor'}.get(p['category'],'other'),
              source_type='manufacturer_catalogue',updated_at=stamp,source_modified=str(item['modified']),
              provenance={'source_url':item['custom_source_url'],'source_version':item['custom_source_version'],'identity_status':p['identity_status'],
                'rights_status':item['custom_rights_status'],'local_research_only':True,'commercial_publish_allowed':False},
              _source_key=item['name'],_real_research=True))
        result=dict(products=products,vehicles=list(vehicles.values()),raw={'items':items},synced_at=stamp,full_synced_at=stamp,source='real-erpnext',source_requests=self.request_count)
        self._last_verified=result
        self._master_version=version
        return result

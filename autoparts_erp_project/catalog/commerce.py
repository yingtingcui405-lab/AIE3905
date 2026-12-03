"""Session-owned simulation only. No ERP write client, payments or stock reservation.
All monetary totals are Decimal; persisted orders are immutable simulation receipts.
"""
import copy,datetime,decimal,hashlib,hmac,json,pathlib,re,secrets,sqlite3,time,uuid
from service import CatalogError,public_product,fitment,normalized
from adapter import now
from repository import database

class CommerceError(CatalogError):
    def __init__(self,status,code,message,details=None):super().__init__(status,code,message);self.details=details

def digest(value):return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
def string(value,maximum,required=False):
    if not isinstance(value,str) or len(value)>maximum or (required and not value.strip()):raise CommerceError(400,'INVALID_CUSTOMER','Invalid form field')
    return value.strip()

class CommerceService:
    def __init__(self,path,catalog):
        self.path=pathlib.Path(path);self.path.parent.mkdir(parents=True,exist_ok=True);self.catalog=catalog
        with self.db() as db:
            db.executescript('''CREATE TABLE IF NOT EXISTS sessions (owner TEXT PRIMARY KEY, csrf TEXT NOT NULL, expires REAL NOT NULL);
            CREATE TABLE IF NOT EXISTS quotes (id TEXT PRIMARY KEY, owner TEXT NOT NULL, expires REAL NOT NULL, body TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, number TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL, body TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS requests (owner TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, fingerprint TEXT NOT NULL, document_id TEXT NOT NULL, PRIMARY KEY(owner,kind,key));''')
        self.path.chmod(0o600)
    def db(self):return database(self.path)
    def session(self,token,create=False):
        owner=hashlib.sha256((token or '').encode()).hexdigest()
        with self.db() as db:
            row=db.execute('SELECT csrf,expires FROM sessions WHERE owner=?',(owner,)).fetchone()
            if row and row[1]>time.time():return {'owner':owner,'csrf':row[0],'new_token':None}
            if not create:raise CommerceError(401,'SESSION_REQUIRED','Open a shopping session first')
            token=secrets.token_urlsafe(32);owner=hashlib.sha256(token.encode()).hexdigest();csrf=secrets.token_urlsafe(32)
            db.execute('INSERT INTO sessions VALUES (?,?,?)',(owner,csrf,time.time()+30*86400))
            return {'owner':owner,'csrf':csrf,'new_token':token}
    def authorize(self,session,csrf):
        if not isinstance(csrf,str) or not hmac.compare_digest(session['csrf'],csrf):raise CommerceError(403,'CSRF_REJECTED','Invalid request token')
    def items(self,items):
        if not isinstance(items,list) or not 1<=len(items)<=50:raise CommerceError(400,'INVALID_ITEMS','Use 1 to 50 line items')
        seen=set();result=[]
        for item in items:
            if not isinstance(item,dict) or set(item)-{'product_id','quantity'}:raise CommerceError(400,'INVALID_ITEMS','Invalid line item')
            try:pid=str(uuid.UUID(item['product_id']))
            except (KeyError,ValueError,TypeError,AttributeError):raise CommerceError(400,'INVALID_ITEMS','Invalid product ID') from None
            qty=item.get('quantity')
            if type(qty) is not int or not 1<=qty<=100000 or pid in seen:raise CommerceError(400,'INVALID_QUANTITY','Quantity must be a positive integer; merge duplicate lines')
            seen.add(pid);result.append({'product_id':pid,'quantity':qty})
        return sorted(result,key=lambda x:x['product_id'])
    def evaluate(self,items,mode='cart',force=True):
        items=self.items(items);snapshot=self.catalog.ensure(force=force);pool={p['product_id']:p for p in self.catalog.public_pool(snapshot)};lines=[];issues=[];total=decimal.Decimal(0);currencies=set()
        for item in items:
            p=pool.get(item['product_id']);qty=item['quantity'];line=dict(item);errors=[]
            if p is None:
                errors.append('PRODUCT_UNAVAILABLE');line.update(product=None,unit_price=None,line_total=None,stock_status='unknown')
            else:
                product=public_product(p,fitment(p,{},snapshot['vehicles']));rules=product['order_rules'];minimum=rules['minimum_order_quantity'];multiple=rules['order_multiple']
                if p.get('inquiry_only'):
                    minimum=multiple=1  # Input is a count of inquiry units, independent of commercial terms.
                    if mode=='cart':errors.append('INQUIRY_ONLY')
                if type(minimum) is not int or type(multiple) is not int or minimum<1 or multiple<1:raise CommerceError(503,'INVALID_ORDER_RULES','Ordering rules are unavailable')
                if qty<minimum:errors.append('BELOW_MOQ')
                if qty%multiple:errors.append('INVALID_MULTIPLE')
                if mode=='cart':
                    if not p.get('price'):errors.append('PRICE_UNAVAILABLE')
                    if p['availability']['quantity_available'] is None:errors.append('STOCK_UNKNOWN')
                    elif qty>p['availability']['quantity_available']:errors.append('INSUFFICIENT_STOCK')
                price=p.get('price');amount=decimal.Decimal(price['amount'])*qty if price else None
                if price:currencies.add(price['currency']);total+=amount
                line.update(product=product,unit_price=price['amount'] if price else None,line_total=str(amount.quantize(decimal.Decimal('.01'))) if amount is not None else None,stock_status=p['availability']['stock_status'])
            line['issues']=errors;lines.append(line);issues.extend({'product_id':item['product_id'],'code':error} for error in errors)
        if len(currencies)>1:issues.append({'product_id':None,'code':'MIXED_CURRENCY'})
        awaiting_quote=any(line.get('product') and line['product'].get('inquiry_only') for line in lines) and not currencies
        return {'items':items,'lines':lines,'issues':issues,'valid':not issues,'total':None if awaiting_quote else str(total.quantize(decimal.Decimal('.01'))),'currency':next(iter(currencies)) if len(currencies)==1 else None,'total_is_partial':any(x['unit_price'] is None for x in lines),'simulation':True,'stock_reserved':False,'data_updated_at':snapshot['synced_at']}
    def fingerprint(self,quote):
        return digest([{k:line.get(k) for k in ['product_id','quantity','unit_price','line_total','issues']}|{'availability':{k:line['product']['availability'].get(k) for k in ['quantity_available','stock_status']} if line['product'] else None,'currency':line['product']['price']['currency'] if line['product'] and line['product'].get('price') else None,'order_rules':line['product']['order_rules'] if line['product'] else None} for line in quote['lines']])
    def quote(self,owner,items,mode='cart'):
        result=self.evaluate(items,mode,force=False);qid=str(uuid.uuid4());expires=time.time()+120
        result.update(quote_id=qid,expires_at=datetime.datetime.fromtimestamp(expires,datetime.timezone.utc).isoformat(),mode=mode)
        with self.db() as db:db.execute('INSERT INTO quotes VALUES (?,?,?,?)',(qid,owner,expires,json.dumps(result,ensure_ascii=False)))
        return result
    def customer(self,value,kind):
        if not isinstance(value,dict) or set(value)-{'name','email','company','phone','address'}:raise CommerceError(400,'INVALID_CUSTOMER','Invalid customer fields')
        result={key:string(value.get(key,''),limit,key in {'name','email'} or (key=='address' and kind=='order')) for key,limit in [('name',120),('email',254),('company',160),('phone',50),('address',500)]}
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',result['email']):raise CommerceError(400,'INVALID_EMAIL','Invalid email')
        return result
    def create(self,owner,kind,payload):
        if set(payload)-{'items','quote_id','customer','notes','idempotency_key'}:raise CommerceError(400,'INVALID_PARAMETER','Unexpected document field')
        key=payload.get('idempotency_key')
        if not isinstance(key,str) or not re.fullmatch(r'[A-Za-z0-9_-]{16,80}',key):raise CommerceError(400,'INVALID_IDEMPOTENCY_KEY','A request key is required')
        fingerprint=digest(payload)
        with self.db() as db:existing=db.execute('SELECT fingerprint,document_id FROM requests WHERE owner=? AND kind=? AND key=?',(owner,kind,key)).fetchone()
        if existing:
            if existing[0]!=fingerprint:raise CommerceError(409,'IDEMPOTENCY_CONFLICT','Request key was already used with different content')
            return self.get(owner,kind,existing[1]),False
        customer=self.customer(payload.get('customer'),kind);notes=string(payload.get('notes',''),2000)
        if kind=='order':
            try:uuid.UUID(payload.get('quote_id'))
            except (ValueError,TypeError,AttributeError):raise CommerceError(400,'QUOTE_REQUIRED','Review the cart first') from None
            with self.db() as db:row=db.execute('SELECT expires,body FROM quotes WHERE id=? AND owner=?',(payload.get('quote_id'),owner)).fetchone()
            if not row:raise CommerceError(400,'QUOTE_REQUIRED','Review the cart first')
            old=json.loads(row[1])
            if old['mode']!='cart':raise CommerceError(400,'QUOTE_REQUIRED','A cart quote is required')
            if row[0]<time.time():raise CommerceError(409,'QUOTE_EXPIRED','Review current prices and availability again')
            quote=self.evaluate(old['items'],'cart',True)
            if not quote['valid']:raise CommerceError(409,'CHECKOUT_BLOCKED','One or more lines cannot be ordered',quote)
            if self.fingerprint(old)!=self.fingerprint(quote):raise CommerceError(409,'QUOTE_CHANGED','Price, stock or ordering rules changed; review again',quote)
        else:
            quote=self.evaluate(payload.get('items'),'rfq',True)
            if not quote['valid']:raise CommerceError(409,'RFQ_BLOCKED','Review inquiry quantities and products',quote)
        docid=str(uuid.uuid4());date=datetime.datetime.now(datetime.timezone.utc);number=('SIM-ORD-' if kind=='order' else 'SIM-RFQ-')+date.strftime('%Y%m%d')+'-'+secrets.token_hex(4).upper()
        document={'id':docid,'number':number,'kind':kind,'created_at':date.isoformat(),'status':'simulation_confirmed' if kind=='order' else 'simulation_received','simulation':True,'stock_reserved':False,'erp_links':{'sales_order':None,'delivery_note':None,'sales_invoice':None},'customer':customer,'notes':notes,'lines':quote['lines'],'total':quote['total'],'currency':quote['currency'],'total_is_partial':quote['total_is_partial'],'delivery':'not_dispatched','payment':'not_requested'}
        with self.db() as db:
            db.execute('BEGIN IMMEDIATE')
            existing=db.execute('SELECT fingerprint,document_id FROM requests WHERE owner=? AND kind=? AND key=?',(owner,kind,key)).fetchone()
            if existing:
                if existing[0]!=fingerprint:raise CommerceError(409,'IDEMPOTENCY_CONFLICT','Request key was already used')
                row=db.execute('SELECT body FROM documents WHERE id=? AND owner=?',(existing[1],owner)).fetchone();return json.loads(row[0]),False
            db.execute('INSERT INTO documents VALUES (?,?,?,?,?,?)',(docid,owner,kind,number,document['created_at'],json.dumps(document,ensure_ascii=False)))
            db.execute('INSERT INTO requests VALUES (?,?,?,?,?)',(owner,kind,key,fingerprint,docid))
        return document,True
    def get(self,owner,kind,docid):
        with self.db() as db:row=db.execute('SELECT body FROM documents WHERE id=? AND owner=? AND kind=?',(docid,owner,kind)).fetchone()
        if not row:raise CommerceError(404,'DOCUMENT_NOT_FOUND','Document not found in this session')
        return json.loads(row[0])
    def history(self,owner):
        with self.db() as db:rows=db.execute('SELECT body FROM documents WHERE owner=? ORDER BY created_at DESC LIMIT 50',(owner,)).fetchall()
        return [{k:json.loads(r[0])[k] for k in ['id','number','kind','created_at','status','total','currency','simulation']} for r in rows]
    def bulk(self,text):
        text=string(text,12000,True);lines=[x.strip() for x in text.splitlines() if x.strip()]
        if not 1<=len(lines)<=30:raise CommerceError(400,'BULK_LIMIT','Use 1 to 30 input lines')
        results=[];self.catalog.ensure()
        for i,line in enumerate(lines):
            match=re.fullmatch(r'(.+?)[,;\t ]+([0-9]+)',line)
            if not match:results.append({'row':i+1,'input':line,'code':'INVALID_BULK_LINE','matches':[]});continue
            identifier=match[1].strip();qty=int(match[2])
            if not 1<=qty<=100000 or len(identifier)>160:results.append({'row':i+1,'input':line,'code':'INVALID_QUANTITY','matches':[]});continue
            data,_=self.catalog.list({'q':identifier,'page_size':'60','sort':'relevance'})
            matches=[p for p in data['items'] if normalized(identifier) in {normalized(p['sku']),normalized(p.get('manufacturer_part_number') or ''),*[normalized(r['oe_number']) for r in p['oe_references']]}]
            results.append({'row':i+1,'input':line,'identifier':identifier,'quantity':qty,'code':'MATCHED' if len(matches)==1 else 'CHOOSE_MATCH' if matches else 'NO_MATCH','matches':matches})
        return {'rows':results,'simulation':True}

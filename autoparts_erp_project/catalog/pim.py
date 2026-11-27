"""Local PIM/DAM. Files are content addressed; publication is an immutable reviewed snapshot.
Never imports an ERP write client. Private assets are never served by the static website route.
"""
import base64,copy,csv,hashlib,hmac,io,json,mimetypes,os,pathlib,re,secrets,shutil,subprocess,threading,time,uuid,zipfile
import xml.etree.ElementTree as ET
from PIL import Image,ImageOps
import fitz
from repository import database
from service import CatalogError,SPEC_KEYS
from adapter import now

ROLES={'main','structure','detail','dimensions','package','installation','video','manual'}
SCOPES={'sku','series','category'}
SOURCES={'synthetic','manufacturer_authorized','supplier_authorized','company_photo','project_drawing','open_license'}
MAX_FILE=20*1024*1024
Image.MAX_IMAGE_PIXELS=24000000
class PIMError(CatalogError):
    def __init__(self,status,code,message,details=None):super().__init__(status,code,message);self.details=details

def require(test,code='PIM_INVALID',message='资料格式不正确',status=400):
    if not test:raise PIMError(status,code,message)
def text(v,limit=500):require(isinstance(v,str) and len(v)<=limit);return v.strip()
def norm(v):return ''.join(x for x in str(v).casefold() if x.isalnum())
def uid():return str(uuid.uuid4())
def decode(v):
    require(isinstance(v,str) and len(v)<=MAX_FILE*4//3+8,'PIM_FILE_SIZE','单文件限 20 MB')
    try:return base64.b64decode(v,validate=True)
    except ValueError:raise PIMError(400,'PIM_FILE_INVALID','文件编码损坏') from None

def validate_file(name,data):
    require(0<len(data)<=MAX_FILE,'PIM_FILE_SIZE','单文件限 20 MB');ext=pathlib.Path(name).suffix.lower();meta={}
    if ext in {'.png','.jpg','.jpeg','.webp'}:
        try:
            with Image.open(io.BytesIO(data)) as im:
                require(im.format in {'PNG','JPEG','WEBP'} and im.width*im.height<=24000000,'PIM_FILE_INVALID','图片格式或尺寸不支持');im.verify()
            with Image.open(io.BytesIO(data)) as im:im.load();meta={'width':im.width,'height':im.height}
        except PIMError:raise
        except Exception:raise PIMError(400,'PIM_FILE_INVALID','无法读取图片') from None
        return 'image',mimetypes.guess_type(name)[0],meta
    if ext=='.svg':
        require(len(data)<=2*1024*1024 and b'<!' not in data.upper(),'PIM_FILE_INVALID','SVG 不允许实体、脚本或外部资源')
        allowed={'svg','g','path','rect','circle','ellipse','line','polyline','polygon','text','tspan','defs','linearGradient','radialGradient','stop','clipPath','mask','title','desc','metadata'}
        try:
            tree=ET.fromstring(data);require(tree.tag.split('}')[-1]=='svg')
            for el in tree.iter():
                require(el.tag.split('}')[-1] in allowed,'PIM_FILE_INVALID','SVG 包含不允许的元素')
                for k,v in el.attrib.items():
                    require(not k.lower().startswith('on') and k.split('}')[-1] not in {'href','src'} and not re.search(r'javascript:|https?:|data:|@import|expression\(',v,re.I),'PIM_FILE_INVALID','SVG 含活动内容或外部引用')
                    if 'url(' in v:require(bool(re.fullmatch(r'url\(#[\w-]+\)',v)),'PIM_FILE_INVALID','SVG 引用必须在文件内')
            meta={'width':800,'height':600};box=tree.get('viewBox','0 0 800 600').split();meta.update(width=int(float(box[2])),height=int(float(box[3])))
            require(0<meta['width']<=10000 and 0<meta['height']<=10000)
        except PIMError:raise
        except Exception:raise PIMError(400,'PIM_FILE_INVALID','SVG 文件损坏') from None
        return 'image','image/svg+xml',meta
    if ext=='.pdf':
        require(data.startswith(b'%PDF-') and b'%%EOF' in data[-2048:],'PIM_FILE_INVALID','PDF 文件头或结尾无效')
        require(not re.search(rb'/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|OpenAction|AA)\b',data),'PIM_FILE_INVALID','不接受含活动脚本、自动动作或附件的 PDF')
        try:
            with fitz.open(stream=data,filetype='pdf') as doc:
                require(not doc.is_encrypted and 1<=len(doc)<=300,'PIM_FILE_INVALID','PDF 加密或页数超限')
                for xref in range(1,doc.xref_length()):require(not re.search(r'/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|OpenAction|AA)\b',doc.xref_object(xref)),'PIM_FILE_INVALID','PDF 含活动内容')
                meta={'pages':len(doc)}
        except PIMError:raise
        except Exception:raise PIMError(400,'PIM_FILE_INVALID','PDF 无法读取') from None
        return 'document','application/pdf',meta
    if ext in {'.mp4','.webm'}:
        require((ext=='.mp4' and data[4:8]==b'ftyp') or (ext=='.webm' and data[:4]==b'\x1aE\xdf\xa3'),'PIM_FILE_INVALID','视频文件头无效')
        require(shutil.which('ffprobe'),'PIM_VIDEO_UNAVAILABLE','视频校验工具未安装',503)
        import tempfile
        with tempfile.NamedTemporaryFile(suffix=ext) as f:
            f.write(data);f.flush()
            try:
                out=subprocess.run(['ffprobe','-v','error','-protocol_whitelist','file,pipe','-show_streams','-show_format','-of','json',f.name],capture_output=True,timeout=12,check=True);v=json.loads(out.stdout)
                video=next(x for x in v['streams'] if x['codec_type']=='video');duration=float(v['format'].get('duration',0));require(0<duration<=300 and video['width']*video['height']<=8294400,'PIM_FILE_INVALID','视频限 5 分钟、4K');meta={'duration_seconds':duration,'width':video['width'],'height':video['height']}
            except PIMError:raise
            except Exception:raise PIMError(400,'PIM_FILE_INVALID','视频无法校验') from None
        return 'video','video/mp4' if ext=='.mp4' else 'video/webm',meta
    raise PIMError(415,'PIM_FILE_TYPE','仅支持 PNG、JPEG、WebP、安全 SVG、MP4、WebM 和 PDF')

class PIMStore:
    def __init__(self,directory):
        self.root=pathlib.Path(directory);self.root.mkdir(parents=True,exist_ok=True);self.root.chmod(0o700);self.objects=self.root/'objects';self.objects.mkdir(exist_ok=True);self.path=self.root/'pim.sqlite';self.lock=threading.RLock();self.failures=[]
        self.key_path=self.root/'admin-key';
        if not self.key_path.exists():self.key_path.write_text(secrets.token_urlsafe(32));self.key_path.chmod(0o600)
        with self.db() as db:db.executescript('''CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY,sku TEXT UNIQUE,brand TEXT,mpn TEXT,category TEXT,content TEXT NOT NULL,published TEXT,revision INTEGER NOT NULL,updated TEXT);
        CREATE TABLE IF NOT EXISTS assets (hash TEXT PRIMARY KEY,filename TEXT,kind TEXT,mime TEXT,info TEXT,binding TEXT,variants TEXT,created TEXT);
        CREATE TABLE IF NOT EXISTS links (id TEXT PRIMARY KEY,pid TEXT,hash TEXT,role TEXT,position INTEGER,metadata TEXT,version INTEGER,active INTEGER,updated TEXT);
        CREATE INDEX IF NOT EXISTS link_pid ON links(pid);
        CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY,pid TEXT,action TEXT,details TEXT,created TEXT);
        CREATE TABLE IF NOT EXISTS sessions (owner TEXT PRIMARY KEY,csrf TEXT,expires REAL);
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY,value TEXT);''')
        self.path.chmod(0o600)
    def db(self):return database(self.path)
    def audit(self,db,pid,action,details):db.execute('INSERT INTO audit(pid,action,details,created) VALUES (?,?,?,?)',(pid,action,json.dumps(details,ensure_ascii=False),now()))
    def login(self,key):
        with self.lock:
            self.failures=[t for t in self.failures if time.time()-t<60];require(len(self.failures)<10,'PIM_RATE_LIMIT','请稍后再试',429)
            if not isinstance(key,str) or not hmac.compare_digest(key,self.key_path.read_text().strip()):self.failures.append(time.time());raise PIMError(401,'PIM_LOGIN_REQUIRED','管理密钥无效')
            token=secrets.token_urlsafe(32);csrf=secrets.token_urlsafe(32)
            with self.db() as db:db.execute('INSERT INTO sessions VALUES (?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),csrf,time.time()+8*3600))
            return token,csrf
    def session(self,token,csrf=None,write=False):
        with self.db() as db:row=db.execute('SELECT csrf,expires FROM sessions WHERE owner=?',(hashlib.sha256((token or '').encode()).hexdigest(),)).fetchone()
        require(row and row[1]>time.time(),'PIM_LOGIN_REQUIRED','请通过本机管理入口登录',401)
        if write:require(isinstance(csrf,str) and hmac.compare_digest(row[0],csrf),'PIM_CSRF','会话校验失败，请刷新页面',403)
        return row[0]
    def sync(self,products):
        with self.lock,self.db() as db:
            for p in products:
                row=db.execute('SELECT sku,brand,mpn,category FROM profiles WHERE id=?',(p['product_id'],)).fetchone();identity=(p['sku'],p['brand'],p.get('manufacturer_part_number') or '',p['category_id'])
                if row is None:
                    db.execute('INSERT INTO profiles VALUES (?,?,?,?,?,?,NULL,1,?)',(p['product_id'],*identity,json.dumps({'description':{},'specifications':{},'allow_placeholder':False}),now()));self.audit(db,p['product_id'],'auto_created',{'sku':p['sku'],'state':'draft; no OE-based media matching'})
                elif tuple(row)!=identity:db.execute('UPDATE profiles SET sku=?,brand=?,mpn=?,category=?,updated=? WHERE id=?',(*identity,now(),p['product_id']))
    def profile(self,pid,db=None):
        require(isinstance(pid,str) and bool(re.fullmatch('[a-f0-9-]{36}',pid)),'PIM_INVALID','商品 ID 无效')
        if db is None:
            with self.db() as conn:return self.profile(pid,conn)
        row=db.execute('SELECT id,sku,brand,mpn,category,content,published,revision,updated FROM profiles WHERE id=?',(pid,)).fetchone();require(row,'PIM_NOT_FOUND','商品资料不存在',404)
        d=dict(zip(['product_id','sku','brand','mpn','category','content','published','revision','updated_at'],row));d['content']=json.loads(d['content']);d['published']=json.loads(d['published']) if d['published'] else None
        d['media']=[self.link(r,db) for r in db.execute('SELECT id,pid,hash,role,position,metadata,version,active,updated FROM links WHERE pid=? AND active=1 ORDER BY position,id',(pid,))]
        d['media'].sort(key=lambda m:(m['role']!='main',m['sort_order']))
        d['missing_media']=not any(m['kind']=='image' and m['file_exists'] for m in d['media']);d['review_state']='published' if d['published'] and d['published']['revision']==d['revision'] else 'draft';d['quality_issues']=self.quality(d)
        candidates=[]
        if d['mpn']:
            for h,b in db.execute("SELECT hash,binding FROM assets WHERE json_extract(binding,'$.scope')='series'"):
                binding=json.loads(b)
                if norm(binding.get('brand'))==norm(d['brand']) and norm(binding.get('mpn'))==norm(d['mpn']):
                    reviewed=db.execute('SELECT published FROM profiles WHERE published IS NOT NULL').fetchall()
                    if any(m.get('hash')==h and m.get('verified') and m.get('source_type') in {'manufacturer_authorized','supplier_authorized'} and m.get('license') for (pub,) in reviewed for m in json.loads(pub)['media']):candidates.append(h)
        d['authorized_match_candidates']=candidates;return d
    def link(self,row,db):
        d=dict(zip(['media_id','product_id','hash','role','sort_order','metadata','version','active','updated_at'],row));d.update(json.loads(d.pop('metadata')))
        asset=db.execute('SELECT kind,mime,info,variants,filename,binding FROM assets WHERE hash=?',(d['hash'],)).fetchone();d.update(kind=asset[0],mime_type=asset[1],info=json.loads(asset[2]),filename=asset[4],binding=json.loads(asset[5]));variants=json.loads(asset[3]);d['url']='/media/'+d['hash']+'/original';d['thumbnail_url']='/media/'+d['hash']+'/thumb' if 'thumb' in variants else d['url'];d['srcset']=', '.join('/media/'+d['hash']+'/'+v+' '+str(variants[v]['width'])+'w' for v in ['small','medium','large'] if v in variants);d['file_exists']=(self.root/variants['original']['file']).is_file();return d
    def quality(self,d):
        issues=[];images=[m for m in d['media'] if m['kind']=='image' and m['file_exists']]
        if not images and not d['content'].get('allow_placeholder'):issues.append('缺少图片；可补图或明确允许类别占位')
        if images and sum(m['role']=='main' for m in images)!=1:issues.append('必须设置且仅设置一张图片主图')
        for m in d['media']:
            if not m.get('verified') or not m.get('license') or not m.get('source'):issues.append('来源、许可或核实状态未完成')
            if not m['file_exists']:issues.append('媒体文件失效')
        return list(dict.fromkeys(issues))
    def list(self,q='',missing=False,page=1):
        with self.db() as db:
            rows=db.execute('SELECT id FROM profiles WHERE sku LIKE ? OR brand LIKE ? OR mpn LIKE ? ORDER BY sku',('%'+q+'%',)*3).fetchall();items=[]
            for (pid,) in rows:
                d=self.profile(pid,db)
                if missing and not d['missing_media']:continue
                items.append({k:d[k] for k in ['product_id','sku','brand','mpn','revision','review_state','missing_media']}|{'media_count':len(d['media'])})
            return {'items':items[(page-1)*30:page*30],'total':len(items),'page':page,'pages':(len(items)+29)//30}
    def binding(self,p,scope):return {'scope':scope,'product_id':p['product_id'] if scope=='sku' else None,'category':p['category'],'brand':p['brand'],'mpn':p['mpn']}
    def compatible(self,b,p):
        if b['scope']=='sku':return b['product_id']==p['product_id']
        if b['scope']=='category':return b['category']==p['category']
        return bool(p['mpn']) and norm(b['brand'])==norm(p['brand']) and norm(b['mpn'])==norm(p['mpn'])
    def prepare(self,pid,f,db):
        p=self.profile(pid,db);require(isinstance(f,dict));role=f.get('role','detail');scope=f.get('scope','sku');require(isinstance(role,str) and isinstance(scope,str) and role in ROLES and scope in SCOPES)
        if f.get('hash'):
            require(isinstance(f['hash'],str) and bool(re.fullmatch('[a-f0-9]{64}',f['hash'])))
            row=db.execute('SELECT hash,binding,kind FROM assets WHERE hash=?',(f['hash'],)).fetchone();require(row,'PIM_MEDIA_NOT_FOUND','媒体哈希不存在',404);require(self.compatible(json.loads(row[1]),p),'PIM_IDENTITY_MISMATCH','媒体属于其他 SKU、品牌/编号或类别',409);require(json.loads(row[1])['scope']==scope,'PIM_IDENTITY_MISMATCH','媒体范围必须与登记范围一致',409);h=row[0];data=None;kind=row[2];mime=None;info=None
        else:
            name=text(f.get('filename',''),180);data=decode(f.get('data_base64'));kind,mime,info=validate_file(name,data);h=hashlib.sha256(data).hexdigest();row=db.execute('SELECT binding FROM assets WHERE hash=?',(h,)).fetchone()
            if row:require(json.loads(row[0])['scope']==scope and self.compatible(json.loads(row[0]),p),'PIM_IDENTITY_MISMATCH','相同文件已登记为其他 SKU 专属或不同类别',409)
        require(role!='main' or kind=='image','PIM_INVALID','主图必须是图片');require(scope!='series' or p['mpn'],'PIM_IDENTITY_MISMATCH','系列媒体需有品牌和制造商编号')
        metadata={k:text(f.get(k,''),2000 if k=='provenance' else 500) for k in ['source','license','alt_zh','alt_ru','provenance']};metadata.update(scope=scope,source_type=f.get('source_type','synthetic'),verified=f.get('verified') is True)
        require(isinstance(metadata['source_type'],str) and metadata['source_type'] in SOURCES);require(metadata['source'] and metadata['license'],'PIM_LICENSE_REQUIRED','必须填写来源和使用许可')
        return {'pid':pid,'hash':h,'data':data,'filename':f.get('filename','existing'),'kind':kind,'mime':mime,'info':info,'binding':self.binding(p,scope),'role':role,'metadata':metadata,'replace_id':f.get('replace_id')}
    def store_asset(self,plan,db):
        existing=db.execute('SELECT binding FROM assets WHERE hash=?',(plan['hash'],)).fetchone()
        if existing:
            require(json.loads(existing[0])['scope']==plan['binding']['scope'] and self.compatible(json.loads(existing[0]),self.profile(plan['pid'],db)),'PIM_IDENTITY_MISMATCH','同批文件不能跨 SKU 或类别复用',409);return
        h=plan['hash'];data=plan['data'];ext=pathlib.Path(plan['filename']).suffix.lower();path=self.objects/(h+ext);path.write_bytes(data);path.chmod(0o600);variants={'original':{'file':str(path.relative_to(self.root)),'mime':plan['mime']}}
        if plan['kind']=='image' and ext!='.svg':
            with Image.open(io.BytesIO(data)) as image:
                image=ImageOps.exif_transpose(image).convert('RGBA' if image.mode in {'RGBA','P'} else 'RGB')
                for key,width in [('thumb',240),('small',480),('medium',960),('large',1600)]:
                    im=image.copy();im.thumbnail((width,width));dest=self.objects/(h+'-'+key+'.webp');im.save(dest,'WEBP',quality=88,method=4);dest.chmod(0o600);variants[key]={'file':str(dest.relative_to(self.root)),'mime':'image/webp','width':im.width,'height':im.height,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest()}
        elif plan['kind']=='image':
            for key,width in [('thumb',240),('small',480),('medium',960),('large',1600)]:
                el=ET.fromstring(data);el.set('width',str(width));el.set('height',str(round(width*plan['info']['height']/plan['info']['width'])));dest=self.objects/(h+'-'+key+'.svg');dest.write_bytes(ET.tostring(el));dest.chmod(0o600);variants[key]={'file':str(dest.relative_to(self.root)),'mime':'image/svg+xml','width':width}
        db.execute('INSERT INTO assets VALUES (?,?,?,?,?,?,?,?)',(h,plan['filename'],plan['kind'],plan['mime'],json.dumps(plan['info']),json.dumps(plan['binding']),json.dumps(variants),now()))
    def commit_plans(self,plans,db):
        result=[]
        for p in plans:
            self.store_asset(p,db);pid=p['pid'];mid=p.get('replace_id') or uid()
            if not p.get('replace_id'):
                same=db.execute('SELECT id FROM links WHERE pid=? AND hash=? AND role=? AND active=1',(pid,p['hash'],p['role'])).fetchone()
                if same:result.append(same[0]);continue
            if p.get('replace_id'):
                old=db.execute('SELECT hash,version FROM links WHERE id=? AND pid=? AND active=1',(mid,pid)).fetchone();require(old,'PIM_MEDIA_NOT_FOUND','待替换媒体不存在',404);self.audit(db,pid,'replace',{'media_id':mid,'before_hash':old[0],'after_hash':p['hash'],'before_version':old[1]});db.execute('UPDATE links SET hash=?,metadata=?,version=version+1,updated=? WHERE id=?',(p['hash'],json.dumps(p['metadata'],ensure_ascii=False),now(),mid))
            else:
                position=db.execute('SELECT COALESCE(MAX(position),-1)+1 FROM links WHERE pid=? AND active=1',(pid,)).fetchone()[0];require(db.execute('SELECT COUNT(*) FROM links WHERE pid=? AND active=1',(pid,)).fetchone()[0]<24,'PIM_LIMIT','每个商品最多 24 个媒体项目')
                if p['role']=='main':db.execute("UPDATE links SET role='detail' WHERE pid=? AND role='main' AND active=1",(pid,))
                db.execute('INSERT INTO links VALUES (?,?,?,?,?,?,1,1,?)',(mid,pid,p['hash'],p['role'],position,json.dumps(p['metadata'],ensure_ascii=False),now()));self.audit(db,pid,'upload',{'media_id':mid,'hash':p['hash'],'role':p['role']})
            db.execute('UPDATE profiles SET revision=revision+1,updated=? WHERE id=?',(now(),pid));result.append(mid)
        return result
    def upload(self,pid,files):
        require(isinstance(files,list) and 1<=len(files)<=24)
        with self.lock,self.db() as db:
            plans=[self.prepare(pid,f,db) for f in files];return self.commit_plans(plans,db)
    def edit(self,pid,body):
        require(isinstance(body,dict) and set(body)<={'content','media','delete_media'});require(not ('media' in body and 'delete_media' in body))
        with self.lock,self.db() as db:
            d=self.profile(pid,db)
            if 'content' in body:
                c=body['content'];require(isinstance(c,dict) and set(c)<={'description','specifications','allow_placeholder'});description=c.get('description',{});specs=c.get('specifications',{});require(isinstance(description,dict) and set(description)<={'zh','ru'});description={k:text(v,4000) for k,v in description.items()};require(isinstance(specs,dict) and set(specs)<=SPEC_KEYS and all(type(v) in {str,int,float,bool} for v in specs.values()));require(type(c.get('allow_placeholder',False)) is bool)
                db.execute('UPDATE profiles SET content=? WHERE id=?',(json.dumps({'description':description,'specifications':specs,'allow_placeholder':c.get('allow_placeholder',False)},ensure_ascii=False),pid))
            if 'media' in body:
                rows=body['media'];require(isinstance(rows,list) and all(isinstance(m,dict) and isinstance(m.get('media_id'),str) for m in rows) and {m['media_id'] for m in rows}=={m['media_id'] for m in d['media']} and len(rows)==len(d['media']))
                for i,m in enumerate(rows):
                    require(m.get('role') in ROLES and type(m.get('verified')) is bool);old=next(v for v in d['media'] if v['media_id']==m['media_id']);require(m['role']!='main' or old['kind']=='image');meta={k:old.get(k) for k in ['scope','source_type','source','license','verified','alt_zh','alt_ru','provenance']};meta.update(verified=m['verified'])
                    for key in ['source','license','alt_zh','alt_ru','provenance']:
                        if key in m:meta[key]=text(m[key],2000 if key=='provenance' else 500)
                    require(meta['source'] and meta['license'],'PIM_LICENSE_REQUIRED','必须填写来源和使用许可')
                    db.execute('UPDATE links SET role=?,position=?,metadata=?,updated=? WHERE id=?',(m['role'],i,json.dumps(meta,ensure_ascii=False),now(),m['media_id']))
            if 'delete_media' in body:
                require(body['delete_media'] in {m['media_id'] for m in d['media']});db.execute('UPDATE links SET active=0,updated=? WHERE id=?',(now(),body['delete_media']))
            db.execute('UPDATE profiles SET revision=revision+1,updated=? WHERE id=?',(now(),pid));self.audit(db,pid,'edit',{'before':{'content':d['content'],'media':[{'media_id':m['media_id'],'hash':m['hash'],'role':m['role'],'version':m['version']} for m in d['media']]},'change':body})
    def publish(self,pids):
        require(isinstance(pids,list) and 1<=len(pids)<=150 and all(isinstance(pid,str) for pid in pids) and len(pids)==len(set(pids)))
        with self.lock,self.db() as db:
            profiles=[self.profile(pid,db) for pid in pids]
            for p in profiles:require(not p['quality_issues'],'PIM_QUALITY','发布校验未通过：'+'；'.join(p['quality_issues']),409)
            for p in profiles:
                snapshot={'content':p['content'],'media':p['media'],'revision':p['revision'],'reviewed_at':now()};db.execute('UPDATE profiles SET published=?,updated=? WHERE id=?',(json.dumps(snapshot,ensure_ascii=False),now(),p['product_id']));self.audit(db,p['product_id'],'publish',snapshot)
    def withdraw(self,pid):
        with self.lock,self.db() as db:self.profile(pid,db);db.execute('UPDATE profiles SET published=NULL WHERE id=?',(pid,));self.audit(db,pid,'withdraw',{})
    def media_public(self,m):
        keys=['media_id','hash','role','sort_order','version','kind','mime_type','url','thumbnail_url','srcset','scope','source_type','source','license','verified','alt_zh','alt_ru','info','updated_at']
        return {k:copy.deepcopy(m.get(k)) for k in keys}|{'is_illustration':m.get('source_type')=='synthetic' or m.get('scope')=='category'}
    def overlay(self,snapshot,preview_id=None):
        with self.db() as db:generation=db.execute('SELECT COALESCE(MAX(id),0) FROM audit').fetchone()[0]
        cache_key=(snapshot['synced_at'],generation,int(time.time()/5))
        if preview_id is None and getattr(self,'_cache_key',None)==cache_key:return self._cache
        result=dict(snapshot);result['products']=[]
        with self.db() as db:profiles={row[0]:json.loads(row[1]) if row[1] else None for row in db.execute('SELECT id,published FROM profiles')};variants={h:json.loads(v) for h,v in db.execute('SELECT hash,variants FROM assets')}
        for raw in snapshot['products']:
            # Overlay replaces top-level fields. Nested source and fitment records are read-only.
            p=dict(raw);pub=profiles.get(p['product_id'])
            if preview_id==p['product_id']:
                draft=self.profile(preview_id);pub={'content':draft['content'],'media':draft['media'],'revision':draft['revision'],'reviewed_at':None}
            p['_pim_published']=pub is not None
            if pub:
                media=[self.media_public(m) for m in pub['media'] if m['hash'] in variants and (self.root/variants[m['hash']]['original']['file']).is_file()];media.sort(key=lambda m:(m['role']!='main',m['sort_order']))
                p['media']=media;p['images']=[{'url':m['url'],'thumbnail_url':m['thumbnail_url'],'srcset':m['srcset'],'view_type':m['role'],'is_illustration':m['is_illustration'],'source_type':m['source_type'],'alt':{'zh':m['alt_zh'],'ru':m['alt_ru']}} for m in media if m['kind']=='image'];p['main_image']=p['images'][0] if p['images'] else None
                p['content_status']={'revision':pub['revision'],'reviewed_at':pub['reviewed_at'],'missing_media':not bool(p['images']),'placeholder':not bool(p['images'])}
                for k in ['description','specifications']:p[k]=dict(p.get(k,{}))|{a:b for a,b in pub['content'].get(k,{}).items() if b not in ('',None)}
            else:p['media']=[];p['images']=[];p['main_image']=None;p['content_status']={'missing_media':True,'placeholder':True,'reviewed_at':None}
            result['products'].append(p)
        if preview_id is None:self._cache_key=cache_key;self._cache=result
        return result
    def resolve_asset(self,h,variant):
        require(bool(re.fullmatch('[a-f0-9]{64}',h)),'PIM_MEDIA_NOT_FOUND','媒体不存在',404)
        with self.db() as db:row=db.execute('SELECT variants FROM assets WHERE hash=?',(h,)).fetchone()
        require(row,'PIM_MEDIA_NOT_FOUND','媒体不存在',404);v=json.loads(row[0]).get(variant);require(v,'PIM_MEDIA_NOT_FOUND','媒体版本不存在',404);path=(self.root/v['file']).resolve();require(self.objects.resolve() in path.parents and path.is_file(),'PIM_MEDIA_NOT_FOUND','媒体文件失效',404);return path,v['mime']
    def import_mapping(self,csv_text,files,execute=False):
        require(isinstance(csv_text,str) and len(csv_text)<=500000);rows=list(csv.DictReader(io.StringIO(csv_text.lstrip('\ufeff'))));require(1<=len(rows)<=300,'PIM_IMPORT_LIMIT','一次导入 1–300 行')
        errors=[];plans=[]
        with self.lock,self.db() as db:
            for i,row in enumerate(rows):
                try:
                    match=db.execute('SELECT id FROM profiles WHERE sku=?',(row.get('sku'),)).fetchone();require(match,'PIM_IDENTITY_MISMATCH','SKU 不存在');p=self.profile(match[0],db)
                    if row.get('brand'):require(norm(row['brand'])==norm(p['brand']),'PIM_IDENTITY_MISMATCH','品牌不匹配')
                    if row.get('mpn'):require(norm(row['mpn'])==norm(p['mpn']),'PIM_IDENTITY_MISMATCH','制造商编号不匹配')
                    f=dict(row);f['verified']=row.get('verified','').lower() in {'1','true','yes'}
                    if row.get('asset_hash'):f['hash']=row['asset_hash']
                    else:require(row.get('file') in files,'PIM_MEDIA_NOT_FOUND','映射文件未上传');f.update(filename=row['file'],data_base64=base64.b64encode(files[row['file']]).decode())
                    plan=self.prepare(p['product_id'],f,db);plans.append(plan)
                except CatalogError as e:errors.append({'row':i+2,'sku':row.get('sku'),'code':e.code,'message':e.message})
            result={'rows':len(rows),'valid_rows':len(plans),'errors':errors,'product_ids':sorted({p['pid'] for p in plans}),'committed':False}
            if errors:return result
            if execute:result['media_ids']=self.commit_plans(plans,db);result['committed']=True;self.audit(db,None,'batch_import',{'rows':len(rows),'product_ids':result['product_ids']})
            return result
    def import_zip(self,data,execute=False):
        require(len(data)<=40*1024*1024,'PIM_FILE_SIZE','ZIP 限 40 MB')
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                infos=z.infolist();require(len(infos)<=500);seen=set();total=0
                for i in infos:
                    p=pathlib.PurePosixPath(i.filename);require(not p.is_absolute() and '..' not in p.parts and '\\' not in i.filename and i.filename.casefold() not in seen and ((i.external_attr>>16)&0o170000)!=0o120000,'PIM_ZIP_INVALID','ZIP 路径、重复项或链接不允许');seen.add(i.filename.casefold());total+=i.file_size;require(total<=80*1024*1024 and i.file_size<=MAX_FILE and i.file_size<=max(1,i.compress_size)*150,'PIM_ZIP_INVALID','ZIP 解压尺寸或压缩比例超限')
                require('manifest.csv' in z.namelist(),'PIM_ZIP_INVALID','ZIP 根目录缺少 manifest.csv');csv_text=z.read('manifest.csv').decode('utf-8-sig');files={i.filename:z.read(i) for i in infos if not i.is_dir() and i.filename!='manifest.csv'}
        except CatalogError:raise
        except Exception:raise PIMError(400,'PIM_ZIP_INVALID','ZIP 或映射内容损坏') from None
        return self.import_mapping(csv_text,files,execute)

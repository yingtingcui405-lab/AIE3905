"""Authenticated local operator routes, separate from public catalog and procurement."""
import base64,json,re,time,urllib.parse
from http.cookies import SimpleCookie
from pim import PIMError,require,decode
from service import public_product,fitment,CatalogError

def session(handler,write=False):
    cookie=SimpleCookie();cookie.load(handler.headers.get('Cookie',''));item=cookie.get('gd_pim_'+str(handler.server.server_port));return handler.server.pim.session(item.value if item else None,handler.headers.get('X-CSRF-Token'),write)
def cookie_header(handler,token):return {'Set-Cookie':f'gd_pim_{handler.server.server_port}={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800'}
def body(handler):
    require(handler.headers.get('Content-Type','').split(';')[0]=='application/json','PIM_JSON','请使用 JSON 请求',415)
    try:length=int(handler.headers.get('Content-Length','0'))
    except ValueError:raise PIMError(400,'PIM_INVALID','请求长度无效') from None
    require(0<length<=56*1024*1024,'PIM_FILE_SIZE','单次请求限 56 MB',413)
    try:data=json.loads(handler.rfile.read(length),parse_constant=lambda _:(_ for _ in ()).throw(ValueError()))
    except (ValueError,UnicodeError):raise PIMError(400,'PIM_INVALID','请求 JSON 损坏') from None
    require(isinstance(data,dict));return data

def refresh(h):
    try:h.server.catalog.ensure()
    except CatalogError:
        with h.server.pim.db() as db:require(db.execute('SELECT COUNT(*) FROM profiles').fetchone()[0]>0,'PIM_SOURCE_UNAVAILABLE','首次同步需要 ERP 可用',503)

def handle_get(h,path,query):
    service=h.server.pim;csrf=session(h);q=urllib.parse.parse_qs(query);get=lambda k,default='':q.get(k,[default])[0]
    if path=='/api/pim/admin/session':data={'csrf_token':csrf,'expires_in_hours':8}
    else:
        refresh(h)
        if path=='/api/pim/admin/products':
            try:page=int(get('page','1'))
            except ValueError:raise PIMError(400,'PIM_INVALID','页码无效') from None
            require(1<=page<=100000 and len(get('q'))<=160);data=service.list(get('q'),get('missing')=='1',page)
        elif path=='/api/pim/admin/audit':
            with service.db() as db:rows=db.execute('SELECT action,details,created FROM audit WHERE pid=? ORDER BY id DESC LIMIT 60',(get('product_id'),)).fetchall()
            data=[{'action':r[0],'details':json.loads(r[1]),'created_at':r[2]} for r in rows]
        elif (m:=re.fullmatch('/api/pim/admin/products/([a-f0-9-]{36})',path)):data=service.profile(m[1])
        elif (m:=re.fullmatch('/api/pim/admin/preview/([a-f0-9-]{36})',path)):
            snapshot=service.overlay(h.server.catalog.snapshot,preview_id=m[1]);p=next((p for p in snapshot['products'] if p['product_id']==m[1]),None);require(p,'PIM_NOT_FOUND','商品不存在',404);data=public_product(p,fitment(p,{},snapshot['vehicles']),True)
        else:raise PIMError(404,'PIM_NOT_FOUND','后台接口不存在')
    h.json_response(200,{'data':data})

def handle_post(h,path):
    h.check_origin(True);data=body(h);service=h.server.pim;headers={}
    if path=='/api/pim/admin/login':
        require(set(data)=={'key'});token,csrf=service.login(data['key']);result={'csrf_token':csrf};headers=cookie_header(h,token)
    else:
        session(h,True);refresh(h)
        if path=='/api/pim/admin/upload':require(set(data)=={'product_id','files'});result={'media_ids':service.upload(data['product_id'],data['files'])}
        elif path=='/api/pim/admin/publish':require(set(data)=={'product_ids'});service.publish(data['product_ids']);result={'published':data['product_ids']}
        elif path=='/api/pim/admin/withdraw':require(set(data)=={'product_id'});service.withdraw(data['product_id']);result={'withdrawn':True}
        elif path=='/api/pim/admin/import':
            require(set(data)<={'csv','files','zip_base64','execute'} and type(data.get('execute',False)) is bool)
            if 'zip_base64' in data:
                try:raw=base64.b64decode(data['zip_base64'],validate=True)
                except Exception:raise PIMError(400,'PIM_ZIP_INVALID','ZIP 编码无效') from None
                result=service.import_zip(raw,data.get('execute',False))
            else:
                files=data.get('files',[]);require(isinstance(files,list) and len(files)<=300 and all(isinstance(f,dict) and isinstance(f.get('filename'),str) and isinstance(f.get('data_base64'),str) for f in files));names=[f.get('filename') for f in files];require(len(names)==len(set(names)));result=service.import_mapping(data.get('csv',''),{f['filename']:decode(f['data_base64']) for f in files},data.get('execute',False))
        elif path=='/api/pim/admin/logout':
            cookie=SimpleCookie();cookie.load(h.headers.get('Cookie',''));token=cookie.get('gd_pim_'+str(h.server.server_port));import hashlib
            if token:
                with service.db() as db:db.execute('DELETE FROM sessions WHERE owner=?',(hashlib.sha256(token.value.encode()).hexdigest(),))
            result={'logged_out':True};headers={'Set-Cookie':f'gd_pim_{h.server.server_port}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'}
        elif (m:=re.fullmatch('/api/pim/admin/products/([a-f0-9-]{36})',path)):service.edit(m[1],data);result=service.profile(m[1])
        else:raise PIMError(404,'PIM_NOT_FOUND','后台接口不存在')
    h.json_response(200,{'data':result},headers)

def serve_media(h,path,query):
    m=re.fullmatch('/media/([a-f0-9]{64})/(original|thumb|small|medium|large)',path);require(m,'PIM_MEDIA_NOT_FOUND','媒体不存在',404)
    preview=urllib.parse.parse_qs(query).get('preview')==['1']
    if preview:session(h)
    else:
        snapshot=h.server.catalog.ensure()
        allowed=any(asset.get('hash')==m[1] for p in h.server.catalog.public_pool(snapshot)
                    for collection in ('media','technical_documents') for asset in p.get(collection,[]))
        require(allowed,'PIM_MEDIA_NOT_FOUND','媒体未公开或商品已下架',404)
    file,mime=h.server.pim.resolve_asset(m[1],m[2]);size=file.stat().st_size;start=0;end=size-1;status=200
    if h.headers.get('Range'):
        r=re.fullmatch(r'bytes=(\d+)-(\d*)',h.headers['Range']);require(r,'PIM_RANGE','不支持的媒体范围',416);start=int(r[1]);end=min(size-1,int(r[2])) if r[2] else size-1;require(0<=start<=end<size,'PIM_RANGE','媒体范围无效',416);status=206
    h.send_response(status);h.common_headers();h.send_header('Content-Type',mime);h.send_header('Content-Length',str(end-start+1));h.send_header('Cache-Control','private, no-store' if preview else 'no-cache');h.send_header('ETag','"'+m[1]+'-'+m[2]+'"');h.send_header('Accept-Ranges','bytes')
    if mime=='application/pdf':h.send_header('Content-Disposition','attachment; filename="technical-document.pdf"')
    if status==206:h.send_header('Content-Range',f'bytes {start}-{end}/{size}')
    h.end_headers()
    if h.command!='HEAD':
        with file.open('rb') as f:
            f.seek(start);left=end-start+1
            while left:
                chunk=f.read(min(left,65536))
                if not chunk:break
                h.wfile.write(chunk);left-=len(chunk)

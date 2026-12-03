import argparse, http.server, json, logging, logging.handlers, mimetypes, pathlib, re, time, urllib.error, urllib.parse, urllib.request, uuid, sys
from adapter import ERPNextAdapter,EnterpriseERPAdapter
from repository import ProductRepository,EnrichmentRepository
from service import CatalogService,CatalogError,validate_query
from openapi import specification
from commerce import CommerceService,CommerceError
from http.cookies import SimpleCookie
from pim import PIMStore
import pim_http

ROOT=pathlib.Path(__file__).resolve().parent;WEBSITE=ROOT.parents[1]
WEB_EXT={'.html','.css','.js','.svg','.png','.jpg','.jpeg','.webp','.gif','.mp4','.webm','.ttf','.woff','.woff2','.ico','.txt','.csv'}

def orders_proxy_route(method,path):
    if method=='GET':
        return path in {'/api/session','/api/profile','/api/orders','/api/places','/api/routes',
                        '/api/staff/session','/api/staff/orders'} or bool(
                            re.fullmatch(r'/api/catalog/media/[a-f0-9]{64}/(?:original|thumb|small|medium|large)',path))
    if method=='POST':
        return path in {'/api/signup','/api/login','/api/logout','/api/staff/login','/api/staff/logout',
                        '/api/addresses','/api/favorites','/api/recent','/api/rfqs'} or bool(
                            re.fullmatch(r'/api/orders/[A-Z0-9-]+/accept',path))
    if method=='PATCH':
        return bool(re.fullmatch(r'/api/addresses/[A-Za-z0-9_-]{1,80}(?:/default)?|/api/staff/orders/[A-Z0-9-]+(?:/tracking)?',path))
    if method=='DELETE':
        return bool(re.fullmatch(r'/api/(?:favorites|addresses)/[A-Za-z0-9_-]{1,80}',path))
    return False

def support_proxy_route(method,path):
    if method=='GET':
        return path in {'/support','/support.css','/support.js','/customer-language.js','/api/support/bootstrap'} or bool(
            re.fullmatch(r'/api/support/customer/[a-f0-9]{32}',path))
    if method=='POST':
        return path=='/api/support/customer' or bool(
            re.fullmatch(r'/api/support/customer/[a-f0-9]{32}/(?:message|handoff)',path))
    return False

class CatalogHTTPServer(http.server.ThreadingHTTPServer):
    # A catalogue page opens many local asset connections at once.
    request_queue_size = 128


class Handler(http.server.BaseHTTPRequestHandler):
    server_version='Catalog/1.0';sys_version=''
    def log_message(self,fmt,*args):pass
    def common_headers(self):
        self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','same-origin');self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://server.arcgisonline.com https://tile.openstreetmap.org; font-src 'self'; media-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'")
    def json_response(self,status,data,extra_headers=None):
        body=json.dumps(data,ensure_ascii=False,allow_nan=False).encode();self.send_response(status);self.common_headers();self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');
        for key,value in (extra_headers or {}).items():self.send_header(key,value)
        self.end_headers()
        if self.command!='HEAD':self.wfile.write(body)
    def check_origin(self,write=False):
        port=self.server.server_port;hosts={f'localhost:{port}',f'127.0.0.1:{port}'}
        if self.headers.get('Host') not in hosts:raise CommerceError(403,'ORIGIN_REJECTED','Invalid host')
        if write and self.headers.get('Origin') not in {'http://'+h for h in hosts}:raise CommerceError(403,'ORIGIN_REJECTED','Same-origin requests are required')
    def shopping_session(self,create=False):
        cookie=SimpleCookie();cookie.load(self.headers.get('Cookie',''));token=cookie.get('gd_session_'+str(self.server.server_port))
        if token is None and self.server.server_port==8091:token=cookie.get('gd_session')
        result=self.server.commerce.session(token.value if token else None,create)
        if create and token is not None and not result['new_token'] and 'gd_session_'+str(self.server.server_port) not in cookie:result['new_token']=token.value
        return result
    def commerce_get(self,path):
        self.check_origin();service=self.server.commerce;session=self.shopping_session(path=='/api/commerce/session');headers={}
        if path=='/api/commerce/session':
            data={'csrf_token':session['csrf'],'simulation':True}
            if session['new_token']:headers['Set-Cookie']='gd_session_'+str(self.server.server_port)+'='+session['new_token']+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000'
        elif path=='/api/commerce/history':data=service.history(session['owner'])
        else:
            match=re.fullmatch(r'/api/commerce/(orders|rfqs)/([0-9a-f-]{36})',path)
            if not match:raise CommerceError(404,'NOT_FOUND','Endpoint not found')
            data=service.get(session['owner'],'order' if match[1]=='orders' else 'rfq',match[2])
        self.json_response(200,{'schema_version':'1.0','data':data},headers)
    def proxy_backend(self,method,base_url,target_path=None,timeout=10):
        upstream=urllib.parse.urlsplit(base_url)
        if upstream.scheme not in {'http','https'} or not upstream.netloc:
            raise RuntimeError('Backend service URL is invalid')
        parsed=urllib.parse.urlsplit(self.path)
        headers={'Host':upstream.netloc,'Accept':self.headers.get('Accept','application/json')}
        for name in ('Cookie','Authorization'):
            value=self.headers.get(name)
            if value:
                headers[name]=value
        if method in {'POST','PATCH','DELETE'}:
            headers['Origin']=upstream.scheme+'://'+upstream.netloc
            for name in ('Content-Type','X-CSRF-Token'):
                value=self.headers.get(name)
                if value:
                    headers[name]=value
        body=None
        if method in {'POST','PATCH','DELETE'}:
            length_header=self.headers.get('Content-Length','0')
            if not length_header.isdigit():
                self.json_response(400,{'error':'Invalid request body length.'})
                return
            length=int(length_header)
            if length>65536 or (method in {'POST','PATCH'} and length==0):
                self.json_response(413,{'error':'Request body is missing or too large.'})
                return
            body=self.rfile.read(length) if length else None
        target=upstream.geturl().rstrip('/')+(target_path or parsed.path)+('?' + parsed.query if parsed.query else '')
        request=urllib.request.Request(target,data=body,headers=headers,method=method)
        try:
            response=urllib.request.urlopen(request,timeout=timeout)
        except urllib.error.HTTPError as error:
            response=error
        except (urllib.error.URLError,TimeoutError,OSError):
            self.json_response(502,{'error':'Customer service is temporarily unavailable.'})
            return
        try:
            payload=response.read(2_097_153)
            if len(payload)>2_097_152:
                self.json_response(502,{'error':'Customer service returned an oversized response.'})
                return
            self.send_response(response.status)
            self.common_headers()
            self.send_header('Content-Type',response.headers.get('Content-Type','application/json; charset=utf-8'))
            self.send_header('Content-Length',str(len(payload)))
            self.send_header('Cache-Control','no-store')
            for cookie in response.headers.get_all('Set-Cookie',[]):
                self.send_header('Set-Cookie',cookie)
            self.end_headers()
            if self.command!='HEAD':
                self.wfile.write(payload)
        finally:
            response.close()
    def proxy_orders(self,method):
        self.proxy_backend(method,self.server.orders_url)
    def proxy_support(self,method):
        path=urllib.parse.urlsplit(self.path).path
        timeout=125 if method=='POST' and path.endswith('/message') else 10
        self.proxy_backend(method,self.server.support_url,'/customer' if path=='/support' else None,timeout)
    def do_HEAD(self):self.do_GET()
    def do_POST(self):
        try:
            self.check_origin(True);path=urllib.parse.urlsplit(self.path).path
            if support_proxy_route('POST',path):
                self.proxy_support('POST');return
            if orders_proxy_route('POST',path):
                self.proxy_orders('POST');return
            if path.startswith('/api/pim/') and self.server.pim:
                pim_http.handle_post(self,path);return
            if not path.startswith('/api/commerce/'):raise CommerceError(405,'READ_ONLY','Catalog and ERP writes are not exposed')
            session=self.shopping_session();service=self.server.commerce;service.authorize(session,self.headers.get('X-CSRF-Token'))
            if self.headers.get('Content-Type','').split(';')[0]!='application/json':raise CommerceError(415,'JSON_REQUIRED','Use JSON')
            try:length=int(self.headers.get('Content-Length','0'))
            except ValueError:raise CommerceError(400,'INVALID_BODY','Invalid body length')
            if not 0<length<=65536:raise CommerceError(413,'INVALID_BODY','Body is empty or too large')
            try:body=json.loads(self.rfile.read(length),parse_constant=lambda _:(_ for _ in ()).throw(ValueError()))
            except (ValueError,UnicodeError):raise CommerceError(400,'INVALID_JSON','Invalid JSON')
            if not isinstance(body,dict):raise CommerceError(400,'INVALID_BODY','JSON object required')
            status=200
            if path=='/api/commerce/preview':
                if set(body)-{'items','mode'} or body.get('mode','cart') not in ['cart','rfq']:raise CommerceError(400,'INVALID_PARAMETER','Invalid preview options')
                data=service.quote(session['owner'],body.get('items'),body.get('mode','cart'))
            elif path=='/api/commerce/bulk-match':
                if set(body)!={'text'}:raise CommerceError(400,'INVALID_PARAMETER','Expected text only')
                data=service.bulk(body['text'])
            elif path in {'/api/commerce/orders','/api/commerce/rfqs'}:
                data,created=service.create(session['owner'],'order' if path.endswith('/orders') else 'rfq',body);status=201 if created else 200
            else:raise CommerceError(404,'NOT_FOUND','Endpoint not found')
            self.json_response(status,{'schema_version':'1.0','data':data})
        except CatalogError as error:self.json_response(error.status,{'schema_version':'1.0','error':{'code':error.code,'message':error.message,'details':getattr(error,'details',None)}})
        except (BrokenPipeError,ConnectionResetError):pass
        except Exception as error:
            logging.getLogger('catalog.http').error('commerce_failed type=%s',type(error).__name__);self.json_response(500,{'schema_version':'1.0','error':{'code':'INTERNAL_ERROR','message':'Request failed'}})
    def reject_write(self):self.json_response(405,{'error':{'code':'READ_ONLY','message':'Method not supported'}})
    do_PUT=do_OPTIONS=reject_write
    def proxy_write(self,method):
        try:
            self.check_origin(True)
            path=urllib.parse.urlsplit(self.path).path
            if support_proxy_route(method,path):
                self.proxy_support(method);return
            if not orders_proxy_route(method,path):
                self.reject_write();return
            self.proxy_orders(method)
        except CommerceError as error:
            self.json_response(error.status,{'error':{'code':error.code,'message':error.message}})
        except (BrokenPipeError,ConnectionResetError):
            pass
        except (RuntimeError,urllib.error.URLError,TimeoutError,OSError):
            self.json_response(502,{'error':'Customer service is temporarily unavailable.'})
    def do_PATCH(self):self.proxy_write('PATCH')
    def do_DELETE(self):self.proxy_write('DELETE')
    def do_GET(self):
        request_id=str(uuid.uuid4());began=time.monotonic();parsed=urllib.parse.urlsplit(self.path);path=urllib.parse.unquote(parsed.path);status=200
        try:
            if len(self.path)>4096:raise CatalogError(400,'INVALID_REQUEST','Request too long')
            self.check_origin()
            if path.startswith('/api/pim/') and self.server.pim:pim_http.handle_get(self,path,parsed.query);return
            if path.startswith('/media/') and self.server.pim:pim_http.serve_media(self,path,parsed.query);return
            if path.startswith('/api/commerce/'):
                if parsed.query:raise CommerceError(400,'INVALID_PARAMETER','Unexpected query')
                self.commerce_get(path);return
            if self.command=='GET' and support_proxy_route('GET',path):
                self.proxy_support('GET');return
            if self.command=='GET' and orders_proxy_route('GET',path):
                self.proxy_orders('GET');return
            if path=='/health':
                self.json_response(200,{'status':'ok','schema_version':'1.0',
                                        'source_system':self.server.catalog.config.get('source_system','unknown')});return
            if path.startswith('/api/'):
                query_values=urllib.parse.parse_qs(parsed.query,keep_blank_values=True)
                if any(len(v)!=1 for v in query_values.values()):raise CatalogError(400,'INVALID_PARAMETER','Duplicate query parameter')
                query={k:v[0] for k,v in query_values.items() if v[0]!=''}
                if path=='/api/catalog/openapi.json':self.json_response(200,specification());return
                service=self.server.catalog
                if path in ['/api/catalog/products','/api/catalog/search','/api/catalog/fitment']:
                    compact=query.pop('compact',None)
                    if compact not in (None,'1'):raise CatalogError(400,'INVALID_PARAMETER','compact must be 1')
                    data,meta=service.list(query,compact=compact=='1')
                elif path=='/api/catalog/compare':
                    ids=query.get('ids','').split(',')
                    if set(query)!={'ids'} or not 2<=len(ids)<=4 or len(ids)!=len(set(ids)):raise CatalogError(400,'INVALID_PARAMETER','Compare 2 to 4 unique products')
                    data=[];meta={}
                    for pid in ids:
                        product,meta=service.detail(pid,{});data.append(product)
                elif path in ['/api/catalog/categories','/api/catalog/brands']:
                    if query:raise CatalogError(400,'INVALID_PARAMETER','This endpoint accepts no filters')
                    data,meta=service.facets(path.rsplit('/',1)[1])
                elif path=='/api/catalog/vehicles':
                    options_only=query.pop('options_only',None)
                    if options_only not in (None,'1'):raise CatalogError(400,'INVALID_PARAMETER','options_only must be 1')
                    data,meta=service.vehicles(query,include_vehicles=options_only is None)
                else:
                    match=re.fullmatch(r'/api/catalog/products/([0-9a-f-]{36})(?:/(alternatives|availability|price))?',path)
                    if not match:raise CatalogError(404,'NOT_FOUND','Endpoint not found')
                    try:uuid.UUID(match[1])
                    except ValueError:raise CatalogError(404,'PRODUCT_NOT_FOUND','Product not found') from None
                    data,meta=service.detail(match[1],query)
                    if match[2]:data=data[match[2]]
                self.json_response(200,{'schema_version':'1.0','data':data,'meta':meta|{'request_id':request_id}});return
            if path in {'/customer','/customer/'}:
                self.serve_file('/assets/modules/orders/index.html');return
            if path in {'/customer/logistics','/customer/logistics/'}:
                target='/logistics.html'+('?' + parsed.query if parsed.query else '')
                self.send_response(302);self.send_header('Location',target);self.end_headers();return
            if path=='/customer/staff':
                self.serve_file('/assets/modules/orders/staff.html');return
            self.serve_file(path)
        except CatalogError as error:
            status=error.status;self.json_response(status,{'schema_version':'1.0','error':{'code':error.code,'message':error.message},'meta':{'request_id':request_id}})
        except (BrokenPipeError,ConnectionResetError):status=499
        except Exception as error:
            status=500;logging.getLogger('catalog.http').error('request_failed id=%s type=%s',request_id,type(error).__name__)
            self.json_response(500,{'schema_version':'1.0','error':{'code':'INTERNAL_ERROR','message':'Catalog request failed'},'meta':{'request_id':request_id}})
        finally:logging.getLogger('catalog.http').info('request id=%s method=%s path=%s status=%s duration_ms=%s',request_id,self.command,path[:180].replace('\n',''),status,int((time.monotonic()-began)*1000))
    def serve_file(self,path):
        if path.startswith('/assets/catalog/gallery/'):
            gallery=getattr(self.server.catalog,'gallery',None)
            target=gallery.asset_path(path) if hasattr(gallery,'asset_path') else None
            if target is None:raise CatalogError(404,'NOT_FOUND','Image not available')
            self.stream_file(target)
            return
        if path=='/':path='/index.html'
        if '\\' in path or '\x00' in path or '..' in pathlib.PurePosixPath(path).parts:raise CatalogError(404,'NOT_FOUND','Not found')
        relative=path.lstrip('/');parts=pathlib.PurePosixPath(relative).parts
        allowed=relative in {'index.html','products.html','product.html','logistics.html','procurement.html','pim-admin.html'} or (parts and parts[0] in {'assets','css','js'})
        target=(WEBSITE/relative).resolve()
        if not allowed or WEBSITE not in target.parents or target.suffix.lower() not in WEB_EXT or not target.is_file():raise CatalogError(404,'NOT_FOUND','Not found')
        if parts[0] in {'assets','css','js'} and (WEBSITE/parts[0]).resolve() not in target.parents:raise CatalogError(404,'NOT_FOUND','Not found')
        self.stream_file(target)

    def stream_file(self,target):
        size=target.stat().st_size;start=0;end=size-1;status=200
        if self.headers.get('Range'):
            match=re.fullmatch(r'bytes=(\d*)-(\d*)',self.headers['Range'])
            if not match or not any(match.groups()):raise CatalogError(416,'INVALID_RANGE','Invalid range')
            if match[1]:start=int(match[1]);end=min(size-1,int(match[2])) if match[2] else size-1
            else:start=max(0,size-int(match[2]))
            if start>=size or end<start:raise CatalogError(416,'INVALID_RANGE','Invalid range')
            status=206
        self.send_response(status);self.common_headers();self.send_header('Content-Type',mimetypes.guess_type(target)[0] or 'application/octet-stream');self.send_header('Content-Length',str(end-start+1));self.send_header('Cache-Control','no-cache');self.send_header('Accept-Ranges','bytes')
        if status==206:self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
        self.end_headers()
        if self.command!='HEAD':
            with target.open('rb') as stream:
                stream.seek(start);remaining=end-start+1
                while remaining:
                    chunk=stream.read(min(65536,remaining))
                    if not chunk:break
                    self.wfile.write(chunk);remaining-=len(chunk)

def create_server(config,adapter=None,repository_path=None):
    if config['host']!='127.0.0.1':raise ValueError('This local research service only binds loopback')
    if adapter is None:
        if config['adapter']=='erpnext':adapter=ERPNextAdapter(config,ROOT/'.secrets/erp-readonly.json')
        elif config['adapter']=='enterprise':adapter=EnterpriseERPAdapter(config['enterprise_url'],config['enterprise_mapping'],enrichment=EnrichmentRepository(ROOT/config['enrichment_db']) if config.get('enrichment_db') else None)
        elif config['adapter']=='real_erpnext':
            sys.path.insert(0,str(WEBSITE/'real_parts/tools'))
            from real_adapter import RealERPAdapter
            adapter=RealERPAdapter(config,WEBSITE/'real_parts/.secrets/erp-readonly.json')
        else:raise ValueError('Unknown adapter')
    repository_path=repository_path or config.get('repository_path')
    repository=ProductRepository(repository_path or ROOT/'runtime/catalog.sqlite')
    service=CatalogService(adapter,repository,config)
    server=CatalogHTTPServer((config['host'],config['port']),Handler);server.catalog=service;server.commerce=CommerceService(pathlib.Path(repository_path).with_name("commerce.sqlite") if repository_path else ROOT/"runtime/commerce.sqlite",service);server.orders_url=config.get('orders_url','http://127.0.0.1:8092');server.support_url=config.get('support_url','http://127.0.0.1:8765');server.daemon_threads=True;server.pim=None
    if config.get('pim_enabled'):
        server.pim=PIMStore(config.get('pim_directory') or ROOT/'runtime/pim');service.content=server.pim
        if config.get('gallery_demo_enabled'):
            from gallery_match import DemoGallery
            service.gallery=DemoGallery(ROOT/'gallery_demo',server.pim)
        if config.get('real_gallery_enabled'):
            sys.path.insert(0,str(WEBSITE/'real_parts/tools'))
            from real_gallery import RealGallery
            service.gallery=RealGallery(WEBSITE/'real_parts/gallery',server.pim,enterprise=True)
    return server

def main():
    p=argparse.ArgumentParser();p.add_argument('--config',default=str(ROOT/'config/catalog.json'));p.add_argument('--port',type=int);args=p.parse_args()
    config=json.loads(pathlib.Path(args.config).read_text())
    if args.port:config['port']=args.port
    (ROOT/'runtime').mkdir(exist_ok=True)
    log=logging.handlers.RotatingFileHandler(ROOT/'runtime/catalog.log',maxBytes=3000000,backupCount=3);log.setFormatter(logging.Formatter('%(asctime)s %(name)s %(levelname)s %(message)s'))
    logging.basicConfig(level=logging.INFO,handlers=[log])
    server=create_server(config)
    try:server.catalog.ensure()
    except CatalogError:logging.getLogger('catalog.sync').warning('startup_degraded')
    print(f"Catalog listening on http://localhost:{config['port']}/products.html",flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
if __name__=='__main__':main()

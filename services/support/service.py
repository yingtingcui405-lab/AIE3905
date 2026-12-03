"""FastAPI application and single-process Uvicorn entry point."""
import argparse
import asyncio
from contextlib import asynccontextmanager, contextmanager
import os
from pathlib import Path
import secrets
import socket
import threading
import urllib.parse
import webbrowser

from fastapi import Depends, FastAPI, Request
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
import uvicorn

from server import App, AppError, ROOT, MAX_BODY, load_json
from routes import Routes, SECURITY_HEADERS


@contextmanager
def data_lock(directory):
    """Lock before recovery/initialization; multiple workers must never share this store."""
    directory=Path(directory);directory.mkdir(parents=True,exist_ok=True)
    handle=(directory/'.instance.lock').open('a+b')
    try:
        try:
            if os.name=='nt':
                import msvcrt
                handle.seek(0)
                if not handle.read(1):handle.write(b'0');handle.flush()
                handle.seek(0);msvcrt.locking(handle.fileno(),msvcrt.LK_NBLCK,1)
            else:
                import fcntl
                fcntl.flock(handle.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
        except OSError:
            raise RuntimeError('Data directory is already in use. Run exactly one application process.') from None
        yield
    finally:
        handle.close()


def verify_request(request, app):
    port=request.scope['server'][1]
    allowed={f'127.0.0.1:{port}',f'localhost:{port}'}
    if request.headers.get('host','') not in allowed:
        raise AppError('只允许通过本机地址访问。',403,'host_rejected')
    origin=request.headers.get('origin')
    if (origin and origin not in {'http://'+h for h in allowed}) or request.headers.get('sec-fetch-site')=='cross-site':
        raise AppError('不允许跨站访问。',403,'origin_rejected')
    if request.method=='POST':
        user=app.auth.identity(request.headers)
        expected=user['csrf'] if user else app.csrf_token
        if not secrets.compare_digest(request.headers.get('x-csrf-token','').encode(),expected.encode()):
            raise AppError('页面安全令牌已失效，请刷新页面。',403,'csrf_rejected')
        if request.headers.get('content-type','').split(';',1)[0].strip().lower()!='application/json':
            raise AppError('请求需使用 JSON 格式。',415,'content_type')


async def read_body(request):
    length=request.headers.get('content-length')
    if length is not None:
        try:size=int(length)
        except ValueError:raise AppError('请求长度无效。') from None
        if size<1 or size>MAX_BODY:raise AppError('请求为空或超过 32 MB。',413,'body_too_large')
    raw=bytearray()
    async def consume():
        async for chunk in request.stream():
            if len(raw)+len(chunk)>MAX_BODY:raise AppError('请求超过 32 MB。',413,'body_too_large')
            raw.extend(chunk)
    try:
        await asyncio.wait_for(consume(),timeout=30)
    except asyncio.TimeoutError:raise AppError('请求上传超时。',408,'request_timeout') from None
    if not raw:raise AppError('请求为空。',413,'body_too_large')
    def parse():
        try:
            body=load_json(raw.decode('utf-8-sig'))
            if not isinstance(body,dict):raise ValueError()
            return body
        except (ValueError,UnicodeError):raise AppError('JSON 格式无效或存在重复字段。') from None
    return await run_in_threadpool(parse)


def create_app(app=None, data_dir=None):
    @asynccontextmanager
    async def lifespan(api):
        if app is not None:
            api.state.business=app
            yield
        else:
            with data_lock(data_dir or ROOT/'data'):
                business=await run_in_threadpool(App,data_dir)
                api.state.business=business
                try:yield
                finally:await run_in_threadpool(business.close)

    api=FastAPI(title='AutoParts Desk',docs_url=None,redoc_url=None,openapi_url=None,lifespan=lifespan)

    @api.middleware('http')
    async def security_headers(request,call_next):
        response=await call_next(request)
        response.headers.update(SECURITY_HEADERS)
        return response

    @api.exception_handler(AppError)
    async def app_error(request,exc):
        result={'error':exc.message,'code':exc.code}
        if exc.details is not None:result['details']=exc.details
        if exc.session is not None:result['session']=exc.session
        return Routes.send(exc.status,result)

    @api.exception_handler(HTTPException)
    async def http_error(request,exc):
        return Routes.send(exc.status_code,{'error':'不支持的请求方法或入口。','code':'http_error'})

    @api.exception_handler(Exception)
    async def unexpected(request,exc):
        return Routes.send(500,{'error':'服务处理失败，请重试。','code':'internal_error'})

    async def context(request: Request):
        business=request.app.state.business
        await run_in_threadpool(verify_request,request,business)
        body=await read_body(request) if request.method=='POST' else {}
        return business,body

    async def endpoint(request: Request, ctx=Depends(context)):
        business,body=ctx
        path=request.scope['path']  # ASGI already percent-decodes the path once.
        if path=='/healthz' and request.method=='GET':
            return Routes.send(200,{'status':'ok','service':'autoparts-desk','runtime':'fastapi-uvicorn'})
        query=urllib.parse.parse_qs(request.url.query,keep_blank_values=True)
        routes=Routes(business,request.headers,request.client.host if request.client else 'unknown')
        return await run_in_threadpool(routes.dispatch,path,query,body,request.method=='POST')

    # Explicit route registration keeps existing URLs and request contracts intact.
    paths={
        '/healthz':['GET'], '/api/auth/bootstrap':['GET'], '/api/auth/login':['POST'],
        '/api/auth/logout':['POST'], '/api/auth/password':['POST'],
        '/api/auth/users':['GET','POST'], '/api/auth/users/{uid}':['POST'],
        '/api/support/bootstrap':['GET'], '/api/support/customer':['POST'],
        '/api/support/customer/{sid}':['GET'], '/api/support/customer/{sid}/{action}':['POST'],
        '/api/support/agent':['GET'], '/api/support/agent/{sid}':['GET'],
        '/api/support/agent/{sid}/{action}':['POST'], '/api/bootstrap':['GET'],
        '/api/settings':['GET','POST'], '/api/settings/test':['POST'],
        '/api/knowledge':['GET','POST'], '/api/knowledge/preview':['POST'], '/api/knowledge/{article_id}':['POST'],
        '/api/erp-sync':['GET','POST'], '/api/products':['GET'], '/api/products/import':['POST'], '/api/products/{sku}':['GET'],
        '/api/sessions':['GET','POST'], '/api/sessions/{sid}':['GET'],
        '/api/sessions/{sid}/export':['GET'], '/api/sessions/{sid}/{action}':['POST'],
        '/api/chat':['POST'], '/api/chat/retry':['POST'], '/api/issues':['GET','POST'],
        '/api/issues/{iid}':['POST'], '/api/import-template':['GET']
    }
    for path,methods in paths.items():api.add_api_route(path,endpoint,methods=methods)
    static_paths=('/','/index.html','/customer','/agent','/login','/accounts','/app.js','/styles.css','/favicon.svg','/support.js','/support.css','/auth.js','/knowledge','/knowledge.js','/customer-language.js','/shared.js',
        *('/assets/modules/support/'+name for name in ('support.js','support.css','auth.js','shared.js','app.js','styles.css','knowledge.js','customer-language.js')))
    for path in static_paths:
        api.add_api_route(path,endpoint,methods=['GET'])
    # Unknown paths retain the default-deny administrative boundary.
    api.add_api_route('/{unmatched:path}',endpoint,methods=['GET','POST'])
    return api


class UvicornService:
    """Socket-backed harness retained for the existing HTTP integration tests."""
    def __init__(self,app,port=0):
        self.socket=socket.socket(socket.AF_INET,socket.SOCK_STREAM)
        self.socket.bind(('127.0.0.1',port));self.socket.listen(128)
        self.server_port=self.socket.getsockname()[1]
        self.server=uvicorn.Server(uvicorn.Config(create_app(app),host='127.0.0.1',port=self.server_port,
            workers=1,proxy_headers=False,access_log=False,log_level='critical',timeout_graceful_shutdown=130))
    def serve_forever(self):self.server.run(sockets=[self.socket])
    def shutdown(self):self.server.should_exit=True
    def server_close(self):
        # Socket closes when Uvicorn finishes; do not interrupt active responses.
        if not self.server.started:self.socket.close()


def main():
    parser=argparse.ArgumentParser(description='AutoParts FastAPI + Uvicorn service (single process)')
    parser.add_argument('--port',type=int,default=8765)
    parser.add_argument('--data-dir',type=Path,default=ROOT/'data')
    parser.add_argument('--open',action='store_true')
    args=parser.parse_args()
    if not 1<=args.port<=65535:parser.error('port must be between 1 and 65535')
    url=f'http://127.0.0.1:{args.port}'
    print('AutoParts FastAPI + Uvicorn: '+url,flush=True)
    config=uvicorn.Config(create_app(data_dir=args.data_dir),host='127.0.0.1',port=args.port,
        workers=1,proxy_headers=False,access_log=False,server_header=False,timeout_graceful_shutdown=130)
    runner=uvicorn.Server(config)
    stopped=threading.Event()
    if args.open:
        def open_when_ready():
            while not stopped.wait(0.1):
                if runner.started:
                    webbrowser.open(url)
                    return
        threading.Thread(target=open_when_ready,daemon=True).start()
    try:runner.run()
    finally:stopped.set()
    return 0 if runner.started else 1


if __name__=='__main__':raise SystemExit(main())

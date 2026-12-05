"""Synchronous application handlers, called through FastAPI's worker pool."""
import re
import urllib.parse
from server import ROOT, AppError, dumps
from starlette.responses import Response

SECURITY_HEADERS = {
    'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer', 'X-Frame-Options':'DENY',
    'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'"
}

class Routes:
    def __init__(self, app, headers, peer):
        self.app,self.headers,self.peer=app,headers,peer

    @staticmethod
    def send(status,data,content_type='application/json; charset=utf-8',download=None,cookie=None):
        raw=dumps(data).encode('utf-8') if content_type.startswith('application/json') and not isinstance(data,bytes) else data
        headers=dict(SECURITY_HEADERS)
        headers['Content-Type']=content_type
        if download:headers['Content-Disposition']='attachment; filename="'+download+'"'
        if cookie is not None:headers['Set-Cookie']=cookie
        return Response(raw,status_code=status,headers=headers)

    def dispatch(self,path,query,body,write):
        user=self.app.auth.identity(self.headers)
        if path=='/api/auth/bootstrap' and not write:
            return self.send(200,{'user':{k:v for k,v in user.items() if k!='csrf'} if user else None,'csrf_token':user['csrf'] if user else self.app.csrf_token})
        if path=='/api/auth/login' and write:
            result,token=self.app.auth.login(body,self.peer)
            return self.send(200,result,cookie='parts_staff='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800')
        if path.startswith('/api/auth/'):
            user=self.app.auth.require(self.headers)
            if path=='/api/auth/logout' and write:
                self.app.auth.logout(self.headers)
                return self.send(200,{'ok':True},cookie='parts_staff=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
            if path=='/api/auth/password' and write:
                result=self.app.auth.change_password(user,body)
                return self.send(200,result,cookie='parts_staff=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
            self.app.auth.require(self.headers,('admin',))
            if path=='/api/auth/users':
                return self.send(200,self.app.auth.create(body) if write else self.app.auth.users())
            account=re.fullmatch(r'/api/auth/users/([a-f0-9]{32})',path)
            if account and write:return self.send(200,self.app.auth.update(account[1],body,user))
            raise AppError('入口不存在。',404,'not_found')
        if path.startswith('/api/support/'):
            if path=='/api/support/bootstrap' and not write:
                return self.send(200,{'csrf_token':user['csrf'] if user else self.app.csrf_token})
            return self.send(200,self.app.support.route(path,write,body,self.headers))
        if path == '/api/erp-sync':
            self.app.auth.require(self.headers, ('admin',))
            from sync_erp_parts import history, synchronize
            if write:
                return self.send(200, synchronize(self.app.db_path))
            with self.app.db() as db:
                return self.send(200, {'items': history(db)})
        if path == '/api/knowledge/preview' and write:
            self.app.auth.require(self.headers, ('admin',))
            return self.send(200, self.app.preview_knowledge(body.get('question')))
        if path == '/api/knowledge' or re.fullmatch(r'/api/knowledge/[a-f0-9]{32}', path):
            self.app.auth.require(self.headers, ('admin',) if write else ('admin', 'agent'))
            if write:
                return self.send(200, self.app.save_knowledge(body, path.removeprefix('/api/knowledge').strip('/') or None))
            if path == '/api/knowledge':
                return self.send(200, self.app.knowledge(query.get('q', [''])[0].strip()))
        # Deny by default: every legacy API is administrative, except product reads.
        if path.startswith('/api/'):
            roles=('admin','agent') if not write and (path=='/api/products' or path.startswith('/api/products/')) else ('admin',)
            self.app.auth.require(self.headers,roles)
        if not write:
            if path=='/api/bootstrap':
                result=self.app.bootstrap();result['csrf_token']=user['csrf']
                return self.send(200,result)
            if path=='/api/settings': return self.send(200,self.app.settings())
            if path=='/api/products': return self.send(200,self.app.products(query.get('q',[''])[0],query.get('category',[''])[0],query.get('page',['1'])[0]))
            if path.startswith('/api/products/'):
                sku = path[len('/api/products/'):]
                return self.send(200,self.app.product(sku,include_timestamp=True))
            if path=='/api/sessions': return self.send(200,{'items':self.app.list_sessions()})
            if path=='/api/issues': return self.send(200,self.app.issues())
            if path=='/api/import-template':
                template=ROOT/'import-template.json';result=template.read_bytes() if template.exists() else dumps({'products':self.app.examples()[:1]}).encode('utf-8')
                return self.send(200,result,download='parts-import-template.json')
            match=re.fullmatch(r'/api/sessions/([a-f0-9]{32})(/export)?',path)
            if match:
                if match[2]: return self.send(200,self.app.export(match[1]),'text/markdown; charset=utf-8','conversation-'+match[1]+'.md')
                return self.send(200,self.app.session(match[1]))
            if path.startswith('/assets/modules/support/'):
                path = '/' + path.removeprefix('/assets/modules/support/')
            allowed={'/parts':'parts.html','/parts.js':'parts.js','/parts.css':'parts.css','/customer-language.js':'customer-language.js','/knowledge':'knowledge.html','/knowledge.js':'knowledge.js','/':'index.html','/index.html':'index.html','/app.js':'app.js','/styles.css':'styles.css','/favicon.svg':'favicon.svg','/customer':'customer.html','/agent':'agent.html','/support.js':'support.js','/support.css':'support.css','/login':'login.html','/accounts':'accounts.html','/auth.js':'auth.js','/shared.js':'shared.js'}
            if path in allowed:
                f=ROOT/'static'/allowed[path]
                if path in ('/','/index.html','/agent','/accounts','/knowledge','/parts'):
                    if not user:f=ROOT/'static'/'login.html'
                    elif path in ('/','/index.html','/accounts') and user['role']!='admin':
                        raise AppError('此页面仅管理员可访问，请前往 /agent 接待顾客。',403,'forbidden')
                if f.exists():
                    types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'}
                    return self.send(200,f.read_bytes(),types[f.suffix])
        else:
            if path=='/api/settings': return self.send(200,self.app.save_settings(body))
            if path=='/api/settings/test':
                api_key=body.get('api_key')
                self.app.complete([{'role':'system','content':'你是 API 连接测试。只回复：连接成功。'},{'role':'user','content':'请确认连接。'}],api_key=api_key)
                return self.send(200,{'ok':True,'message':'DeepSeek 官方 API 已成功返回有效回复。'})
            if path=='/api/products/import': return self.send(200,self.app.import_products(body))
            if path=='/api/sessions': return self.send(200,self.app.new_session())
            if path=='/api/chat': return self.send(200,self.app.chat(body))
            if path=='/api/chat/retry': return self.send(200,self.app.chat(body,True))
            if path=='/api/issues': return self.send(200,self.app.save_issue(body))
            match=re.fullmatch(r'/api/issues/([a-f0-9]{32})',path)
            if match: return self.send(200,self.app.update_issue(match[1],body))
            match=re.fullmatch(r'/api/sessions/([a-f0-9]{32})/(activate|select)',path)
            if match:
                result=self.app.activate(match[1]) if match[2]=='activate' else self.app.select(match[1],body.get('sku'))
                return self.send(200,result)
        raise AppError('入口不存在。',404,'not_found')

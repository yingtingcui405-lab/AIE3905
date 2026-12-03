"""Route/origin/cookie regression checks using independent local upstreams."""
import http.client
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from deployment.gateway import create_server

class Echo(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self): self.reply()
    def do_POST(self): self.reply()
    def reply(self):
        body = self.rfile.read(int(self.headers.get('Content-Length','0'))).decode()
        data = dict(path=self.path, host=self.headers.get('Host'), origin=self.headers.get('Origin'),
                    cookie=self.headers.get('Cookie'), csrf=self.headers.get('X-CSRF-Token'),
                    forwarded=self.headers.get('X-Forwarded-Host'), body=body, status='ok')
        raw=json.dumps(data).encode()
        self.send_response(200); self.send_header('Content-Length',str(len(raw)))
        self.send_header('Content-Type','application/json'); self.send_header('Set-Cookie','test=1; HttpOnly; SameSite=Lax; Path=/')
        self.end_headers(); self.wfile.write(raw)

class GatewayTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.servers=[]
        for _ in range(3):
            srv=ThreadingHTTPServer(('127.0.0.1',0),Echo)
            cls.servers.append(srv); threading.Thread(target=srv.serve_forever,daemon=True).start()
        cls.gateway=create_server(0,*(s.server_port for s in cls.servers))
        threading.Thread(target=cls.gateway.serve_forever,daemon=True).start()
    @classmethod
    def tearDownClass(cls):
        for s in [cls.gateway,*cls.servers]: s.shutdown(); s.server_close()
    def request(self,path,method='GET',headers=None):
        c=http.client.HTTPConnection('127.0.0.1',self.gateway.server_port,timeout=3)
        c.request(method,path,body='{}' if method=='POST' else None,headers=headers or {})
        r=c.getresponse(); data=json.loads(r.read()); status=r.status; cookie=r.getheader('Set-Cookie'); c.close()
        return status,data,cookie
    def test_routes(self):
        for public,index,private in [('/products.html',0,'/products.html'),('/api/catalog/products?q=HU%20816',0,'/api/catalog/products?q=HU%20816'),('/account',1,'/'),('/account/logistics',1,'/logistics'),('/staff/orders',1,'/staff'),('/api/orders/session',1,'/api/session'),('/support',2,'/customer'),('/staff/support',2,'/agent'),('/staff/support/knowledge',2,'/knowledge'),('/api/support-auth/bootstrap',2,'/api/auth/bootstrap'),('/api/support-admin/settings',2,'/api/settings'),('/api/support-admin/knowledge',2,'/api/knowledge'),('/api/support/bootstrap',2,'/api/support/bootstrap'),('/assets/modules/support/shared.js',2,'/shared.js'),('/assets/modules/support/styles.css',2,'/styles.css'),('/assets/modules/support/support.css',2,'/support.css'),('/assets/modules/support/support.js',2,'/support.js'),('/assets/modules/support/customer-language.js',2,'/customer-language.js'),('/assets/modules/support/app.js',2,'/app.js'),('/assets/modules/support/knowledge.js',2,'/knowledge.js')]:
            with self.subTest(path=public):
                status,data,_=self.request(public)
                self.assertEqual(status,200); self.assertEqual(data['path'],private)
                self.assertEqual(data['host'],f'127.0.0.1:{self.servers[index].server_port}')
    def test_legacy_support_pages_redirect_to_unified_routes(self):
        routes=[('/agent','/staff/support'),('/knowledge','/staff/support/knowledge'),
                ('/login','/staff/support/login'),('/accounts','/staff/support/accounts')]
        for public,target in routes:
            with self.subTest(path=public):
                c=http.client.HTTPConnection('127.0.0.1',self.gateway.server_port,timeout=3)
                c.request('GET',public+'?lang=zh')
                response=c.getresponse(); response.read()
                self.assertEqual(response.status,302)
                self.assertEqual(response.getheader('Location'),target+'?lang=zh')
                c.close()
    def test_same_origin_write_preserves_security(self):
        status,data,cookie=self.request('/api/orders/rfqs','POST',{'Origin':f'http://localhost:{self.gateway.server_port}','Cookie':'session=abc','X-CSRF-Token':'proof','X-Forwarded-Host':'evil.invalid'})
        self.assertEqual(status,200); self.assertEqual(data['cookie'],'session=abc'); self.assertEqual(data['csrf'],'proof')
        self.assertEqual(data['origin'],f'http://127.0.0.1:{self.servers[1].server_port}')
        self.assertIsNone(data['forwarded']); self.assertIn('HttpOnly',cookie)
    def test_cross_origin_write_rejected(self):
        self.assertEqual(self.request('/api/orders/rfqs','POST',{'Origin':'https://evil.invalid'})[0],403)
        self.assertEqual(self.request('/api/orders/rfqs','POST')[0],403)
    def test_host_rebinding_rejected(self):
        self.assertEqual(self.request('/api/orders/session',headers={'Host':'evil.invalid'})[0],403)
    def test_private_support_files_rejected(self):
        self.assertEqual(self.request('/assets/modules/support/config.json')[0],404)
        self.assertEqual(self.request('/assets/modules/support/%2e%2e/data')[0],400)
    def test_health(self):
        status,data,_=self.request('/api/site/health'); self.assertEqual(status,200)
        self.assertTrue(all(data['services'].values()))

if __name__=='__main__': unittest.main()

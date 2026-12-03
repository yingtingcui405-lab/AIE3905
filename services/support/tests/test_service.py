"""ASGI migration regressions: real HTTP concurrency and lifecycle boundaries."""
import asyncio
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
import urllib.request
import urllib.error
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from server import App,AppError,make_server
from service import create_app,read_body

class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix='service-test-')
        self.addCleanup(self.temp.cleanup)
        self.app=App(self.temp.name,seed=False)
        self.http=make_server(self.app)
        self.worker=threading.Thread(target=self.http.serve_forever,daemon=True);self.worker.start()
        self.addCleanup(self.stop)
        self.base='http://127.0.0.1:'+str(self.http.server_port)
    def stop(self):
        self.http.shutdown();self.worker.join(5);self.http.server_close()
        self.assertFalse(self.worker.is_alive())
    def call(self,path,body=None,headers=None,raw=None):
        h={'Content-Type':'application/json','X-CSRF-Token':self.app.csrf_token}
        h.update(headers or {})
        data=raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        req=urllib.request.Request(self.base+path,data=data,headers=h)
        try:res=urllib.request.urlopen(req,timeout=3)
        except urllib.error.HTTPError as e:res=e
        with res:return res.status,res.read(),res.headers
    def test_real_uvicorn_health_and_request_contract(self):
        code,raw,headers=self.call('/healthz')
        self.assertEqual(code,200);self.assertEqual(json.loads(raw)['runtime'],'fastapi-uvicorn')
        self.assertEqual(headers['X-Content-Type-Options'],'nosniff')
        self.assertEqual(self.call('/api/support/customer',raw=b'{"a":1,"a":2}')[0],400)
        self.assertEqual(self.call('/api/support/customer',raw=b'[]')[0],400)
        self.assertEqual(self.call('/api/support/customer',raw=b'{}',headers={'Content-Type':'text/plain'})[0],415)
        self.assertEqual(self.call('/healthz',headers={'Host':'attacker.invalid'})[0],403)
        self.assertEqual(self.call('/api/support/customer',{},headers={'Origin':'https://evil.invalid'})[0],403)
    def test_slow_model_does_not_block_health_or_human_takeover(self):
        entered,release=threading.Event(),threading.Event()
        def slow(messages, **options):entered.set();release.wait(5);return ('obsolete answer','test')
        self.app.complete=slow
        _,raw,_=self.call('/api/support/customer',{})
        created=json.loads(raw);sid=created['thread']['id']
        guest={'Authorization':'Bearer '+created['token']}
        password=(Path(self.temp.name)/'initial-admin.txt').read_text(encoding='utf-8').splitlines()[1].split('：',1)[1]
        info,token=self.app.auth.login({'username':'admin','password':password},'test')
        staff={'Cookie':'parts_staff='+token,'X-CSRF-Token':info['csrf_token']}
        results=[]
        job=threading.Thread(target=lambda:results.append(self.call('/api/support/customer/'+sid+'/message',{'content':'查看配件','request_id':'service-test-request'},guest)))
        job.start()
        try:
            self.assertTrue(entered.wait(2))
            self.assertEqual(self.call('/healthz')[0],200)
            self.assertEqual(self.call('/api/support/agent/'+sid+'/claim',{},staff)[0],200)
        finally:release.set();job.join(5)
        self.assertEqual(results[0][0],200)
        self.assertNotIn('obsolete answer',results[0][1].decode())
        self.assertEqual(self.app.support.get(sid)['status'],'human')

class LifecycleTests(unittest.TestCase):
    def test_lifespan_initializes_once_and_refuses_second_owner(self):
        with tempfile.TemporaryDirectory(prefix='lifecycle-test-') as directory:
            async def check():
                first=create_app(data_dir=directory)
                async with first.router.lifespan_context(first):
                    self.assertTrue((Path(directory)/'workbench.sqlite3').exists())
                    second=create_app(data_dir=directory)
                    with self.assertRaises(RuntimeError):
                        async with second.router.lifespan_context(second):pass
                third=create_app(data_dir=directory)
                async with third.router.lifespan_context(third):
                    self.assertEqual(len(third.state.business.auth.users()['items']),1)
            asyncio.run(check())
    def test_chunked_body_limit_and_empty_body(self):
        class FakeRequest:
            headers={}
            async def stream(self):
                yield b'12345'
                yield b'67890'
        with patch('service.MAX_BODY',8):
            with self.assertRaises(AppError) as error:asyncio.run(read_body(FakeRequest()))
            self.assertEqual(error.exception.status,413)

if __name__=='__main__':unittest.main()

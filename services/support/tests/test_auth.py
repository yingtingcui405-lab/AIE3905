"""HTTP-level permission matrix and account lifecycle regression tests."""
import json
import tempfile
import threading
import unittest
import urllib.request
import urllib.error
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from server import App,make_server

class AuthTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(prefix='auth-test-')
        self.addCleanup(self.tmp.cleanup)
        self.app=App(self.tmp.name,seed=False)
        self.server=make_server(self.app)
        self.worker=threading.Thread(target=self.server.serve_forever,daemon=True);self.worker.start()
        self.addCleanup(self.stop)
        self.base='http://127.0.0.1:'+str(self.server.server_port)
        self.password=(Path(self.tmp.name)/'initial-admin.txt').read_text(encoding='utf-8').splitlines()[1].split('：',1)[1]
        self.admin=self.login('admin',self.password)
        status,account,_=self.call('/api/auth/users',{'username':'service','password':'Service-password-123','role':'agent'},self.admin)
        self.assertEqual(status,200)
        self.agent_id=account['id']
        self.agent=self.login('service','Service-password-123')
    def stop(self):
        self.server.shutdown();self.server.server_close();self.worker.join()
    def call(self,path,body=None,session=None,extra=None):
        headers={'Content-Type':'application/json','X-CSRF-Token':session['csrf_token'] if session else self.app.csrf_token}
        if session:headers['Cookie']=session['cookie']
        if extra:headers.update(extra)
        req=urllib.request.Request(self.base+path,data=None if body is None else json.dumps(body).encode(),headers=headers)
        try:response=urllib.request.urlopen(req)
        except urllib.error.HTTPError as e:response=e
        with response:
            raw=response.read().decode('utf-8')
            return response.status,json.loads(raw) if response.headers.get_content_type()=='application/json' else raw,response.headers
    def login(self,name,password):
        status,data,headers=self.call('/api/auth/login',{'username':name,'password':password})
        self.assertEqual(status,200,data)
        data['cookie']=headers['Set-Cookie'].split(';')[0]
        self.assertIn('HttpOnly',headers['Set-Cookie']);self.assertIn('SameSite=Strict',headers['Set-Cookie'])
        return data
    def test_management_permission_matrix(self):
        sid=self.app.list_sessions()[0]['id']
        reads=['/api/bootstrap','/api/settings','/api/sessions','/api/sessions/'+sid,'/api/sessions/'+sid+'/export','/api/issues','/api/import-template','/api/auth/users']
        for path in reads:
            self.assertEqual(self.call(path)[0],401,path)
            self.assertEqual(self.call(path,session=self.agent)[0],403,path)
            self.assertEqual(self.call(path,session=self.admin)[0],200,path)
        writes=['/api/settings','/api/settings/test','/api/products/import','/api/sessions','/api/chat','/api/chat/retry','/api/issues','/api/sessions/'+sid+'/activate','/api/sessions/'+sid+'/select','/api/auth/users']
        for path in writes:
            self.assertEqual(self.call(path,{},self.agent)[0],403,path)
            self.assertEqual(self.call(path,{})[0],401,path)
        self.assertEqual(self.call('/api/products')[0],401)
        self.assertEqual(self.call('/api/products',session=self.agent)[0],200)
        self.assertEqual(self.call('/api/support/agent')[0],401)
        self.assertEqual(self.call('/api/support/agent',session=self.agent)[0],200)
        self.assertEqual(self.call('/api/not-yet-implemented')[0],401)
    def test_customer_cannot_read_other_conversations_or_impersonate_staff(self):
        _,one,_=self.call('/api/support/customer',{})
        _,two,_=self.call('/api/support/customer',{})
        auth={'Authorization':'Bearer '+one['token']}
        own='/api/support/customer/'+one['thread']['id']
        other='/api/support/customer/'+two['thread']['id']
        self.assertEqual(self.call(own,extra=auth)[0],200)
        self.assertEqual(self.call(other,extra=auth)[0],403)
        self.assertEqual(self.call(other+'/handoff',{},extra=auth)[0],403)
        self.assertEqual(self.call(own+'/claim',{},extra=auth)[0],403)
        self.assertEqual(self.call('/api/settings',extra=auth)[0],401)
        self.assertEqual(self.call('/api/support/agent',extra=auth)[0],401)
        self.assertEqual(self.call(own,session=self.admin)[0],403)
    def test_logout_expiry_csrf_and_old_token_rejection(self):
        self.assertEqual(self.call('/api/auth/logout',{},self.agent,{'X-CSRF-Token':self.app.csrf_token})[0],403)
        self.assertEqual(self.call('/api/auth/logout',{},self.agent)[0],200)
        self.assertEqual(self.call('/api/support/agent',session=self.agent)[0],401)
        with self.app.db() as db:db.execute('UPDATE staff_sessions SET expires=0')
        self.assertEqual(self.call('/api/settings',session=self.admin)[0],401)
        self.assertEqual(self.call('/api/support/agent',extra={'Authorization':'Bearer old-shared-token'})[0],401)
    def test_disable_and_reset_revoke_sessions(self):
        path='/api/auth/users/'+self.agent_id
        self.assertEqual(self.call(path,{'active':False},self.admin)[0],200)
        self.assertEqual(self.call('/api/support/agent',session=self.agent)[0],401)
        self.assertEqual(self.call('/api/auth/login',{'username':'service','password':'Service-password-123'})[0],401)
        self.assertEqual(self.call(path,{'active':True},self.admin)[0],200)
        user=self.login('service','Service-password-123')
        self.assertEqual(self.call(path,{'password':'Replaced-password-456'},self.admin)[0],200)
        self.assertEqual(self.call('/api/support/agent',session=user)[0],401)
        self.login('service','Replaced-password-456')
        self.assertEqual(self.call('/api/auth/users/'+self.admin['user']['id'],{'active':False},self.admin)[0],400)
    def test_password_change_storage_and_login_throttle(self):
        self.assertEqual(self.call('/api/auth/password',{'old_password':'wrong','password':'New-password-456'},self.agent)[0],403)
        self.assertEqual(self.call('/api/auth/password',{'old_password':'Service-password-123','password':'New-password-456'},self.agent)[0],200)
        self.assertEqual(self.call('/api/support/agent',session=self.agent)[0],401)
        self.login('service','New-password-456')
        with self.app.db() as db:
            user=db.execute('SELECT password_hash FROM staff_users WHERE username=?',('service',)).fetchone()[0]
            tokens=[r[0] for r in db.execute('SELECT token_hash FROM staff_sessions')]
        self.assertNotIn('New-password-456',user)
        self.assertNotIn(self.admin['cookie'].split('=')[1],tokens)
        for _ in range(10):self.assertEqual(self.call('/api/auth/login',{'username':'service','password':'wrong'})[0],401)
        self.assertEqual(self.call('/api/auth/login',{'username':'service','password':'wrong'})[0],429)
    def test_page_gates_and_no_password_hash_in_account_list(self):
        for path in ('/','/agent','/accounts'):
            self.assertIn('员工账号登录',self.call(path)[1])
        self.assertEqual(self.call('/accounts',session=self.agent)[0],403)
        self.assertEqual(self.call('/',session=self.agent)[0],403)
        self.assertEqual(self.call('/agent',session=self.agent)[0],200)
        self.assertNotIn('password',str(self.call('/api/auth/users',session=self.admin)[1]))
        self.assertEqual(self.call('/data/initial-admin.txt')[0],404)

if __name__=='__main__':unittest.main()

"""Handoff acceptance tests; no real upstream calls or production data."""
import tempfile
import threading
import unittest
from unittest.mock import patch
from io import BytesIO
import uuid
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import App, AppError, make_server
from catalog_client import part_number, product_context
import json
import urllib.request
import urllib.error

class SupportTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(prefix='support-test-')
        self.app=App(self.tmp.name, seed=False)
        self.app.complete=lambda messages, **options: ('{"status":"answer","reply":"请提供具体车型与年款。"}', 'test')
        self.support=self.app.support
        password=(Path(self.tmp.name)/'initial-admin.txt').read_text(encoding='utf-8').splitlines()[1].split('：',1)[1]
        _,token=self.app.auth.login({'username':'admin','password':password},'test')
        self.admin={'Cookie':'parts_staff='+token}
        created=self.support.route('/api/support/customer', True, {}, {})
        self.sid=created['thread']['id']
        self.guest={'Authorization':'Bearer '+created['token']}
    def tearDown(self):
        self.tmp.cleanup()
    def call(self, action='', body=None, admin=False):
        return self.support.route('/api/support/'+('agent/' if admin else 'customer/')+self.sid+('/'+action if action else ''),bool(action),body or {},self.admin if admin else self.guest)
    def message(self, content, admin=False, rid=None):
        return self.call('message',{'content':content,'request_id':rid or uuid.uuid4().hex},admin)
    def test_language_switch_on_existing_chat(self):
        for language, question, expected in [
            ('en', 'What is the manufacturer part number?', 'full SKU'),
            ('ru', 'Какой артикул производителя?', 'полный SKU'),
            ('zh-CN', '厂家件号是什么？', '厂家件号'),
        ]:
            body = {'content': question, 'language': language, 'request_id': uuid.uuid4().hex}
            result = self.call('message', body)
            self.assertEqual(result['id'], self.sid)
            self.assertIn(expected, result['messages'][-1]['content'])
            with patch.object(self.app, 'complete', return_value=('{"status":"answer","reply":"ok"}', 'test')) as complete:
                body.update(content='Compatibility?', request_id=uuid.uuid4().hex)
                self.call('message', body)
                prompt = complete.call_args.args[0][0]['content']
                self.assertIn({'en':'英语','ru':'俄语','zh-CN':'简体中文'}[language]+'回答', prompt)
        result = self.call('message', {'content':'Позовите оператора', 'language':'ru', 'request_id':uuid.uuid4().hex})
        self.assertEqual(result['status'], 'waiting')

    def test_scope_dispositions_and_safe_history(self):
        from support import SCOPE_NOTICES
        secret_reply = 'discarded model draft'
        for lang in ('zh-CN', 'en', 'ru'):
            for status in ('off_topic', 'clarify'):
                with patch.object(self.app, 'complete', return_value=(json.dumps({'status':status,'reply':secret_reply}), 'test')) as model:
                    body = {'language':lang,'content':'Test question','request_id':uuid.uuid4().hex}
                    thread = self.call('message', body)
                    self.assertEqual(thread['messages'][-1]['content'], SCOPE_NOTICES[status][lang])
                    self.assertNotIn(secret_reply, str(self.call()))
                    self.assertNotIn(secret_reply, str(model.call_args))
                    self.assertEqual(model.call_count, 1)
                    self.assertTrue(model.call_args.kwargs['json_object'])
                    self.assertEqual(self.call('message',body), thread)
                    self.assertEqual(model.call_count, 1)

    def test_malformed_scope_result_hands_off(self):
        with patch.object(self.app,'complete',return_value=('{"status":"answer","status":"unknown","reply":"discard me"}','test')):
            result = self.message('想了解价格')
        self.assertEqual(result['status'], 'waiting')
        self.assertNotIn('discard me',str(self.call()))

    def test_full_lifecycle_and_persistence(self):
        self.assertEqual(self.message('需要刹车片')['messages'][-1]['role'],'bot')
        self.assertEqual(self.call('handoff')['status'],'waiting')
        self.assertEqual(self.message('2020 年款')['messages'][-1]['role'],'customer')
        self.assertEqual(self.call('claim',admin=True)['status'],'human')
        self.assertEqual(self.message('您好，我来核对。',True)['messages'][-1]['role'],'human')
        self.assertEqual(self.call()['messages'][-1]['content'],'您好，我来核对。')
        self.assertEqual(self.call('resume',admin=True)['status'],'bot')
        self.assertEqual(self.message('还需要什么资料')['messages'][-1]['role'],'bot')
        self.call('close',admin=True)
        with self.assertRaises(AppError): self.message('不能再发送')
        restored=App(self.tmp.name,seed=False)
        self.assertEqual(restored.support.get(self.sid)['status'],'closed')
    def test_auth_and_customer_isolation(self):
        for path in ('/api/support/agent','/api/support/customer/'+self.sid):
            with self.assertRaises(AppError):self.support.route(path,False,{}, {'Authorization':'Bearer invalid'})
        with self.assertRaises(AppError):self.call('claim')
        with self.assertRaises(AppError):self.message('未接入不能回复',True)
        other=self.support.route('/api/support/customer',True,{}, {})
        with self.assertRaises(AppError):self.support.route('/api/support/customer/'+other['thread']['id'],False,{},self.guest)
    def test_keyword_and_failure_handoff(self):
        self.assertEqual(self.message('申请退款')['status'],'waiting')
        self.call('resume',admin=True)
        def fail(messages, **options):raise AppError('upstream failed')
        self.app.complete=fail
        result=self.message('请核对配件')
        self.assertEqual(result['status'],'waiting')
        self.assertNotIn('upstream failed',str(result))

    def test_catalog_context_survives_handoff_and_new_product(self):
        def lookup(pid):
            return {'product_id':pid, 'sku':'SKU-'+pid, 'manufacturer_part_number':'001-L'}
        with patch('support.product_context', side_effect=lookup):
            first, second = [self.support.route('/api/support/customer', True, {'product_id':pid}, {})
                             for pid in ('A', 'B')]
        self.sid = first['thread']['id']
        self.guest = {'Authorization':'Bearer '+first['token']}
        with patch.object(self.app, 'complete', return_value=('请核对件号。','test')) as model:
            for question in ('厂家件号是什么？', '这件的厂家件号是什么？'):
                result = self.message(question)
                self.assertIn('001-L', result['messages'][-1]['content'])
                self.assertEqual(result['status'], 'bot')
        model.assert_not_called()
        self.call('handoff')
        self.assertEqual(self.call('claim', admin=True)['product']['sku'], 'SKU-A')
        self.assertEqual(second['thread']['product']['sku'], 'SKU-B')

    def test_catalog_unavailable_preserves_handoff(self):
        with patch('support.product_context', return_value={'product_id':'A','error':'商品目录暂不可用'}):
            result = self.support.route('/api/support/customer', True, {'product_id':'A'}, {})
        self.assertEqual(result['thread']['status'], 'waiting')
        self.assertNotIn('sku', result['thread']['product'])

    def test_lookup_from_general_chat_and_handoff(self):
        product = {'product_id':'A', 'sku':'SKU-001', 'manufacturer_part_number':'00123'}
        with patch('support.search_number', return_value=[product]) as search, patch('support.product_context', return_value=product):
            result = self.message('请查厂家件号 00123')
        search.assert_called_once_with('00123')
        self.assertEqual(result['product'], product)
        self.call('handoff')
        self.assertEqual(self.call('claim',admin=True)['product'], product)

    def test_ambiguous_lookup_waits_for_sku(self):
        options = [{'sku':sku,'name':'测试零件','brand':'A'} for sku in ('0001-L','0001-R')]
        with patch('support.search_number', return_value=options), patch.object(self.app,'complete') as model:
            result = self.message('OE 00123')
        model.assert_not_called()
        self.assertIsNone(result['product'])
        self.assertIn('0001-R', result['messages'][-1]['content'])

    def test_catalog_detail_contract(self):
        self.assertEqual(part_number('请查厂家件号 0 242 240 715，库存呢？'), '0 242 240 715')
        self.assertEqual(part_number('0 242 240 715'), '0 242 240 715')
        data = {'product_id':'part-3', 'sku':'003', 'manufacturer_part_number':'003-L',
                'price':None, 'availability':{'quantity_available':None}}
        with patch('catalog_client.urllib.request.urlopen',
                   return_value=BytesIO(json.dumps({'data':data}).encode())) as fetch:
            product = product_context('part-3')
        self.assertTrue(fetch.call_args.args[0].endswith('/api/catalog/products/part-3'))
        self.assertEqual(product['manufacturer_part_number'], '003-L')
        self.assertIsNone(product['price'])
        self.assertIsNone(product['availability']['quantity_available'])
        with patch('catalog_client.urllib.request.urlopen',
                   return_value=BytesIO(json.dumps({'data':data}).encode())):
            self.assertIn('error', product_context('another-part'))
    def test_deduplication(self):
        rid=uuid.uuid4().hex
        result=self.message('咨询配件',rid=rid)
        self.assertEqual(len(self.message('咨询配件',rid=rid)['messages']),len(result['messages']))
        with self.assertRaises(AppError):self.message('另一问题',rid=rid)
    def test_restart_recovers_interrupted_reply(self):
        with self.app.db() as db:
            self.support.add(db,self.sid,uuid.uuid4().hex,'customer','中断的提问')
        restored=App(self.tmp.name,seed=False)
        self.assertEqual(restored.support.get(self.sid)['status'],'waiting')
    def test_takeover_during_inflight_ai(self):
        entered,release=threading.Event(),threading.Event()
        errors=[]
        def slow(messages, **options):entered.set();release.wait(5);return ('迟到的机器人回答','test')
        self.app.complete=slow
        def send():
            try:self.message('咨询配件')
            except Exception as e:errors.append(e)
        worker=threading.Thread(target=send);worker.start()
        try:
            self.assertTrue(entered.wait(3))
            with self.assertRaises(AppError):self.message('同时发送')
            self.call('claim',admin=True)
            self.message('人工已核对',True)
            self.call('resume',admin=True)
        finally:release.set();worker.join(5)
        self.assertFalse(errors)
        self.assertNotIn('迟到的机器人回答',str(self.call()))
    def test_http_routes_and_csrf(self):
        http=make_server(self.app)
        worker=threading.Thread(target=http.serve_forever,daemon=True);worker.start()
        base='http://127.0.0.1:'+str(http.server_port)
        try:
            for path in ('/customer','/agent','/support.js','/support.css','/assets/modules/support/knowledge.js',
                         '/assets/modules/support/support.js','/assets/modules/support/support.css',
                         '/assets/modules/support/shared.js','/assets/modules/support/customer-language.js'):
                with urllib.request.urlopen(base+path) as response:self.assertEqual(response.status,200)
            with urllib.request.urlopen(base+'/customer') as response:
                page=response.read().decode()
                self.assertIn('/assets/modules/support/support.css',page)
                self.assertLess(page.index('/assets/modules/support/shared.js'),page.index('/assets/modules/support/support.js'))
            request=urllib.request.Request(base+'/agent',headers=self.admin)
            with urllib.request.urlopen(request) as response:
                page=response.read().decode()
                self.assertIn('/assets/modules/support/support.css',page)
                self.assertLess(page.index('/assets/modules/support/shared.js'),page.index('/assets/modules/support/support.js'))
                self.assertIn('data-route="knowledge"',page)
            request=urllib.request.Request(base+'/knowledge',headers=self.admin)
            with urllib.request.urlopen(request) as response:
                page=response.read().decode()
                self.assertIn('/assets/modules/support/shared.js',page)
                self.assertIn('data-route="agent"',page)
            request=urllib.request.Request(base+'/',headers=self.admin)
            with urllib.request.urlopen(request) as response:
                page=response.read().decode()
                self.assertIn('/assets/modules/support/styles.css',page)
                self.assertLess(page.index('/assets/modules/support/shared.js'),page.index('/assets/modules/support/app.js'))
                self.assertIn('/assets/modules/support/knowledge.js',page)
                self.assertIn('data-route="agent"',page)
            req=urllib.request.Request(base+'/api/support/customer',data=b'{}',headers={'Content-Type':'application/json'})
            with self.assertRaises(urllib.error.HTTPError) as caught:urllib.request.urlopen(req)
            self.assertEqual(caught.exception.code,403)
            caught.exception.close()
            with urllib.request.urlopen(base+'/api/support/bootstrap') as response:self.assertIn('csrf_token',json.load(response))
            req=urllib.request.Request(base+'/api/support/customer/'+self.sid,headers=self.guest)
            with urllib.request.urlopen(req) as response:self.assertEqual(json.load(response)['id'],self.sid)
        finally:http.shutdown();http.server_close();worker.join()

if __name__=='__main__':unittest.main()

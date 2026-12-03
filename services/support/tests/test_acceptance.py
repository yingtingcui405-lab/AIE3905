"""Isolated acceptance tests. No real API requests or production data are used."""
import copy
import io
import json
import os
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import server

TEST_KEY = "sk-isolated-acceptance-key-never-use-in-production-0123456789"


class MockTransport:
    """Only injected from tests; deliberately not a user-facing demo provider."""
    def __init__(self):
        self.calls = []
        self.fail = False
        self.delay = 0
        self.finish_reason = "stop"
        self.result = "[隔离测试接口结果] 尚无已核实适配依据，请补充车型、年款、发动机型号及原厂编号。"

    def __call__(self, payload, key):
        self.calls.append((copy.deepcopy(payload), key))
        if self.delay:
            time.sleep(self.delay)
        if self.fail:
            body = json.dumps({"error": {"message": "upstream failure " + TEST_KEY}}).encode()
            raise urllib.error.HTTPError("https://api.deepseek.com/chat/completions", 503, "Unavailable", {}, io.BytesIO(body))
        return {"id": "mock-only", "choices": [{"index": 0, "message": {"role": "assistant", "content": self.result}, "finish_reason": self.finish_reason}]}


def product(sku="PART-00001", name="测试刹车片", category="制动系统", **overrides):
    p = {"sku": sku, "name": name, "category": category, "oe_numbers": [], "fitment_status": "unverified", "price": None, "stock": None, "is_example": False}
    p.update(overrides)
    return p


class AcceptanceTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ)
        self.env.start()
        self.addCleanup(self.env.stop)
        os.environ.pop("DEEPSEEK_API_KEY", None)
        self.temp = tempfile.TemporaryDirectory(prefix="autoparts-test-", dir=os.environ.get("AUTOPARTS_TEST_TMP"))
        self.addCleanup(self.temp.cleanup)
        self.addCleanup(self.stop_app)
        self.transport = MockTransport()
        self.start_app()

    def test_knowledge_reaches_both_llm_entry_points(self):
        os.environ['DEEPSEEK_API_KEY'] = TEST_KEY
        article = {'title':'库存核对', 'content':'公开测试条目', 'model_enabled':True}
        saved = self.app.save_knowledge(article)
        self.app.save_knowledge({'title':'库存核对', 'content':'员工私有测试条目'})
        self.app.save_knowledge({'title':'停车路线', 'content':'不相关测试条目', 'model_enabled':True})
        query = 'How do I check stock?'
        self.call('POST','/api/chat', {'session_id':self.sid,'request_id':uuid.uuid4().hex,'content':query})
        guest = self.app.support.route('/api/support/customer', True, {}, {})
        self.transport.result = json.dumps({'status':'answer', 'reply':'Уточните артикул.'})
        path = '/api/support/customer/' + guest['thread']['id'] + '/message'
        headers = {'Authorization':'Bearer ' + guest['token']}
        customer = self.app.support.route(path, True, {'content':'Есть в наличии?', 'language':'ru', 'request_id':uuid.uuid4().hex}, headers)
        self.assertEqual(len(self.transport.calls), 2)
        self.assertEqual(self.transport.calls[-1][0]['response_format'], {'type':'json_object'})
        for payload, _ in self.transport.calls:
            messages = payload['messages']
            self.assertIn('公开测试条目', messages[-2]['content'])
            self.assertNotIn('私有测试条目', str(messages))
            self.assertNotIn('不相关测试条目', str(messages))
        self.app.save_knowledge(dict(article,version=saved['version'],model_enabled=False),saved['id'])
        self.assertEqual(self.app.knowledge_references(query), [])
        self.assertNotIn('evidence', customer['messages'][-1])
        _, staff = self.call('GET','/api/support/agent/'+guest['thread']['id'])
        work = self.app.session(self.sid)['messages'][-1]['evidence']
        for evidence in (work, staff['messages'][-1]['evidence']):
            self.assertEqual(evidence['articles'][0]['version'],saved['version'])
            self.assertEqual(evidence['articles'][0]['id'],saved['id'])
            self.assertEqual(evidence['articles'][0]['excerpt'],'公开测试条目')
        self.assertEqual(staff['messages'][-1]['evidence']['decision'],'answer')


    def start_app(self):
        self.app = server.App(Path(self.temp.name), transport=self.transport, seed=False)
        self.http = server.make_server(self.app, port=0)
        self.thread = threading.Thread(target=self.http.serve_forever, daemon=True)
        self.thread.start()
        self.base = "http://127.0.0.1:%s" % self.http.server_port
        password=(Path(self.temp.name)/'initial-admin.txt').read_text(encoding='utf-8').splitlines()[1].split('：',1)[1]
        _,token=self.app.auth.login({'username':'admin','password':password},'test')
        self.cookie='parts_staff='+token
        status, self.bootstrap = self.call("GET", "/api/bootstrap")
        self.assertEqual(status, 200)
        self.csrf = self.bootstrap["csrf_token"]
        self.sid = self.bootstrap["session"]["id"]

    def stop_app(self):
        if getattr(self, "http", None):
            self.http.shutdown()
            self.http.server_close()
            self.thread.join(timeout=3)
            self.http = None
        if getattr(self, "app", None) and callable(getattr(self.app, "close", None)):
            self.app.close()

    def call(self, method, path, body=None, headers=None, raw=False):
        h = {"Content-Type": "application/json"}
        if hasattr(self, 'cookie'): h['Cookie']=self.cookie
        if hasattr(self, "csrf"):
            h["X-CSRF-Token"] = self.csrf
        h.update(headers or {})
        data = None if body is None else json.dumps(body, ensure_ascii=False, allow_nan=False).encode("utf-8")
        req = urllib.request.Request(self.base + path, data=data, headers=h, method=method)
        try:
            response = urllib.request.urlopen(req, timeout=30)
        except urllib.error.HTTPError as e:
            response = e
        with response:
            status = response.code
            blob = response.read()
        if raw:
            return status, blob.decode("utf-8-sig")
        return status, json.loads(blob.decode("utf-8-sig"))

    def config(self):
        settings = {"model": "deepseek-flash"}
        if os.name == "nt":
            settings["api_key"] = TEST_KEY
        else:
            os.environ["DEEPSEEK_API_KEY"] = TEST_KEY
        status, config = self.call("POST", "/api/settings", settings)
        self.assertEqual(status, 200, config)
        self.assertTrue(config["configured"])
        self.assertEqual(config["key_source"], "saved" if os.name == "nt" else "environment")
        self.assertNotIn(TEST_KEY, json.dumps(config))
        return config

    def test_connection_uses_temporary_key_without_persisting(self):
        status, result = self.call("POST", "/api/settings/test", {"api_key": TEST_KEY})
        self.assertEqual(status, 200, result)
        self.assertEqual(self.transport.calls[-1][1], TEST_KEY)
        self.assertFalse(self.app.settings()["configured"])
        self.assertNotIn(TEST_KEY, json.dumps(result))

    def import_products(self, items):
        status, payload = self.call("POST", "/api/products/import", {"products": items})
        self.assertEqual(status, 200, payload)
        return payload

    def session(self):
        status, value = self.call("GET", "/api/sessions/" + self.sid)
        self.assertEqual(status, 200)
        return value

    def send(self, content, request_id=None):
        rid = request_id or str(uuid.uuid4())
        status, payload = self.call("POST", "/api/chat", {"session_id": self.sid, "content": content, "request_id": rid})
        return status, payload, rid

    def test_10000_products_search_filter_and_server_pagination(self):
        items = [product("LOAD-%05d" % i, "隔离负载配件%05d" % i, "制动系统" if i % 2 == 0 else "滤清系统") for i in range(10000)]
        begin = time.perf_counter()
        imported = self.import_products(items)
        import_ms = (time.perf_counter() - begin) * 1000
        self.assertEqual(imported["created"], 10000)
        begin = time.perf_counter()
        status, first = self.call("GET", "/api/products?page=1")
        self.assertEqual(status, 200)
        self.assertEqual(first["total"], 10000)
        self.assertEqual(first["page_size"], 20)
        self.assertEqual(first["pages"], 500)
        self.assertEqual(len(first["items"]), 20)
        status, last = self.call("GET", "/api/products?page=500")
        self.assertEqual(len(last["items"]), 20)
        self.assertFalse({p["sku"] for p in first["items"]} & {p["sku"] for p in last["items"]})
        status, exact = self.call("GET", "/api/products?q=LOAD-09999")
        self.assertEqual(exact["total"], 1)
        self.assertEqual(exact["items"][0]["sku"], "LOAD-09999")
        query = urllib.parse.urlencode({"q": "隔离负载配件09999"})
        self.assertEqual(self.call("GET", "/api/products?" + query)[1]["total"], 1)
        query = urllib.parse.urlencode({"category": "制动系统", "page": 250})
        status, filtered = self.call("GET", "/api/products?" + query)
        self.assertEqual(filtered["total"], 5000)
        self.assertEqual(len(filtered["items"]), 20)
        self.assertTrue(all(p["category"] == "制动系统" for p in filtered["items"]))
        query_ms = (time.perf_counter() - begin) * 1000
        print("\nLOAD_TEST: 10000 isolated products; import %.1f ms; five search/page queries %.1f ms" % (import_ms, query_ms))

    def test_import_is_atomic_and_upsert_preserves_absent_products(self):
        self.import_products([product("KEEP"), product("UPDATE", "旧名称")])
        result = self.import_products([product("UPDATE", "新名称"), product("NEW")])
        self.assertEqual((result["created"], result["updated"]), (1, 1))
        self.assertEqual(self.call("GET", "/api/products")[1]["total"], 3)
        self.assertEqual(self.call("GET", "/api/products/UPDATE")[1]["name"], "新名称")
        status, error = self.call("POST", "/api/products/import", {"products": [product("MUST-NOT-EXIST"), product("BAD", stock=-1)]})
        self.assertGreaterEqual(status, 400)
        self.assertTrue(error.get("details"), error)
        self.assertEqual(self.call("GET", "/api/products")[1]["total"], 3)
        self.assertEqual(self.call("GET", "/api/products/MUST-NOT-EXIST")[0], 404)
        status, error = self.call("POST", "/api/products/import", {"products": [product("DUP"), product("DUP")]})
        self.assertGreaterEqual(status, 400)
        self.assertEqual(self.call("GET", "/api/products")[1]["total"], 3)

    def test_verified_fitment_requires_evidence(self):
        status, error = self.call("POST", "/api/products/import", {"products": [product("BAD-VERIFIED", fitment_status="verified")]})
        self.assertGreaterEqual(status, 400)
        self.assertEqual(self.call("GET", "/api/products")[1]["total"], 0)
        template_status, template = self.call("GET", "/api/import-template")
        self.assertEqual(template_status, 200)
        self.assertTrue(template["products"])
        for item in template["products"]:
            self.assertEqual(item["fitment_status"], "unverified")
            self.assertTrue(item["is_example"])
            self.assertIsNone(item["price"])
            self.assertIsNone(item["stock"])

    def test_no_key_never_produces_assistant_reply(self):
        self.assertFalse(self.bootstrap["settings"]["configured"])
        status, error, rid = self.send("这款配件能装吗？")
        self.assertGreaterEqual(status, 400)
        self.assertIn("error", error)
        messages = self.session()["messages"]
        self.assertEqual(len(messages), 1)
        self.assertEqual(messages[0]["role"], "user")
        self.assertEqual(messages[0]["status"], "failed")
        self.assertEqual(len(self.transport.calls), 0)
        self.call("POST", "/api/chat/retry", {"session_id": self.sid, "request_id": rid})
        self.assertEqual(len(self.session()["messages"]), 1)

    def test_upstream_failure_retry_and_duplicate_success_are_idempotent(self):
        self.config()
        self.transport.fail = True
        status, error, rid = self.send("核对这件配件")
        self.assertGreaterEqual(status, 400)
        self.assertNotIn(TEST_KEY, json.dumps(error, ensure_ascii=False))
        messages = self.session()["messages"]
        self.assertEqual(len(messages), 1)
        self.assertEqual(messages[0]["status"], "failed")
        self.transport.fail = False
        status, recovered = self.call("POST", "/api/chat/retry", {"session_id": self.sid, "request_id": rid})
        self.assertEqual(status, 200, recovered)
        messages = self.session()["messages"]
        self.assertEqual([m["role"] for m in messages], ["user", "assistant"])
        self.assertEqual(messages[1]["content"], self.transport.result)
        count = len(self.transport.calls)
        status, duplicated, _ = self.send("核对这件配件", rid)
        self.assertEqual(status, 200, duplicated)
        self.assertEqual(len(self.transport.calls), count)
        self.assertEqual(len(self.session()["messages"]), 2)

    def test_empty_upstream_response_fails_without_fabricated_answer(self):
        self.config()
        self.transport.result = None
        status, error, rid = self.send("测试空响应")
        self.assertGreaterEqual(status, 400)
        self.assertIn("error", error)
        messages = self.session()["messages"]
        self.assertEqual(len(messages), 1)
        self.assertEqual(messages[0]["role"], "user")
        self.assertEqual(messages[0]["status"], "failed")
    def test_context_only_related_products_and_multiturn_history(self):
        self.config()
        self.import_products([product("RELATED-01", "测试当前刹车片"), product("MENTION-02", "明确测试制动盘"), product("UNRELATED-SECRET-03", "不相关机油滤芯")])
        status, selected = self.call("POST", "/api/sessions/" + self.sid + "/select", {"sku": "RELATED-01"})
        self.assertEqual(status, 200)
        self.assertEqual(selected["selected_sku"], "RELATED-01")
        status, _, _ = self.send("请核对 MENTION-02 的原厂编号与当前配件。")
        self.assertEqual(status, 200)
        first_payload, supplied_key = self.transport.calls[-1]
        packed = json.dumps(first_payload, ensure_ascii=False)
        self.assertIn("RELATED-01", packed)
        self.assertIn("MENTION-02", packed)
        self.assertNotIn("UNRELATED-SECRET-03", packed)
        self.assertEqual(first_payload["model"], "deepseek-flash")
        self.assertEqual(first_payload["thinking"], {"type": "disabled"})
        self.assertFalse(first_payload["stream"])
        self.assertEqual(supplied_key, TEST_KEY)
        self.assertNotIn(TEST_KEY, packed)
        status, _, _ = self.send("刚才的原厂编号还有什么需要核实？")
        self.assertEqual(status, 200)
        messages = self.transport.calls[-1][0]["messages"]
        self.assertTrue(any(m["role"] == "assistant" and m["content"] == self.transport.result for m in messages))
        self.assertTrue(any(m["role"] == "user" and "MENTION-02" in m["content"] for m in messages))

    def test_followup_without_manual_selection_keeps_relevant_product_context(self):
        self.config()
        self.import_products([product("FOLLOWUP-001", "后续核验配件", specs="测试规格参数 123"), product("UNRELATED-099", "不相关商品")])
        status, _, _ = self.send("请核对 FOLLOWUP-001 的规格")
        self.assertEqual(status, 200)
        self.assertIsNone(self.session()["selected_sku"])
        status, _, _ = self.send("刚才这件的安装位置呢？")
        self.assertEqual(status, 200)
        system = self.transport.calls[-1][0]["messages"][0]["content"]
        self.assertIn("FOLLOWUP-001", system)
        self.assertIn("测试规格参数 123", system)
        self.assertNotIn("UNRELATED-099", system)

    def test_truncated_or_interrupted_responses_are_not_persisted_as_answers(self):
        self.config()
        for reason in ("length", "aborted", "content_filter"):
            with self.subTest(finish_reason=reason):
                self.transport.finish_reason = reason
                status, error, _ = self.send("测试不完整上游响应 " + reason)
                self.assertGreaterEqual(status, 400)
                self.assertIn("error", error)
                self.assertFalse(any(m["role"] == "assistant" for m in self.session()["messages"]))
                self.assertEqual(self.session()["messages"][-1]["status"], "failed")

    def test_restart_recovers_interrupted_pending_turn_and_retry_reuses_request(self):
        rid = str(uuid.uuid4())
        # Represent a process crash after the user turn was persisted but before any reply.
        with self.app.db() as db:
            db.execute("INSERT INTO messages(session_id,request_id,role,content,status,created_at) VALUES(?,?,'user',?,'pending',?)", (self.sid, rid, "服务中断前的问题", server.now()))
        sid = self.sid
        self.stop_app()
        self.start_app()
        self.assertEqual(self.sid, sid)
        messages = self.session()["messages"]
        self.assertEqual(len(messages), 1)
        self.assertEqual(messages[0]["status"], "failed")
        self.assertTrue(messages[0]["error"])
        self.config()
        status, result = self.call("POST", "/api/chat/retry", {"session_id": self.sid, "request_id": rid})
        self.assertEqual(status, 200, result)
        self.assertEqual([m["role"] for m in self.session()["messages"]], ["user", "assistant"])
        self.assertEqual(len(self.transport.calls), 1)
    def test_restart_restores_active_session_and_export(self):
        self.config()
        self.import_products([product("SAVED-PART")])
        new_status, new_session = self.call("POST", "/api/sessions", {})
        self.assertEqual(new_status, 200)
        self.sid = new_session["id"]
        self.call("POST", "/api/sessions/" + self.sid + "/select", {"sku": "SAVED-PART"})
        status, _, _ = self.send("请保存这条多轮咨询测试")
        self.assertEqual(status, 200)
        previous_sid = self.sid
        self.stop_app()
        self.start_app()
        self.assertEqual(self.sid, previous_sid)
        self.assertEqual(self.bootstrap["session"]["selected_sku"], "SAVED-PART")
        self.assertEqual(len(self.bootstrap["session"]["messages"]), 2)
        status, markdown = self.call("GET", "/api/sessions/" + self.sid + "/export", raw=True)
        self.assertEqual(status, 200)
        self.assertIn("请保存这条多轮咨询测试", markdown)
        self.assertIn(self.transport.result, markdown)
        self.assertNotIn(TEST_KEY, markdown)
        self.assertTrue(self.bootstrap["settings"]["configured"])

    def test_issues_are_local_records_and_can_be_resolved(self):
        status, issue = self.call("POST", "/api/issues", {"title": "等待 OE 核实", "details": "客户尚未提供原厂编号。", "session_id": self.sid})
        self.assertEqual(status, 200, issue)
        self.assertEqual(issue["status"], "open")
        status, listing = self.call("GET", "/api/issues")
        self.assertEqual(len(listing["items"]), 1)
        status, closed = self.call("POST", "/api/issues/" + str(issue["id"]), {"status": "closed"})
        self.assertEqual(status, 200, closed)
        self.assertEqual(closed["status"], "closed")
        self.assertEqual(len(self.transport.calls), 0)

    def test_keys_not_exposed_to_api_exports_or_local_plaintext(self):
        self.config()
        self.send("这是一条普通客服咨询")
        for path in ["/api/bootstrap", "/api/settings", "/api/sessions", "/api/sessions/" + self.sid, "/api/issues"]:
            status, payload = self.call("GET", path, raw=True)
            self.assertNotIn(TEST_KEY, payload, path)
        for path in ["/", "/app.js", "/styles.css", "/api/sessions/" + self.sid + "/export"]:
            status, payload = self.call("GET", path, raw=True)
            self.assertNotIn(TEST_KEY, payload, path)
        for path in Path(self.temp.name).rglob("*"):
            if path.is_file():
                self.assertNotIn(TEST_KEY.encode(), path.read_bytes(), path.name)
        status, secret_error, _ = self.send("我的密钥是 " + TEST_KEY)
        self.assertGreaterEqual(status, 400)
        self.assertNotIn(TEST_KEY, json.dumps(self.session(), ensure_ascii=False))

    def test_production_transport_uses_official_endpoint_and_backend_auth(self):
        captured = {}
        response = {"choices": [{"message": {"content": "[仅测试传输层]"}, "finish_reason": "stop"}]}
        class FakeOpener:
            def open(self, request, timeout):
                captured["request"] = request
                captured["timeout"] = timeout
                return io.BytesIO(json.dumps(response).encode())
        payload = {"model": "deepseek-flash", "messages": [{"role": "user", "content": "隔离测试"}], "thinking": {"type": "disabled"}, "stream": False}
        with patch.object(server.urllib.request, "build_opener", return_value=FakeOpener()) as factory:
            actual = server.official_transport(payload, TEST_KEY)
        self.assertEqual(actual, response)
        request = captured["request"]
        self.assertEqual(request.full_url, "https://api.deepseek.com/chat/completions")
        self.assertEqual(request.method, "POST")
        self.assertEqual(request.get_header("Authorization"), "Bearer " + TEST_KEY)
        self.assertEqual(json.loads(request.data), payload)
        self.assertNotIn(TEST_KEY.encode(), request.data)
        self.assertTrue(factory.called)
        self.assertIsNone(server.NoRedirect().redirect_request(request, None, 302, "redirect", {}, "https://attacker.invalid"))
    def test_origin_host_csrf_and_static_boundaries(self):
        status, _ = self.call("POST", "/api/sessions", {}, {"X-CSRF-Token": "wrong"})
        self.assertGreaterEqual(status, 400)
        status, _ = self.call("POST", "/api/sessions", {}, {"Origin": "https://attacker.invalid"})
        self.assertGreaterEqual(status, 400)
        status, _ = self.call("GET", "/api/bootstrap", headers={"Host": "attacker.invalid"})
        self.assertGreaterEqual(status, 400)
        for path in ["/data/config.json", "/data/app.db", "/server.py", "/../server.py", "/%2e%2e/server.py"]:
            status, response = self.call("GET", path, raw=True)
            self.assertGreaterEqual(status, 400, path)
            self.assertNotIn("class App", response)

    def test_concurrent_duplicate_request_does_not_duplicate_messages(self):
        self.config()
        self.transport.delay = 0.2
        rid = str(uuid.uuid4())
        results = []
        jobs = [threading.Thread(target=lambda: results.append(self.send("并发测试", rid)[0])) for _ in range(2)]
        for thread in jobs:
            thread.start()
        for thread in jobs:
            thread.join(timeout=5)
        self.assertEqual(len(results), 2)
        self.assertTrue(all(s in (200, 409) for s in results), results)
        self.assertEqual(len(self.transport.calls), 1)
        self.assertEqual([m["role"] for m in self.session()["messages"]], ["user", "assistant"])


if __name__ == "__main__":
    unittest.main(verbosity=2)

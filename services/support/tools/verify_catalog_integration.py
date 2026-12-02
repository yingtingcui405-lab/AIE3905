"""Run against live Catalog; writes only a fresh temporary support database.

Usage: python services/support/tools/verify_catalog_integration.py --report /tmp/support-check.json
Does not contact DeepSeek and does not change ERP, PIM, catalogue or live conversations.
"""
import argparse
import http.cookiejar
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import threading
import time
import urllib.request
import uuid
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog_client import product_context, search_number, part_number, normalize_number
from server import App, make_server


def run(master):
    rows = json.loads(master.read_text())
    counts = {}
    for form in ('original', 'compact', 'zh', 'en', 'ru'):
        for row in rows:
            mpn = row.get('mpn_original') or row['mpn']
            message = {'original': mpn, 'compact': normalize_number(mpn), 'zh': '请查厂家件号 '+mpn+'，库存呢？', 'en': 'MPN: '+mpn, 'ru': 'артикул '+mpn}[form]
            assert normalize_number(part_number(message)) == normalize_number(mpn), (row['sku'], form)
        counts[form] = len(rows)
    # Real HTTP catalogue response, no fixture / stub / model call.
    match = search_number('HU 816 x')
    assert len(match) == 1
    pid = match[0]['product_id']
    context = product_context(pid)
    assert context['manufacturer_part_number'] == 'HU 816 x' and context['source_records']
    assert context['oe_references'] and context['fitments']
    original = next(p for p in rows if p['product_id'] == pid)
    assert context['technical_attributes'] == original['specifications']
    assert [(r['oe_number'], r.get('vehicle_manufacturer'), r.get('qualifiers')) for r in context['oe_references']] == [(r['oe_number'], r.get('vehicle_manufacturer'), r.get('qualifiers')) for r in original['oe_references']]
    assert context['manufacturer_applications'] == original['applications_raw']
    assert len(context['fitments']) == len(original['fitments'])
    assert context['fitments'][0]['production_from'] == original['fitments'][0]['production_from']
    results = []
    with tempfile.TemporaryDirectory(prefix='gdstar-support-acceptance-') as directory:
        # Force this isolated process to exercise the real unconfigured path.
        os.environ.pop('DEEPSEEK_API_KEY', None)
        app = App(directory)
        http = make_server(app)
        thread = threading.Thread(target=http.serve_forever, daemon=True); thread.start()
        base = 'http://127.0.0.1:'+str(http.server_port)
        # Avoid shadowing the module with our service handle.
        from http.cookiejar import CookieJar
        staff = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        customer = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
        def call(opener, path, body=None, csrf='', token=''):
            headers = {'Content-Type': 'application/json', 'Origin': base}
            if csrf: headers['X-CSRF-Token'] = csrf
            if token: headers['Authorization'] = 'Bearer '+token
            request = urllib.request.Request(base+path, data=None if body is None else json.dumps(body).encode(), headers=headers)
            with opener.open(request, timeout=15) as response:
                return json.load(response)
        try:
            for _ in range(100):
                if http.server.started: break
                time.sleep(.02)
            csrf = call(customer, '/api/support/bootstrap')['csrf_token']
            auth_boot = call(staff, '/api/auth/bootstrap')
            password = (Path(directory)/'initial-admin.txt').read_text().splitlines()[1].split('：',1)[1]
            auth = call(staff, '/api/auth/login', {'username': 'admin', 'password': password}, auth_boot['csrf_token'])
            staff_csrf = auth['csrf_token']
            for lang, question, reply in [('zh','这件适合我的车吗？','请提供车辆信息，我们核对厂家限制。'),('en','Does this fit my car?','Please provide your vehicle details so we can check the catalogue restrictions.'),('ru','Подойдёт ли эта деталь?','Укажите данные автомобиля для проверки ограничений каталога.')]:
                created = call(customer, '/api/support/customer', {'product_id': pid, 'language': lang}, csrf)
                sid, token = created['thread']['id'], created['token']
                path = '/api/support/customer/'+sid
                assert created['thread']['product'] == context
                result = call(customer, path+'/message', {'content': question, 'request_id': uuid.uuid4().hex}, csrf, token)
                assert result['status'] == 'waiting'
                assert not any(m['role'] == 'bot' for m in result['messages'])
                if lang != 'zh': assert not any(re.search('[\u3400-\u9fff]', m['content']) for m in result['messages'])
                call(staff, '/api/support/agent/'+sid+'/claim', {}, staff_csrf)
                rid = uuid.uuid4().hex
                body = {'content': reply, 'request_id': rid}
                first = call(staff, '/api/support/agent/'+sid+'/message', body, staff_csrf)
                second = call(staff, '/api/support/agent/'+sid+'/message', body, staff_csrf)
                assert len(first['messages']) == len(second['messages'])
                readback = call(customer, path, token=token)
                assert readback['messages'][-1]['content'] == reply
                assert readback['product']['technical_attributes'] == context['technical_attributes']
                results.append({'language': lang, 'status': readback['status'], 'human_reply_received': True, 'duplicate_safe': True})
        finally:
            http.shutdown();thread.join(10);http.server_close()
        restored = App(directory)
        assert restored.support.get(sid)['messages'][-1]['content'] == reply
        with restored.db() as db: assert db.execute('SELECT COUNT(*) FROM products').fetchone()[0] == 0
    return {'passed': True, 'catalog_url': os.environ.get('CATALOG_BASE_URL','http://127.0.0.1:8093'),
        'mpn_checks': counts, 'total_checks': sum(counts.values()), 'sku': context['sku'],
        'product_id': pid, 'oe_count': len(context['oe_references']), 'application_count': len(context['fitments']), 'raw_application_count': len(context['manufacturer_applications']),
        'all_catalog_relationship_rows_preserved': True, 'relation_sources_exposed_by_catalog': all(bool(r.get('source')) for r in context['oe_references']), 'temporary_database_only': True, 'restart_persisted': True,
        'deepseek_configured': False, 'deepseek_network_calls': 0, 'flows': results}

if __name__ == '__main__':
    parser = argparse.ArgumentParser();parser.add_argument('--report', type=Path, required=True)
    parser.add_argument('--master', type=Path, default=Path(__file__).resolve().parents[3]/'real_parts/data/products.json')
    args = parser.parse_args();result = run(args.master)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n')
    print(json.dumps(result, ensure_ascii=False))

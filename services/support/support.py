"""Local customer service pilot: durable conversations and human handoff."""
import hashlib
import json
import re
import secrets
import sys
import threading
import uuid
from datetime import datetime, timezone
from catalog_client import part_number, product_context, search_number, model_context
from support_locale import language, text


class Support:
    def __init__(self, app):
        self.app = app
        self.locks = {}
        self.pending = set()
        with app.db() as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS support_threads(
                    id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, status TEXT NOT NULL,
                    reason TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS support_messages(
                    id INTEGER PRIMARY KEY AUTOINCREMENT, thread_id TEXT NOT NULL
                    REFERENCES support_threads(id), request_id TEXT NOT NULL,
                    role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL,
                    UNIQUE(thread_id, request_id, role));
            ''')
            columns = {row[1] for row in db.execute('PRAGMA table_info(support_threads)')}
            if 'language' not in columns:
                db.execute("ALTER TABLE support_threads ADD COLUMN language TEXT NOT NULL DEFAULT 'zh'")
            if 'product_json' not in columns:
                db.execute('ALTER TABLE support_threads ADD COLUMN product_json TEXT')
            interrupted = [r[0] for r in db.execute("""SELECT t.id FROM support_threads t
                WHERE t.status='bot' AND (SELECT m.role FROM support_messages m
                WHERE m.thread_id=t.id ORDER BY m.id DESC LIMIT 1)='customer'""")]
        for sid in interrupted:
            self.change(sid, 'waiting', 'restart_reason', 'restart_notice')

    def error(self, text, status=400):
        return sys.modules[type(self.app).__module__].AppError(text, status)

    @staticmethod
    def stamp():
        return datetime.now(timezone.utc).isoformat(timespec='milliseconds')

    def get(self, sid):
        with self.app.db() as db:
            row = db.execute('SELECT id,status,reason,version,created_at,updated_at,product_json,language FROM support_threads WHERE id=?', (sid,)).fetchone()
            if not row:
                raise self.error('咨询不存在。', 404)
            result = dict(row)
            result['product'] = json.loads(result.pop('product_json') or 'null')
            result['messages'] = [dict(m) for m in db.execute('SELECT id,role,content,created_at FROM support_messages WHERE thread_id=? ORDER BY id', (sid,))]
        return result

    def add(self, db, sid, rid, role, content):
        db.execute('INSERT INTO support_messages(thread_id,request_id,role,content,created_at) VALUES(?,?,?,?,?)', (sid, rid, role, content, self.stamp()))
        db.execute('UPDATE support_threads SET updated_at=? WHERE id=?', (self.stamp(), sid))

    def change(self, sid, status, reason, notice):
        lang = self.get(sid)['language']
        reason, notice = text(reason, lang), text(notice, lang)
        with self.app.db() as db:
            db.execute('UPDATE support_threads SET status=?,reason=?,version=version+1,updated_at=? WHERE id=?', (status, reason, self.stamp(), sid))
            self.add(db, sid, uuid.uuid4().hex, 'system', notice)

    def route(self, path, write, body, headers):
        if path == '/api/support/bootstrap' and not write:
            user = self.app.auth.identity(headers)
            return {'csrf_token': user['csrf'] if user else self.app.csrf_token, 'ai_configured': bool(self.app.key()), 'languages': ['zh', 'en', 'ru']}
        admin = path.startswith('/api/support/agent')
        token = headers.get('Authorization', '').removeprefix('Bearer ')
        if admin:
            self.app.auth.require(headers)
            if path == '/api/support/agent' and not write:
                with self.app.db() as db:
                    return {'items': [dict(r) for r in db.execute('''SELECT t.id,t.status,t.reason,t.updated_at,
                        (SELECT content FROM support_messages m WHERE m.thread_id=t.id AND role='customer' ORDER BY m.id LIMIT 1) AS title
                        FROM support_threads t ORDER BY CASE status WHEN 'waiting' THEN 0 WHEN 'human' THEN 1 WHEN 'bot' THEN 2 ELSE 3 END,updated_at DESC LIMIT 200''')]}
        if path == '/api/support/customer' and write:
            lang = language(body.get('language'))
            product_id = body.get('product_id')
            product = None
            if product_id is not None:
                if not isinstance(product_id, str) or not re.fullmatch(r'[\w-][\w.-]{0,199}', product_id):
                    raise self.error('商品链接中的 ID 无效。')
                product = product_context(product_id)
            reason = text(product.get('error', ''), lang) if product else ''
            sid, secret, stamp = uuid.uuid4().hex, secrets.token_urlsafe(32), self.stamp()
            with self.app.db() as db:
                db.execute('''INSERT INTO support_threads(id,token_hash,status,reason,created_at,updated_at,product_json,language)
                    VALUES(?,?,?,?,?,?,?,?)''', (sid, hashlib.sha256(secret.encode()).hexdigest(),
                    'waiting' if reason else 'bot', reason, stamp, stamp, json.dumps(product, ensure_ascii=False), lang))
                welcome = reason + '\n' + text('queued', lang) if reason else text('welcome', lang)
                if not self.app.key():
                    welcome += '\n' + text('unconfigured', lang)
                self.add(db, sid, uuid.uuid4().hex, 'system', welcome)
            return {'thread': self.get(sid), 'token': secret}
        match = re.fullmatch(r'/api/support/(customer|agent)/([a-f0-9]{32})(?:/(message|handoff|claim|resume|close))?', path)
        if not match:
            raise self.error('入口不存在。', 404)
        _, sid, action = match.groups()
        if not admin:
            with self.app.db() as db:
                row = db.execute('SELECT token_hash FROM support_threads WHERE id=?', (sid,)).fetchone()
            if not row or not secrets.compare_digest(row[0], hashlib.sha256(token.encode()).hexdigest()):
                raise self.error('无法访问此咨询，请重新开始咨询。', 403)
        if not write and action is None:
            return self.get(sid)
        if not write or action is None or (not admin and action not in ('message', 'handoff')):
            raise self.error('不支持的操作。', 403)
        with self.app.guard:
            lock = self.locks.setdefault(sid, threading.RLock())
        with lock:
            thread = self.get(sid)
            lang = thread['language']
            if action != 'message':
                transitions = {
                    'handoff': ('waiting', 'requested', 'queued'),
                    'claim': ('human', 'claimed', 'joined'),
                    'resume': ('bot', '', 'resumed'),
                    'close': ('closed', '', 'closed'),
                }
                target, reason, notice = transitions[action]
                if thread['status'] == 'closed' or (action == 'handoff' and thread['status'] != 'bot') or thread['status'] == target:
                    return thread
                self.change(sid, target, reason, notice)
                return self.get(sid)
            content, rid = body.get('content'), body.get('request_id')
            if not isinstance(content, str) or not content.strip() or len(content) > 4000 or not isinstance(rid, str) or not re.fullmatch(r'[a-zA-Z0-9_-]{8,100}', rid):
                raise self.error('请输入 1–4000 字内容及有效请求编号。')
            content = content.strip()
            self.app.guard_text(content)
            role = 'human' if admin else 'customer'
            with self.app.db() as db:
                old = db.execute('SELECT content FROM support_messages WHERE thread_id=? AND request_id=? AND role=?', (sid, rid, role)).fetchone()
            if old:
                if old[0] != content:
                    raise self.error('重复请求的内容不一致。', 409)
                return self.get(sid)
            if thread['status'] == 'closed' or (admin and thread['status'] != 'human'):
                raise self.error('请先接入咨询再回复；已结束的咨询不能发送消息。', 409)
            if not admin and thread['status'] == 'bot' and sid in self.pending:
                raise self.error('机器人正在回复，请稍后再发送，也可直接转人工。', 409)
            with self.app.db() as db:
                self.add(db, sid, rid, role, content)
            if admin or thread['status'] != 'bot':
                return self.get(sid)
            if any(word in content.lower() for word in ('人工', '投诉', '退款', 'human', 'agent', 'staff', 'refund', 'complaint', 'оператор', 'сотрудник', 'возврат', 'жалоб')):
                self.change(sid, 'waiting', 'keyword', 'queued')
                return self.get(sid)
            version = thread['version']
            self.pending.add(sid)
        # Release lock during the API request so staff can take over immediately.
        module = sys.modules[type(self.app).__module__]
        try:
            product = thread['product']
            number = part_number(content) if not product else None
            if number:
                notice = ''
                try:
                    matches = search_number(number)
                    if len(matches) == 1:
                        product = product_context(matches[0]['product_id'])
                        notice = text(product.get('error', ''), lang)
                    elif matches:
                        options = [f"{p.get('brand') or ''} {(p.get('names') or {}).get(lang, p.get('name', p['sku']))} · SKU {p['sku']}" for p in matches]
                        notice = text('ambiguous', lang) + '\n' + '\n'.join(options)
                    else:
                        notice = text('no_match', lang)
                except ConnectionError as exc:
                    notice = text('catalog_unavailable', lang)
                with lock:
                    current = self.get(sid)
                    if current['status'] != 'bot' or current['version'] != version:
                        return current
                    with self.app.db() as db:
                        if notice:
                            self.add(db, sid, rid, 'system', notice)
                        else:
                            db.execute('UPDATE support_threads SET product_json=? WHERE id=?',
                                       (json.dumps(product, ensure_ascii=False), sid))
                if notice:
                    return self.get(sid)
            if re.search(r'(?i)^(?:(?:what(?: is|\'s)?|tell me)\s+(?:the |its )?(?:manufacturer )?(?:part number|mpn)|(?:какой|укажите)\s+(?:артикул|номер))', content) or re.fullmatch(r'(?:请问|请告诉我|查询|查一下)?(?:这件商品|这个商品|这件|它)?的?'
                            r'(?:厂家件号|厂家编号|制造商件号|制造商编号|原厂件号|MPN)'
                            r'(?:是多少|是什么|多少|是什么号)?[呢吗？?。！!\s]*', content, re.I):
                if product:
                    mpn = product.get('manufacturer_part_number')
                    answer = text('mpn', lang, mpn=mpn) if mpn else text('no_mpn', lang)
                else:
                    answer = text('need_product', lang)
            elif number and product:
                answer = text('found', lang, brand=product.get('brand') or '', mpn=product.get('manufacturer_part_number') or product['sku'])
            else:
                answer = self.model_answer(module, product, thread, content)
            with lock:
                current = self.get(sid)
                if current['status'] == 'bot' and current['version'] == version:
                    with self.app.db() as db:
                        self.add(db, sid, rid, 'bot', answer)
        except module.AppError:
            with lock:
                current = self.get(sid)
                if current['status'] == 'bot' and current['version'] == version:
                    self.change(sid, 'waiting', 'ai_failed', 'ai_failed_notice' if self.app.key() else text('unconfigured', lang) + '\n' + text('queued', lang))
        finally:
            with lock:
                self.pending.discard(sid)
        return self.get(sid)

    def model_answer(self, module, product, thread, content):
        products = [model_context(product, content)] if product else []
        prompt = module.SYSTEM_PROMPT.replace('该工作台没有在线人工，不得声称已转接、已通知或已保存待办；用户需点击界面“保存待处理”。', '顾客可以点击“转人工”进入人工服务队列。只有系统能变更接待状态，你不可声称自己已完成转接。')
        prompt += ('\n先直接回答所问内容，通常一至三句。使用纯文本，省略 Markdown 星号、标题和未询问的字段。'
                   '只发编号时请用商品名和厂家件号向顾客确认。问适配时按零件类别只追问最有用的一项资料，'
                   '沿用顾客已经给出的信息。目录记录不能代替实车核验。价格或库存未知时简明说明，可建议人工核实。')
        target_language = {'zh': 'Chinese', 'en': 'English', 'ru': 'Russian'}[thread.get('language', 'zh')]
        prompt = prompt.replace('用清晰、简洁、专业的中文回答。', '')
        prompt += ('\nReply only in ' + target_language + '. Translate descriptive labels, but never translate or modify part numbers. '
                   'Preserve all engine, date, VIN, equipment and market restrictions. Source catalogue applicability is not VIN verification. '
                   'Partial context explicitly reports shown and total rows; do not interpret missing rows as incompatible. '
                   'OE cross-references are not unconditional substitution. Sales price, stock and supply are unknown unless verified business data is supplied.')
        history, budget = [], 20000
        for m in reversed(thread['messages'][-24:]):
            if m['role'] == 'system':
                continue
            if len(m['content']) > budget:
                break
            history.insert(0, {'role': 'user' if m['role'] == 'customer' else 'assistant', 'content': m['content']})
            budget -= len(m['content'])
        answer, _ = self.app.complete([{'role': 'system', 'content': prompt + '\n参考商品资料：' + module.dumps(products)}] + history + [{'role': 'user', 'content': content}])
        return answer

"""Staff accounts and revocable, expiring cookie sessions."""
import hashlib
import hmac
import os
import re
import secrets
import sys
import time
from http.cookies import SimpleCookie

COOKIE = 'parts_staff'
TTL = 8 * 60 * 60

class Auth:
    def __init__(self, app):
        self.app = app
        self.attempts = {}
        with app.db() as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS staff_users(
                    id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','agent')),
                    active INTEGER NOT NULL DEFAULT 1);
                CREATE TABLE IF NOT EXISTS staff_sessions(
                    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES staff_users(id),
                    csrf TEXT NOT NULL, expires REAL NOT NULL);
            ''')
            exists = db.execute('SELECT 1 FROM staff_users LIMIT 1').fetchone()
        if not exists:
            password = secrets.token_urlsafe(24)
            self.create({'username':'admin','password':password,'role':'admin'})
            with os.fdopen(os.open(app.data_dir / 'initial-admin.txt', os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600), 'w', encoding='utf-8') as stream:
                stream.write('用户名：admin\n初始密码：'+password+'\n请登录后修改密码，并妥善保管此文件。\n')
        if (app.data_dir / 'initial-admin.txt').exists():
            (app.data_dir / 'initial-admin.txt').chmod(0o600)
        self.dummy = self.hash_password(secrets.token_urlsafe(24))

    def error(self, text, status=400):
        return sys.modules[type(self.app).__module__].AppError(text,status)

    @staticmethod
    def digest(token):
        return hashlib.sha256(token.encode()).hexdigest()

    @staticmethod
    def hash_password(password):
        salt = secrets.token_bytes(16)
        value = hashlib.scrypt(password.encode(),salt=salt,n=16384,r=8,p=1).hex()
        return salt.hex()+':'+value

    @staticmethod
    def matches(password, encoded):
        salt, expected = encoded.split(':')
        actual = hashlib.scrypt(password.encode(),salt=bytes.fromhex(salt),n=16384,r=8,p=1).hex()
        return hmac.compare_digest(actual,expected)

    def password(self, value):
        if not isinstance(value,str) or not 12 <= len(value) <= 256:
            raise self.error('密码长度须为 12–256 个字符。')
        return value

    def create(self, body):
        username, role = body.get('username'), body.get('role')
        if not isinstance(username,str) or not re.fullmatch(r'[A-Za-z0-9_.-]{3,40}', username) or role not in ('admin','agent'):
            raise self.error('账号需为 3–40 位字母、数字、点、短横线或下划线，角色为管理员或客服。')
        encoded = self.hash_password(self.password(body.get('password')))
        with self.app.guard, self.app.db() as db:
            if db.execute('SELECT 1 FROM staff_users WHERE username=?',(username,)).fetchone():
                raise self.error('账号已存在。',409)
            uid = secrets.token_hex(16)
            db.execute('INSERT INTO staff_users VALUES(?,?,?,?,1)',(uid,username,encoded,role))
        return {'id':uid,'username':username,'role':role,'active':True}

    def cookie_token(self, headers):
        try:
            cookie = SimpleCookie();cookie.load(headers.get('Cookie',''))
            return cookie[COOKIE].value if COOKIE in cookie else ''
        except Exception:
            return ''

    def identity(self, headers):
        token = self.cookie_token(headers)
        if not token:return None
        with self.app.db() as db:
            row = db.execute('''SELECT u.id,u.username,u.role,s.csrf FROM staff_sessions s
                JOIN staff_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>? AND u.active=1''',
                (self.digest(token),time.time())).fetchone()
        return dict(row) if row else None

    def require(self, headers, roles=('admin','agent')):
        user = self.identity(headers)
        if not user:raise self.error('请先登录员工账号。',401)
        if user['role'] not in roles:raise self.error('当前账号没有此操作权限。',403)
        return user

    def login(self, body, peer):
        username,password=body.get('username'),body.get('password')
        if not isinstance(username,str) or not isinstance(password,str) or len(username)>40 or len(password)>256:
            raise self.error('账号或密码错误。',401)
        with self.app.guard:
            stamp=time.time()
            self.attempts={key:value for key,value in self.attempts.items() if value[1]>stamp-300}
            count,last=self.attempts.get(peer,(0,stamp))
            if count>=10:raise self.error('登录尝试过多，请 5 分钟后重试。',429)
            self.attempts[peer]=(count+1,stamp)
            with self.app.db() as db:
                row=db.execute('SELECT * FROM staff_users WHERE username=?',(username,)).fetchone()
                valid=self.matches(password,row['password_hash'] if row else self.dummy)
                if not valid or not row or not row['active']:raise self.error('账号或密码错误。',401)
                token,csrf=secrets.token_urlsafe(32),secrets.token_urlsafe(32)
                db.execute('DELETE FROM staff_sessions WHERE expires<=?',(stamp,))
                db.execute('INSERT INTO staff_sessions VALUES(?,?,?,?)',(self.digest(token),row['id'],csrf,stamp+TTL))
            self.attempts.pop(peer,None)
        return {'user':{'id':row['id'],'username':row['username'],'role':row['role']},'csrf_token':csrf}, token

    def logout(self, headers):
        with self.app.db() as db:
            db.execute('DELETE FROM staff_sessions WHERE token_hash=?',(self.digest(self.cookie_token(headers)),))

    def users(self):
        with self.app.db() as db:
            return {'items':[dict(r) for r in db.execute('SELECT id,username,role,active FROM staff_users ORDER BY username')]}

    def update(self, uid, body, actor):
        encoded=self.hash_password(self.password(body['password'])) if 'password' in body else None
        if 'active' in body and type(body['active']) is not bool:raise self.error('active 必须为布尔值。')
        if not encoded and 'active' not in body:raise self.error('请提供密码或启用状态。')
        with self.app.guard,self.app.db() as db:
            row=db.execute('SELECT * FROM staff_users WHERE id=?',(uid,)).fetchone()
            if not row:raise self.error('账号不存在。',404)
            if body.get('active') is False:
                if uid==actor['id']:raise self.error('不能停用当前登录账号。')
                if row['role']=='admin' and row['active'] and db.execute("SELECT COUNT(*) FROM staff_users WHERE role='admin' AND active=1").fetchone()[0]<=1:
                    raise self.error('至少保留一个启用的管理员。')
            if encoded:db.execute('UPDATE staff_users SET password_hash=? WHERE id=?',(encoded,uid))
            if 'active' in body:db.execute('UPDATE staff_users SET active=? WHERE id=?',(int(body['active']),uid))
            db.execute('DELETE FROM staff_sessions WHERE user_id=?',(uid,))
        return {'ok':True}

    def change_password(self, user, body):
        old=body.get('old_password')
        if not isinstance(old,str) or len(old)>256:raise self.error('原密码错误。',403)
        # Serialize verification and update to avoid accepting a concurrently replaced password.
        with self.app.guard:
            with self.app.db() as db:
                row=db.execute('SELECT password_hash FROM staff_users WHERE id=?',(user['id'],)).fetchone()
            if not self.matches(old,row[0]):raise self.error('原密码错误。',403)
            return self.update(user['id'],{'password':body.get('password')},user)

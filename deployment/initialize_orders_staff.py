"""Create missing local order roles with per-install secrets; never reset existing users."""
import json
import os
from pathlib import Path
import secrets
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from services.orders import app


def initialize(credentials_path):
    credentials_path = Path(credentials_path)
    app.initialize_database()
    created = []
    with app.connect() as connection:
        connection.execute('BEGIN IMMEDIATE')
        existing = connection.execute('SELECT username,role FROM staff').fetchall()
        roles = {row['role'] for row in existing}
        names = {row['username'] for row in existing}
        for role, username, display_name in app.INITIAL_STAFF:
            if role in roles:
                continue
            while username in names:
                username = role + '-' + secrets.token_hex(3)
            password = secrets.token_urlsafe(24)
            salt = secrets.token_bytes(16)
            connection.execute('INSERT INTO staff(username,display_name,role,password_salt,password_hash,iterations) VALUES(?,?,?,?,?,?)',
                               (username, display_name, role, salt, app.password_digest(password, salt), app.PBKDF2_ITERATIONS))
            created.append(dict(role=role, username=username, password=password))
            names.add(username)
        if created:
            credentials_path.parent.mkdir(parents=True, exist_ok=True)
            # Persist credentials before committing accounts; an interrupted write rolls back SQLite.
            old = credentials_path.read_text(encoding='utf-8') if credentials_path.exists() else ''
            body = old or 'GD-STAR 本机订单岗位初始账号（私密，请勿分享此文件）\n'
            body += '\n'.join(f"岗位: {x['role']}\n账号: {x['username']}\n密码: {x['password']}\n" for x in created) + '\n'
            tmp = credentials_path.with_suffix('.tmp')
            with os.fdopen(os.open(tmp, os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600), 'w', encoding='utf-8') as stream:
                stream.write(body)
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(tmp, credentials_path)
    return {'created': len(created), 'kept_existing': len(existing), 'credentials_file': str(credentials_path)}


if __name__ == '__main__':
    print(json.dumps(initialize(app.DATABASE.parent / 'initial-staff.txt'), ensure_ascii=False))

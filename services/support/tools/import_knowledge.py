"""Import reviewed GD-STAR knowledge into the existing support store while it is stopped."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

SUPPORT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SUPPORT))
from server import App
from service import data_lock


def digest(body):
    return hashlib.sha256(json.dumps({k: body[k] for k in ('title', 'content', 'model_enabled')},
                                     ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def import_articles(app, document):
    articles = document['articles']
    keys = [a['key'] for a in articles]
    if not articles or len(keys) != len(set(keys)):
        raise ValueError('Knowledge keys must be nonempty and unique')
    for a in articles:
        if not a.get('sources') or not a.get('verified_at') or type(a.get('model_enabled')) is not bool:
            raise ValueError('Reviewed source and model-use state are required')
        for field, limit in [('title', 120), ('content', 8000)]:
            if not isinstance(a[field], str) or not 1 <= len(a[field].strip()) <= limit:
                raise ValueError('Invalid article ' + field)
            app.guard_text(a[field])
    counts = dict(created=0, updated=0, unchanged=0, preserved=0)
    with app.db() as db:
        db.execute('CREATE TABLE IF NOT EXISTS knowledge_imports(source_key TEXT PRIMARY KEY, article_id TEXT NOT NULL, baseline_hash TEXT NOT NULL)')
    for a in articles:
        body = {k: a[k] for k in ('title', 'content', 'model_enabled')}
        incoming = digest(body)
        with app.db() as db:
            mapping = db.execute('SELECT * FROM knowledge_imports WHERE source_key=?', (a['key'],)).fetchone()
            row = db.execute('SELECT * FROM knowledge WHERE id=?', (mapping['article_id'],)).fetchone() if mapping else None
        if mapping and not row:
            counts['preserved'] += 1  # Respect a deliberate local deletion.
            continue
        if row:
            current = dict(row); current['model_enabled'] = bool(current['model_enabled'])
            if digest(current) == incoming:
                counts['unchanged'] += 1
            elif digest(current) != mapping['baseline_hash']:
                counts['preserved'] += 1  # Never replace a locally edited article silently.
                continue
            else:
                body['version'] = row['version']
                app.save_knowledge(body, row['id']); counts['updated'] += 1
            article_id = row['id']
        else:
            with app.db() as db:
                duplicate = db.execute('SELECT * FROM knowledge WHERE title=? AND content=?', (body['title'], body['content'])).fetchone()
            if duplicate:
                article_id = duplicate['id']; counts['preserved'] += 1
            else:
                article_id = app.save_knowledge(body)['id']; counts['created'] += 1
        with app.db() as db:
            db.execute('INSERT OR REPLACE INTO knowledge_imports VALUES(?,?,?)', (a['key'], article_id, incoming))
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-dir', type=Path, required=True)
    parser.add_argument('--source', type=Path, default=SUPPORT/'knowledge/gdstar.json')
    args = parser.parse_args()
    document = json.loads(args.source.read_text(encoding='utf-8'))
    with data_lock(args.data_dir):
        app = App(args.data_dir)
        try:
            print(json.dumps(import_articles(app, document), ensure_ascii=False))
        finally:
            app.close()

if __name__ == '__main__':
    main()

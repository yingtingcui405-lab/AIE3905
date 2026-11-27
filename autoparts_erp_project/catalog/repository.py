"""Atomic derived snapshot repository. Never connects to ERPNext's MariaDB."""
import json,pathlib,sqlite3
from contextlib import contextmanager
@contextmanager
def database(path):
    db=sqlite3.connect(path,timeout=10)
    try:
        with db:yield db
    finally:db.close()
class ProductRepository:
    def __init__(self,path):
        self.path=pathlib.Path(path);self.path.parent.mkdir(parents=True,exist_ok=True)
        with database(self.path) as db:
            db.execute('CREATE TABLE IF NOT EXISTS snapshot (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL)')
    def read(self):
        with database(self.path) as db:row=db.execute('SELECT body FROM snapshot WHERE id=1').fetchone()
        return json.loads(row[0]) if row else None
    def replace(self,snapshot):
        payload=json.dumps(snapshot,ensure_ascii=False,allow_nan=False)
        with database(self.path) as db:db.execute('INSERT INTO snapshot VALUES (1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body',(payload,))
        self.path.chmod(0o600)

class EnrichmentRepository:
    """Independent, operator-owned attributes for ERPs without commerce content.
    Only descriptive attributes can override the source; never price, stock or publication.
    """
    FIELDS={'names','manufacturer','manufacturer_part_number','description','specifications','condition','package_quantity','oe_references','fitments','interchanges','images','main_image','dimensions','weight_kg','packaging','warranty','returns_policy','source_type'}
    def __init__(self,path):
        self.path=pathlib.Path(path);self.path.parent.mkdir(parents=True,exist_ok=True)
        with database(self.path) as db:db.execute('CREATE TABLE IF NOT EXISTS enrichment (product_id TEXT PRIMARY KEY, body TEXT NOT NULL)')
        self.path.chmod(0o600)
    def get(self,product_id):
        with database(self.path) as db:row=db.execute('SELECT body FROM enrichment WHERE product_id=?',(product_id,)).fetchone()
        return json.loads(row[0]) if row else {}
    def put(self,product_id,attributes):
        if set(attributes)-self.FIELDS:raise ValueError('Enrichment may only contain approved descriptive fields')
        with database(self.path) as db:db.execute('INSERT INTO enrichment VALUES (?,?) ON CONFLICT(product_id) DO UPDATE SET body=excluded.body',(product_id,json.dumps(attributes,ensure_ascii=False,allow_nan=False)))

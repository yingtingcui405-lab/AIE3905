"""Build the current normalized master schema, without modifying the active database."""
import json,sqlite3
from pathlib import Path

def build_master(products,path):
    """Publish normalized relations as well as the existing adapter payload."""
    tmp=Path(path);tmp.parent.mkdir(parents=True,exist_ok=True)
    if tmp.exists():tmp.unlink()
    with sqlite3.connect(tmp) as db:
        db.executescript('''
        PRAGMA foreign_keys=ON;
        CREATE TABLE product(sku TEXT PRIMARY KEY,brand TEXT NOT NULL,mpn TEXT NOT NULL,identity_status TEXT,rights_status TEXT,payload TEXT,UNIQUE(brand,mpn));
        CREATE TABLE source_record(id INTEGER PRIMARY KEY,sku TEXT REFERENCES product(sku),url TEXT,provider TEXT,file TEXT,sha256 TEXT,locator TEXT,verified_at TEXT,payload TEXT);
        CREATE TABLE technical_attribute(sku TEXT REFERENCES product(sku),name TEXT,value TEXT,evidence TEXT,PRIMARY KEY(sku,name));
        CREATE TABLE oe_reference(id INTEGER PRIMARY KEY,sku TEXT REFERENCES product(sku),oe_number TEXT,vehicle_manufacturer TEXT,reference_type TEXT,verification_status TEXT,evidence TEXT);
        CREATE TABLE cross_reference(id INTEGER PRIMARY KEY,sku TEXT REFERENCES product(sku),reference_type TEXT,payload TEXT);
        CREATE TABLE vehicle_application(id INTEGER PRIMARY KEY,sku TEXT REFERENCES product(sku),make TEXT,model TEXT,engine TEXT,production_from TEXT,production_to TEXT,position TEXT,qualifiers TEXT,payload TEXT);
        CREATE TABLE lifecycle_relation(id INTEGER PRIMARY KEY,sku TEXT REFERENCES product(sku),payload TEXT);
        CREATE TABLE quality_record(sku TEXT PRIMARY KEY REFERENCES product(sku),part_class TEXT,policy TEXT,quality_status TEXT,lifecycle_status TEXT,verified_at TEXT,field_applicability TEXT);
        CREATE TABLE inquiry_quantity(sku TEXT PRIMARY KEY REFERENCES product(sku),unit_code TEXT,unit_basis TEXT,net_volume_l REAL,units_per_box INTEGER,units_per_carton INTEGER,payload TEXT);
        CREATE TABLE media_candidate(id INTEGER PRIMARY KEY,sku TEXT REFERENCES product(sku),payload TEXT);
        CREATE TABLE coverage(sku TEXT PRIMARY KEY REFERENCES product(sku),applications TEXT,oe TEXT);
        CREATE INDEX oe_lookup ON oe_reference(oe_number);
        CREATE INDEX vehicle_lookup ON vehicle_application(make,model,engine);
        ''')
        for p in products:
            sku=p['sku'];dump=lambda v:json.dumps(v,ensure_ascii=False,sort_keys=True)
            db.execute('INSERT INTO product VALUES(?,?,?,?,?,?)',(sku,p['brand'],p['mpn'],p['identity_status'],p['rights_status'],dump(p)))
            if 'inquiry_unit' in p:
                unit=p['inquiry_unit'];q=p['quantity_basis']
                db.execute('INSERT INTO inquiry_quantity VALUES(?,?,?,?,?,?,?)',(sku,unit['code'],unit['basis'],q.get('net_volume_l'),q.get('units_per_box'),q.get('units_per_carton'),dump(q)))
                db.execute('INSERT INTO coverage VALUES(?,?,?)',(sku,dump(p['application_coverage']),dump(p['oe_coverage'])))
                for media in p.get('media_candidates',[]):
                    db.execute('INSERT INTO media_candidate VALUES(NULL,?,?)',(sku,dump(media)))
            for s in p['sources']:
                db.execute('INSERT INTO source_record VALUES(NULL,?,?,?,?,?,?,?,?)',(sku,s['url'],s.get('provider'),s['file'],s['sha256'],dump({k:s[k] for k in ['page','record_id','bbox','row','locator','bbox_pdf_points','sheet','columns'] if k in s}),p['verified_at'],dump(s)))
            for k,v in p['specifications'].items():db.execute('INSERT INTO technical_attribute VALUES(?,?,?,?)',(sku,k,str(v),dump(p['field_sources'].get('specifications.'+k))))
            for r in p['oe_references']:db.execute('INSERT INTO oe_reference VALUES(NULL,?,?,?,?,?,?)',(sku,r['oe_number'],r['vehicle_manufacturer'],r['reference_type'],r['verification_status'],dump(r.get('source'))))
            for r in p.get('cross_references',[]):db.execute('INSERT INTO cross_reference VALUES(NULL,?,?,?)',(sku,r['reference_type'],dump(r)))
            for f in p['fitments']:
                v=f['vehicle'];db.execute('INSERT INTO vehicle_application VALUES(NULL,?,?,?,?,?,?,?,?,?)',(sku,v['make'],v['model'],v.get('engine'),f.get('production_from'),f.get('production_to'),f.get('position'),f.get('qualifiers'),dump(f)))
            for r in p.get('lifecycle_relations',[]):db.execute('INSERT INTO lifecycle_relation VALUES(NULL,?,?)',(sku,dump(r)))
            db.execute('INSERT INTO quality_record VALUES(?,?,?,?,?,?,?)',(sku,p['part_class'],p['quality_policy'],p['quality_status'],p['lifecycle_status'],p['verified_at'],dump(p.get('field_applicability',{}))))
        assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    return tmp

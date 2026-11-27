"""Offline regression checks. Does not connect to or change ERP or the current master."""
import copy,json,sqlite3,tempfile
from pathlib import Path
from common import active,digest,records
from admission import check_products
from master import build_master
from relations import journal_rows
from cli import reverse_rows

def run():
 current=active();p=current[0];q=current[1];tests=[]
 def rejected(name,fn):
  try:fn()
  except (AssertionError,ValueError,KeyError):tests.append(dict(name=name,passed=True));return
  raise AssertionError('Invalid input accepted: '+name)
 check_products([p]);tests.append(dict(name='existing_reviewed_product',passed=True))
 rejected('duplicate_sku',lambda:check_products([p,p]))
 for label,mutate in [
  ('invented_price',lambda x:x.update(price=1)),
  ('unknown_category',lambda x:x.update(category='Unreviewed new category')),
  ('missing_necessary_spec',lambda x:x['specifications'].pop(x['category_required_fields'][0])),
  ('source_hash_mismatch',lambda x:x['sources'][0].update(sha256='0'*64)),
  ('commercial_publication',lambda x:x.update(public_commercial_publish=True)),
  ('vin_claim',lambda x:x['fitments'][0].update(vin_confirmed=True))]:
  bad=copy.deepcopy(p);mutate(bad);rejected(label,lambda b=bad:check_products([b]))
 bad=copy.deepcopy(p);bad['product_id']=q['product_id']
 rejected('existing_website_id_change',lambda:journal_rows([p],[bad],{}))
 rejected('omission_is_not_withdrawal',lambda:journal_rows([p,q],[p],{}))
 changed=copy.deepcopy(p);changed['localized_names']['zh']+='（资料更新核验）'
 rows=journal_rows([p],[changed,q],{})
 assert rows[0]['previous_hash']==digest(p) and rows[1]['previous_hash'] is None
 reverse=reverse_rows([p],[changed,q]);old=next(x for x in reverse if x['sku']==p['sku']);added=next(x for x in reverse if x['sku']==q['sku'])
 assert old['hash']==digest(p) and old['previous_hash']==digest(changed) and added['explicit_withdraw'] and added['hash']==digest(q)
 tests.append(dict(name='incremental_and_reverse_revision_guards',passed=True))
 with tempfile.TemporaryDirectory(prefix='gdstar-maintenance-test-') as folder:
  dbpath=build_master([p,q],Path(folder)/'master.sqlite')
  with sqlite3.connect(dbpath) as db:
   assert db.execute('pragma integrity_check').fetchone()[0]=='ok' and not db.execute('pragma foreign_key_check').fetchone()
   assert {sku:digest(json.loads(v)) for sku,v in db.execute('select sku,payload from product')}==records([p,q])
   for table,key in [('source_record','sources'),('vehicle_application','fitments'),('oe_reference','oe_references'),('technical_attribute','specifications')]:assert db.execute('select count(*) from '+table).fetchone()[0]==sum(len(x[key]) for x in [p,q])
 tests.append(dict(name='temporary_structured_master_readback',passed=True))
 return dict(passed=True,tests=tests,scope='Offline guards and temporary database only; no live publication or ERP restart executed')
if __name__=='__main__':print(json.dumps(run(),ensure_ascii=False,indent=2))

"""Maintain source-backed products without importing any historical collection stages."""
import argparse,copy,fcntl,gzip,hashlib,json,os,re,shutil,signal,socket,sqlite3,subprocess,sys,tempfile,time
from pathlib import Path
from urllib.request import urlopen
from common import ROOT,DATA_ROOT,now,digest,read,write,config,runtime_dir,work_dir,active,records
from admission import check_products
from master import build_master
from relations import journal_rows
from erp_transaction import call,ask

def batch_dir(c,tag):
 if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,79}',tag):raise ValueError('Use a short lowercase batch name')
 return work_dir(c)/'batches'/tag

def withdrawals(rows,old):
 by={p['sku']:p for p in old};result={}
 for d in rows:
  if not all(d.get(k) for k in ('sku','brand','mpn','hash','reason','evidence','reviewed_at')):raise ValueError('Withdrawal needs exact revision, reason and evidence')
  if d['sku'] in result or d['sku'] not in by:raise ValueError('Duplicate or unknown withdrawal')
  p=by[d['sku']]
  if (d['brand'],d['mpn'],d['hash'])!=(p['brand'],p['mpn'],digest(p)):raise ValueError('Withdrawal revision differs')
  evidence=(DATA_ROOT/d['evidence']).resolve()
  if not evidence.is_relative_to(DATA_ROOT) or not evidence.is_file():raise ValueError('Withdrawal evidence missing')
  result[d['sku']]=dict(d,evidence_sha256=hashlib.sha256(evidence.read_bytes()).hexdigest())
 return result

def prepare(c,tag,input_path,withdrawal_path=None):
 out=batch_dir(c,tag)
 if out.exists():raise ValueError('Batch already exists; use a new name instead of overwriting its sealed review')
 before=active();by={p['sku']:p for p in before};incoming=read(input_path)
 if not isinstance(incoming,list):raise ValueError('Candidate input must be a JSON list')
 if len({p['sku'] for p in incoming})!=len(incoming):raise ValueError('Duplicate input SKU')
 removal=withdrawals(read(withdrawal_path) if withdrawal_path else [],before)
 for p in incoming:
  if p['sku'] in removal:raise ValueError('Cannot update and withdraw the same SKU')
  if p['sku'] in by and any(p[k]!=by[p['sku']][k] for k in ('sku','product_id','brand','mpn')):raise ValueError('Existing SKU/ID/brand/full MPN must be preserved')
  by[p['sku']]=p
 for sku in removal:del by[sku]
 after=sorted(by.values(),key=lambda p:p['sku']);sources=check_products(after)
 prior=records(before)
 changes=[p['sku'] for p in after if prior.get(p['sku'])!=digest(p)]
 # Construct the intended ERP rows before sealing, catching invalid identity transitions.
 journal_rows(before,after,removal)
 out.mkdir(parents=True);write(out/'before.json',before);write(out/'products.json',after)
 seal=dict(schema_version=1,created_at=now(),tag=tag,previous=records(before),records=records(after),withdrawals=removal,changed=changes,source_files=sources,manifest_sha256=hashlib.sha256((out/'products.json').read_bytes()).hexdigest(),input_sha256=hashlib.sha256(Path(input_path).read_bytes()).hexdigest())
 write(out/'seal.json',seal)
 return dict(prepared=tag,before=len(before),after=len(after),changed=len(changes),withdrawn=len(removal),seal=str(out/'seal.json'))

def verify_seal(out):
 seal=read(out/'seal.json');before=read(out/'before.json');after=read(out/'products.json')
 if hashlib.sha256((out/'products.json').read_bytes()).hexdigest()!=seal['manifest_sha256'] or records(before)!=seal['previous'] or records(after)!=seal['records']:raise ValueError('Sealed data changed')
 if check_products(after)!=seal['source_files']:raise ValueError('Source set changed')
 for d in seal['withdrawals'].values():
  if hashlib.sha256((DATA_ROOT/d['evidence']).read_bytes()).hexdigest()!=d['evidence_sha256']:raise ValueError('Withdrawal evidence changed')
 return seal,before,after

def stop_service(c):
 rt=runtime_dir(c);pidfile=rt/'server.pid';processfile=rt/'process.json';managed=read(processfile) if processfile.exists() else None
 if managed and pidfile.exists() and int(managed['pid'])!=int(pidfile.read_text()):raise ValueError('Managed PID files disagree')
 if not pidfile.exists() and not managed:
  from urllib.parse import urlparse
  u=urlparse(c.get('catalog_url') or 'http://127.0.0.1:'+str(c.get('port',8091)))
  with socket.socket() as s:
   if s.connect_ex((u.hostname,u.port or 80))==0:raise ValueError('Service is running without its managed PID; stop it before publishing')
  return False
 pid=int(managed['pid']) if managed else int(pidfile.read_text());p=subprocess.run(['ps','-p',str(pid),'-o','command='],text=True,capture_output=True)
 if p.returncode:return False
 if 'python' not in p.stdout.lower() or str(ROOT/'real_parts/tools/serve.py') not in p.stdout:raise ValueError('Refuse to stop an unrelated process')
 if managed:
  cfg=Path(managed.get('config','')).resolve()
  if not cfg.is_relative_to(rt) or str(cfg) not in p.stdout:raise ValueError('Managed process configuration does not match this runtime')
 os.kill(pid,signal.SIGTERM)
 for _ in range(100):
  try:os.kill(pid,0)
  except ProcessLookupError:return True
  time.sleep(.1)
 raise RuntimeError('Catalogue did not stop')

def start_service(c,config_path):
 rt=runtime_dir(c);rt.mkdir(parents=True,exist_ok=True)
 effective=work_dir(c)/'effective-config.json';write(effective,c)
 with (rt/'server.log').open('a') as log:
  env=dict(os.environ,GDSTAR_CONFIG=str(effective))
  p=subprocess.Popen([c.get('python_executable') or sys.executable,str(ROOT/'real_parts/tools/serve.py'),'--config',str(effective)],cwd=ROOT,stdout=log,stderr=log,start_new_session=True,env=env)
 (rt/'server.pid').write_text(str(p.pid));write(rt/'process.json',dict(pid=p.pid,config=str(effective)))
 url=(c.get('catalog_url') or 'http://127.0.0.1:'+str(c.get('port',8091)))+'/api/catalog/products?page_size=1'
 for _ in range(60):
  if p.poll() is not None:raise RuntimeError('Catalogue startup failed; inspect server.log')
  try:
   with urlopen(url,timeout=5) as r:return json.load(r)
  except (OSError,ValueError):time.sleep(1)
 raise RuntimeError('Catalogue not ready after restart')

def backup(c,out):
 b=out/'backup';b.mkdir(mode=0o700)
 for rel,name in [('data/master.sqlite','master.sqlite'),('data/products.json','products.json')]:
  p=DATA_ROOT/rel
  if p.suffix=='.sqlite':
   with sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True) as src,sqlite3.connect(b/name) as dest:src.backup(dest)
  else:shutil.copyfile(p,b/name)
 rt=runtime_dir(c)
 for name,p in [('pim.sqlite',Path(c.get('pim_directory') or rt/'pim')/'pim.sqlite'),('catalog.sqlite',Path(c.get('repository_path') or rt/'catalog.sqlite'))]:
  if p.is_file():
   with sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True) as src,sqlite3.connect(b/name) as dest:src.backup(dest)
 bench=c['erp_bench_path'].rstrip('/');cli=['docker','exec','-w',bench,c['erp_container']]
 p=subprocess.run(cli+['bench','--site',c['erp_site'],'backup','--with-files'],text=True,capture_output=True)
 (b/'erp-backup.log').write_text(p.stdout+p.stderr);(b/'erp-backup.log').chmod(0o600)
 if p.returncode:raise RuntimeError('ERP backup failed; no update executed')
 directory=bench+'/sites/'+c['erp_site']+'/private/backups'
 names=subprocess.check_output(['docker','exec',c['erp_container'],'ls','-1',directory],text=True).splitlines()
 prefix=max(n.split('-')[0] for n in names if n.endswith('-database.sql.gz'))
 (b/'erp').mkdir(mode=0o700)
 for name in names:
  if name.startswith(prefix+'-'):subprocess.run(['docker','cp',c['erp_container']+':'+directory+'/'+name,str(b/'erp'/name)],check=True,capture_output=True)
 if not list((b/'erp').glob('*-database.sql.gz')):raise RuntimeError('ERP snapshot missing')
 for f in b.rglob('*'):
  if f.is_file():f.chmod(0o600)
 return b

def install_master(c,rows,sqlite_path):
 os.replace(sqlite_path,DATA_ROOT/'data/master.sqlite');write(DATA_ROOT/'data/products.json',rows)
 rt=runtime_dir(c);pim=Path(c.get('pim_directory') or rt/'pim')/'pim.sqlite'
 if pim.exists():
  with sqlite3.connect(pim) as db:
   keep={p['sku'] for p in rows}
   for pid,sku in db.execute('SELECT id,sku FROM profiles').fetchall():
    if sku not in keep:db.execute('DELETE FROM links WHERE pid=?',(pid,));db.execute('DELETE FROM profiles WHERE id=?',(pid,))
 cat=Path(c.get('repository_path') or rt/'catalog.sqlite')
 if cat.exists():
  with sqlite3.connect(cat) as db:db.execute('DELETE FROM snapshot')

def reverse_rows(before,after):
 old={p['sku']:p for p in before};new={p['sku']:p for p in after}
 removal={s:dict(sku=s,brand=p['brand'],mpn=p['mpn'],hash=digest(p),reason='Rollback of failed sealed publication',evidence='sealed batch',reviewed_at=now()) for s,p in new.items() if s not in old}
 return journal_rows(after,before,removal)

def publish(c,tag,apply=False):
 out=batch_dir(c,tag);seal,before,after=verify_seal(out)
 if not apply:return dict(dry_run=True,batch=tag,after=len(after),changed=len(seal['changed']),withdrawn=len(seal['withdrawals']),instruction='Use publish TAG --apply to back up and update the configured local ERP')
 if (out/'operation.json').exists() and read(out/'operation.json').get('passed'):
  if records(active())!=seal['records']:raise ValueError('A later revision is active; do not replay this batch')
  return dict(already_published=True,batch=tag)
 if records(active())!=seal['previous']:raise ValueError('Active master changed after preparation')
 interpreter=c.get('python_executable') or sys.executable
 dependencies=subprocess.run([interpreter,'-c','import PIL, fitz'],capture_output=True,text=True)
 if dependencies.returncode:raise RuntimeError('Catalogue Python dependencies missing; run maintenance in the deployment Python environment or set python_executable before publishing')
 remote=ask(c,'inventory');remote_hash={p['name']:p['custom_source_hash'] for p in remote['items']}
 if remote_hash!=seal['previous']:raise ValueError('ERP differs from sealed before revision')
 preflight=build_master(after,out/'preflight.sqlite');backup(c,out)
 rt=runtime_dir(c);state=rt/'strict-maintenance.json'
 was_running=stop_service(c);write(state,dict(revision=seal['manifest_sha256'],batch=tag,started=now()))
 operation=dict(started=now(),batch=tag,passed=False);erp_changed=False
 try:
  ask(c,'configure');rows=journal_rows(before,after,seal['withdrawals'])
  changing=[r for r in rows if r.get('explicit_withdraw') or r.get('previous_hash')!=r['hash']]
  if changing:
   probe=call(c,'enrich',changing[:1],fail_after=1)
   if probe.get('ok') or 'INTENTIONAL_TRANSACTION_ROLLBACK' not in probe.get('error',''):raise ValueError('Rollback probe failed')
   if {r['name']:r['custom_source_hash'] for r in ask(c,'inventory')['items']}!=seal['previous']:raise ValueError('Rollback probe changed ERP')
   operation['transaction_rollback_verified']=True
  operation['first']=ask(c,'enrich',rows);erp_changed=True
  operation['repeat']=ask(c,'enrich',rows)
  inventory=ask(c,'inventory')
  if {r['name']:r['custom_source_hash'] for r in inventory['items']}!=seal['records']:raise ValueError('ERP readback differs')
  if not all(r['is_sales_item']==0 and r['custom_inquiry_unit']==r['stock_uom'] for r in inventory['items']):raise ValueError('Inquiry-only ERP fields differ')
  install_master(c,after,preflight);state.unlink()
  response=start_service(c,None)
  if response['data']['pagination']['total']!=len(after):raise ValueError('Website count differs')
  operation['website_readback']=verify_http(c,after,seal['changed'])
  operation.update(passed=True,finished=now(),active=len(after));write(out/'operation.json',operation)
  return dict(published=tag,active=len(after),changed=len(seal['changed']),repeat=operation['repeat']['stats'])
 except Exception as exc:
  operation.update(error=type(exc).__name__+': '+str(exc),failed=now())
  try:
   stop_service(c)
   current_erp={r['name']:r['custom_source_hash'] for r in ask(c,'inventory')['items']}
   if current_erp==seal['previous']:operation['rollback']={'ok':True,'stats':{'already_original':len(before)}}
   elif current_erp==seal['records']:operation['rollback']=ask(c,'enrich',reverse_rows(before,after))
   else:raise RuntimeError('Concurrent ERP revision; automatic rollback refused')
   if {r['name']:r['custom_source_hash'] for r in ask(c,'inventory')['items']}!=seal['previous']:raise RuntimeError('Rollback ERP readback mismatch')
   # Restore exact local snapshots, including pre-existing PIM relationships.
   b=out/'backup';shutil.copyfile(b/'master.sqlite',DATA_ROOT/'data/master.sqlite');shutil.copyfile(b/'products.json',DATA_ROOT/'data/products.json')
   for name,p in [('pim.sqlite',Path(c.get('pim_directory') or rt/'pim')/'pim.sqlite'),('catalog.sqlite',Path(c.get('repository_path') or rt/'catalog.sqlite'))]:
    if (b/name).exists():shutil.copyfile(b/name,p)
   state.unlink(missing_ok=True)
   if was_running:start_service(c,None)
   operation['rollback_passed']=True
  except Exception as rollback_exc:
   write(state,dict(batch=tag,revision=seal['manifest_sha256'],error='Manual recovery required'))
   operation['rollback_error']=str(rollback_exc)
  write(out/'operation.json',operation);raise

def gallery_check(c,directory=None,strict_manifest=None):
 sys.path[:0]=[str(ROOT/'real_parts/tools'),str(ROOT/'autoparts_erp_project/catalog')]
 from real_gallery import RealGallery,version_key
 dbpath=Path(c.get('repository_path') or runtime_dir(c)/'catalog.sqlite')
 with sqlite3.connect(dbpath.resolve().as_uri()+'?mode=ro',uri=True) as db:snapshot=json.loads(db.execute('SELECT body FROM snapshot').fetchone()[0])
 g=RealGallery(directory or DATA_ROOT/'gallery',None,enterprise=True);g._load();missing=[];hashes=set()
 for p in snapshot['products']:
  entries=[m for v,m in g.links.get((p['sku'],p['brand'],p['manufacturer_part_number']),[]) if v==version_key(p)]
  if not entries:missing.append(p['sku'])
  for m in entries:hashes.add(m['hash'])
 if strict_manifest:
  kind=Path(strict_manifest).name;value=read(strict_manifest);by={p['sku']:p for p in snapshot['products']}
  if kind=='technical.json':
   accepted={(brand,mpn,r['sha256']) for (brand,mpn),rs in g.tech.items() for r in rs}
   if any((r.get('brand'),r.get('mpn'),r.get('sha256')) not in accepted for r in value):raise ValueError('Rejected technical document in proposed manifest')
  else:
   links=[r.get('link',{}) for r in value] if kind=='website-primaries.json' else value.get('assignments',[])
   for row in links:
    p=by.get(row.get('sku'));key=(row.get('sku'),row.get('brand'),row.get('mpn'))
    if not p or not any(v==version_key(p)==row.get('target_version_sha256') and m['hash']==row.get('sha256') and m['scope']==row.get('scope') and m.get('shared_type_id')==row.get('shared_type_id') for v,m in g.links.get(key,[])):raise ValueError(('Rejected photo association',row.get('sku')))
 return dict(products=len(snapshot['products']),with_media=len(snapshot['products'])-len(missing),unique_photos=len(hashes),missing=missing,scope='Current identity/version and accepted local media; no new rights or visual judgment inferred')

def verify_http(c,rows,changed):
 from urllib.parse import urlencode
 base=c.get('catalog_url') or 'http://127.0.0.1:'+str(c.get('port',8091))
 def get(path,**params):
  with urlopen(base+'/api/catalog/'+path+('?' + urlencode(params) if params else ''),timeout=90) as response:return json.load(response)['data']
 found={};page=1
 while True:
  data=get('products',page=page,page_size=60)
  for item in data['items']:
   if item['sku'] in found:raise ValueError('Duplicate website pagination item')
   found[item['sku']]=item['product_id']
  if page>=data['pagination']['pages']:break
  page+=1
 if found!={p['sku']:p['product_id'] for p in rows}:raise ValueError('Website SKU/ID set differs')
 by={p['sku']:p for p in rows}
 for sku in changed:
  p=by[sku];item=get('products/'+p['product_id'])
  if (item['sku'],item['manufacturer_part_number'],item['names'],item['part_class'])!=(sku,p['mpn'],p['localized_names'],p['part_class']):raise ValueError((sku,'detail identity differs'))
  for field,src in [('inquiry_unit','inquiry_unit'),('quantity_basis','quantity_basis'),('technical_attributes','specifications'),('application_coverage','application_coverage'),('oe_coverage','oe_coverage'),('field_status','field_status')]:
   if item[field]!=p[src]:raise ValueError((sku,field,'detail differs'))
  if item['can_sell'] or not item['inquiry_only'] or item['price'] is not None or item['availability']['quantity_available'] is not None:raise ValueError((sku,'unknown commercial state changed'))
  result=get('products',q=p['mpn'],page_size=60)
  search_page=1;matched=any(r['sku']==sku for r in result['items'])
  while not matched and search_page<result['pagination']['pages']:
   search_page+=1;result=get('products',q=p['mpn'],page=search_page,page_size=60);matched=any(r['sku']==sku for r in result['items'])
  if not matched:raise ValueError((sku,'number search failed'))
 return dict(pagination_products=len(found),changed_details_checked=len(changed))

def gallery_publish(c,manifest,kind,apply=False):
 allowed=('website-primaries.json','type-references.json','technical.json')
 if kind not in allowed:raise ValueError('Unsupported runtime gallery manifest')
 source=Path(manifest).resolve();value=read(source)
 if not isinstance(value,dict if kind=='type-references.json' else list):raise ValueError('Incorrect manifest container')
 gallery=DATA_ROOT/'gallery';before=gallery_check(c);work_dir(c).mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='gallery-preflight-',dir=work_dir(c)) as folder:
  stage=Path(folder)
  for item in gallery.iterdir():
   if item.name!=kind:(stage/item.name).symlink_to(item.resolve(),target_is_directory=item.is_dir())
  shutil.copyfile(source,stage/kind);after=gallery_check(c,stage,stage/kind)
  if set(after['missing'])-set(before['missing']):raise ValueError('New manifest removes accepted coverage; review withdrawal explicitly')
  if apply:
   backup_dir=work_dir(c)/'gallery-backups'/now().replace(':','-');backup_dir.mkdir(parents=True)
   if (gallery/kind).exists():shutil.copyfile(gallery/kind,backup_dir/kind)
   tmp=gallery/(kind+'.tmp');shutil.copyfile(source,tmp);os.replace(tmp,gallery/kind)
 return dict(applied=apply,manifest=kind,before=before['with_media'],after=after['with_media'],note='Only existing local photos with recorded evidence are accepted. Runtime will reload the manifest automatically.')

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--config');s=p.add_subparsers(dest='action',required=True)
 for n in ('validate','current-source-check'):q=s.add_parser(n);q.add_argument('--file')
 q=s.add_parser('prepare');q.add_argument('tag');q.add_argument('input');q.add_argument('--withdrawals')
 q=s.add_parser('publish');q.add_argument('tag');q.add_argument('--apply',action='store_true')
 s.add_parser('gallery-check')
 q=s.add_parser('gallery-publish');q.add_argument('manifest');q.add_argument('--kind',required=True,choices=['website-primaries.json','type-references.json','technical.json']);q.add_argument('--apply',action='store_true')
 a=p.parse_args();c=config(a.config)
 if a.action in ('validate','current-source-check'):
  rows=read(a.file) if a.file else active();sources=check_products(rows);result=dict(passed=True,products=len(rows),source_files=len(sources),scope='Category requirements, structured relationships, unknown commercial values and original file hashes; human source judgment is separate')
 elif a.action=='prepare':result=prepare(c,a.tag,a.input,a.withdrawals)
 elif a.action=='gallery-check':result=gallery_check(c)
 elif a.action=='gallery-publish':result=gallery_publish(c,a.manifest,a.kind,a.apply)
 else:
  lock=work_dir(c)/'publish.lock';lock.parent.mkdir(parents=True,exist_ok=True)
  with lock.open('a') as handle:fcntl.flock(handle,fcntl.LOCK_EX|fcntl.LOCK_NB);result=publish(c,a.tag,a.apply)
 print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__':main()

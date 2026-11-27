"""Portable paths and atomic local metadata writes for maintenance commands."""
import datetime,hashlib,json,os
from pathlib import Path
ROOT=Path(os.environ.get('GDSTAR_ROOT',Path(__file__).resolve().parents[1])).resolve()
DATA_ROOT=ROOT/'real_parts'
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def digest(p):return hashlib.sha256(json.dumps(p,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def read(p):return json.loads(Path(p).read_text())
def write(p,data):
 p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);t=p.with_suffix(p.suffix+'.tmp');t.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');os.replace(t,p)
def config(path=None):
 choices=[Path(path)] if path else ([Path(os.environ['GDSTAR_CONFIG'])] if os.environ.get('GDSTAR_CONFIG') else [ROOT/'deployment/state/catalog.json',ROOT/'real_parts/config/catalog.json'])
 p=next((p for p in choices if p.is_file()),None)
 if p is None:raise ValueError('No deployment configuration; supply --config or GDSTAR_CONFIG')
 c=read(p)
 for key in ('runtime_directory','pim_directory','repository_path','erp_credentials_file'):
  if c.get(key) and not Path(c[key]).is_absolute():c[key]=str((DATA_ROOT/c[key]).resolve())
 return c
def runtime_dir(c):return Path(c.get('runtime_directory') or DATA_ROOT/'runtime').resolve()
def work_dir(c):return runtime_dir(c)/'maintenance'
def active():return read(DATA_ROOT/'data/products.json')
def records(rows):return {p['sku']:digest(p) for p in rows}

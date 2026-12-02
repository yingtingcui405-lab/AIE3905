"""Read-only full catalogue/image acceptance against the running unified site."""
import json,urllib.request,sqlite3,concurrent.futures,hashlib,pathlib,time
root=pathlib.Path(__file__).resolve().parents[1]
import argparse
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--base-url',default='http://127.0.0.1:8091')
args=parser.parse_args()
base=args.base_url.rstrip('/')
out=root/'test-results/integration';out.mkdir(parents=True,exist_ok=True)
def get(path):
 with urllib.request.urlopen(base+path,timeout=40) as r:return json.load(r)
first=get('/api/catalog/products?page=1&page_size=60');pages=first['data']['pagination']['pages']
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
 allpages=list(ex.map(lambda p:get(f'/api/catalog/products?page={p}&page_size=60'),range(1,pages+1)))
items=[p for batch in allpages for p in batch['data']['items']]
with sqlite3.connect(root/'real_parts/data/master.sqlite') as db:
 master={json.loads(row[0])['product_id']:json.loads(row[0]) for row in db.execute('select payload from product')}
assert set(master)=={p['product_id'] for p in items} and len(items)==len(master)
for p in items:
 m=master[p['product_id']];assert (m['sku'],m['brand'],m['mpn'])==(p['sku'],p['brand'],p['manufacturer_part_number'])
 assert p['availability']['stock_status']=='unknown'
images={p['main_image']['url'] for p in items if p.get('main_image')}
assert len(images)>0
# Fetch all distinct selected image resources without copying assets.
def imagecheck(path):
 with urllib.request.urlopen(base+path,timeout=30) as r:
  return dict(url=path,status=r.status,size=len(r.read()),mime=r.headers.get('Content-Type'))
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex: media=list(ex.map(imagecheck,sorted(images)))
result=dict(total=len(items),pages=pages,unique_skus=len({p['sku'] for p in items}),ids_unchanged=True,identity_matches=True,stock_unknown_all=True,image_sku_count=sum(bool(p.get('main_image')) for p in items),unique_image_resources=len(images),loaded_images=len(media),brands=sorted({p['brand'] for p in items}),verified_at=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()))
(out/'catalog-readback.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));(out/'frozen-ids.json').write_text(json.dumps({p['sku']:p['product_id'] for p in items},ensure_ascii=False));print(json.dumps(result,ensure_ascii=False))

paths=['/','/products.html','/logistics.html','/procurement.html','/account','/account/logistics','/staff','/staff/orders','/support','/staff/support','/api/site/health']
routes=[]
for path in paths:
 with urllib.request.urlopen(base+path,timeout=10) as response:
  routes.append({'path':path,'status':response.status,'bytes':len(response.read())})
assert all(row['status']==200 for row in routes)
(out/'unified-routes.json').write_text(json.dumps(routes,indent=2))

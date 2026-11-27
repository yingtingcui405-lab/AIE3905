"""Start the existing local service; explicit configs also support portable deployments."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
from configuration import ROOT, load_config, browser_url

def online(url):
    try:
        with urllib.request.urlopen(url+'/api/catalog/brands',timeout=4) as reply:
            data=json.load(reply)
    except (OSError,ValueError):return False
    if data.get('meta',{}).get('source_system')!='real-manufacturer-research':
        raise RuntimeError('目标端口已被另一服务占用。')
    return True

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--config');args=parser.parse_args()
    explicit=args.config or os.environ.get('GDSTAR_CONFIG')
    config=load_config(explicit);url=browser_url(config)
    if online(url):
        print('已运行：'+url+'/products.html');return
    if not Path(config['erp_credentials_file']).is_file():
        raise SystemExit('尚未配置 ERP 访问凭据。首次使用功能包，请运行 deployment/manage.py install。')
    # Explicit deployments are initialized by their installer, never by old host containers.
    if not explicit and (ROOT/'tools/setup_site.py').exists():
        subprocess.run([sys.executable,str(ROOT/'tools/setup_site.py')],check=True)
    runtime=Path(config['runtime_directory']);runtime.mkdir(parents=True,exist_ok=True)
    command=[sys.executable,str(ROOT/'tools/serve.py')]
    if explicit:command+=['--config',str(Path(explicit).resolve())]
    with (runtime/'server.log').open('a') as log:
        process=subprocess.Popen(command,cwd=ROOT.parent,stdout=log,stderr=log,start_new_session=True)
    (runtime/'server.pid').write_text(str(process.pid))
    for _ in range(60):
        if process.poll() is not None:raise RuntimeError('服务启动失败，请检查运行目录中的 server.log。')
        if online(url):break
        time.sleep(1)
    else:raise RuntimeError('目录服务尚未就绪，请检查运行目录中的 server.log。')
    print('已启动：'+url+'/products.html')

if __name__=='__main__':main()

"""Open the current real-catalogue PIM, without logging or exporting its key."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import urllib.parse
import urllib.request
import webbrowser
from configuration import load_config, browser_url

ROOT = Path(__file__).resolve().parents[1]

def ready(url):
    try:
        with urllib.request.urlopen(url + '/api/catalog/brands', timeout=5) as response:
            payload = json.load(response)
    except (OSError, ValueError):
        return False
    if payload.get('meta', {}).get('source_system') != 'real-manufacturer-research':
        raise RuntimeError('目标服务不是当前真实商品目录，已停止打开后台。')
    return True

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='只检查入口，不启动服务或打开浏览器')
    parser.add_argument('--config')
    args = parser.parse_args()
    config = load_config(args.config)
    url = browser_url(config)
    if not ready(url):
        if args.check:
            raise SystemExit('商品服务未就绪；未执行启动。')
        command = [sys.executable, str(ROOT/'tools/start.py')]
        if args.config: command += ['--config',args.config]
        subprocess.run(command, check=True)
        if not ready(url): raise RuntimeError('真实商品服务尚未就绪。')
    key_path = Path(config['pim_directory'])/'admin-key'
    key = key_path.read_text().strip()
    if not key: raise RuntimeError('当前媒体后台密钥为空。')
    if args.check:
        print('PASS：真实商品服务与当前媒体后台密钥路径有效；未显示密钥或打开浏览器。')
        return
    webbrowser.open(url + '/pim-admin.html#access=' + urllib.parse.quote(key, safe=''))
    print('当前商品媒体后台已打开。')

if __name__ == '__main__': main()

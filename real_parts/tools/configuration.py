"""Resolve runtime paths from the project location, not a particular computer."""
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def load_config(path=None):
    source = Path(path or os.environ.get('GDSTAR_CONFIG') or ROOT/'config/catalog.json').resolve()
    config = json.loads(source.read_text())
    defaults = {'repository_path':'runtime/catalog.sqlite', 'pim_directory':'runtime/pim',
                'erp_credentials_file':'.secrets/erp-readonly.json'}
    for field, default in defaults.items():
        value = Path(config.get(field) or default)
        config[field] = str(value.resolve() if value.is_absolute() else (ROOT/value).resolve())
    runtime = Path(config.get('runtime_directory') or Path(config['repository_path']).parent)
    config['runtime_directory'] = str(runtime.resolve() if runtime.is_absolute() else (ROOT/runtime).resolve())
    return config

def browser_url(config):
    host = config.get('host', '127.0.0.1')
    if host in ('0.0.0.0', '::'): host = '127.0.0.1'
    if ':' in host: host = '['+host+']'
    return f'http://{host}:{int(config.get("port",8091))}'

"""Executed only inside the new deployment's backend container."""
import json
import pathlib
import re
import subprocess
import sys

request = json.load(sys.stdin)
site = request['site']
assert site == 'gdstar.local'
assert re.fullmatch(r'[a-f0-9]{32}', request['instance_id'])
sites = pathlib.Path('/home/frappe/frappe-bench/sites')
config_file = sites / site / 'site_config.json'
if config_file.exists():
    existing = json.loads(config_file.read_text())
    if existing.get('gdstar_deployment_id') != request['instance_id']:
        raise RuntimeError('Existing site belongs to another deployment; refusing to replace it')
else:
    command = ['bench', 'new-site', site, '--db-host', 'db', '--db-root-username', 'root',
               '--db-root-password', request['db_password'], '--admin-password', request['admin_password'],
               '--mariadb-user-host-login-scope', '%', '--install-app', 'erpnext']
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode:
        # The host captures this into its private diagnostic, not the shared source tree.
        print(result.stdout + result.stderr)
        raise RuntimeError('Site creation failed; diagnostic retained in private state directory')
    config = json.loads(config_file.read_text())
    config['gdstar_deployment_id'] = request['instance_id']
    config_file.write_text(json.dumps(config, indent=2) + '\n')
subprocess.run(['bench', 'use', site], check=True, capture_output=True)
print(json.dumps({'site': site, 'ready': True}))

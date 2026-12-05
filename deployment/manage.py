"""Portable, isolated ERPNext installation plus the existing GD-STAR Catalog runtime."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import signal
import socket
import sqlite3
import subprocess
import sys
import time
import urllib.request

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.dont_write_bytecode = True


def read(path):
    return json.loads(path.read_text())


def file_sha256(path):
    checksum = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            checksum.update(chunk)
    return checksum.hexdigest()


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + '.tmp')
    with os.fdopen(os.open(temporary, os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600), 'w') as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.write('\n')
    os.replace(temporary, path)


def port_free(port):
    with socket.socket() as sock:
        if os.name == 'posix':
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind(('127.0.0.1', port))
            sock.listen(1)
        except OSError:
            return False
    return True


class Deployment:
    def __init__(self, state):
        self.state = state.resolve()
        self.settings = read(self.state / 'settings.json') if (self.state / 'settings.json').exists() else None

    def prepare(self, erp_port, web_port, orders_port=8092, catalog_port=8093, support_port=8765):
        if self.settings:
            return
        ports = (erp_port, web_port, orders_port, catalog_port, support_port)
        if len(set(ports)) != len(ports) or not all(port_free(port) for port in ports):
            raise RuntimeError('A required port is already used or duplicated: ' + ', '.join(map(str, ports)) + '; existing services were not changed.')
        self.state.mkdir(parents=True, exist_ok=True)
        self.state.chmod(0o700)
        instance = secrets.token_hex(16)
        self.settings = dict(instance_id=instance, project_name='gdstar-' + instance[:12],
                             erp_port=erp_port, web_port=web_port, orders_port=orders_port, catalog_port=catalog_port, support_port=support_port,
                             site='gdstar.local', installed=False)
        write(self.state / 'settings.json', self.settings)
        write(self.state / 'private.json', dict(db_password=secrets.token_urlsafe(32),
                                               admin_password=secrets.token_urlsafe(24)))

    def catalog_port(self):
        return int(self.settings.get('catalog_port') or 8093)

    def upgrade_settings(self):
        if not self.settings.get('catalog_port'):
            # Restart the registered Python services as well as moving Catalog.
            for name in ('gateway','support','orders'):
                self.stop_managed_service(name)
            self.stop_api()
            self.settings['catalog_port'] = 8093
            write(self.state / 'settings.json', self.settings)

    def attach(self, source, web_port):
        """Reuse an existing read-only ERP connection; never import or alter its ERP."""
        if self.settings:
            raise RuntimeError('This state is already configured; use start instead.')
        source = source.resolve()
        original = json.loads(source.read_text())
        real_root = source.parent.parent
        for field, default in [('repository_path','runtime/catalog.sqlite'),
                               ('pim_directory','runtime/pim'),
                               ('erp_credentials_file','.secrets/erp-readonly.json')]:
            value = Path(original.get(field) or default)
            original[field] = str(value if value.is_absolute() else real_root / value)
        for port in (web_port, 8092, 8093, 8765):
            if not port_free(port):
                raise RuntimeError('A website service port is occupied; existing services were not changed.')
        credential = read(Path(original['erp_credentials_file']))
        self.state.mkdir(parents=True, exist_ok=True); self.state.chmod(0o700)
        from urllib.parse import urlsplit
        self.settings = dict(instance_id=secrets.token_hex(16), external_erp=True,
                             erp_port=urlsplit(original['erp_url']).port or 80, web_port=web_port,
                             catalog_port=8093, orders_port=8092, support_port=8765, installed=True)
        write(self.state/'settings.json', self.settings)
        write(self.state/'erp-readonly.json', credential)
        write(self.state/'attached-config.json', original)
        for source_db, target in [(Path(original['repository_path']), self.state/'catalog.sqlite'),
                                  (Path(original['pim_directory'])/'pim.sqlite', self.state/'pim/pim.sqlite'),
                                  (real_root/'runtime/commerce.sqlite', self.state/'commerce.sqlite')]:
            if source_db.exists():
                target.parent.mkdir(parents=True, exist_ok=True)
                with sqlite3.connect(source_db.resolve().as_uri()+'?mode=ro', uri=True) as src:
                    with sqlite3.connect(target) as dst: src.backup(dst)
        objects = Path(original['pim_directory'])/'objects'
        if objects.exists(): shutil.copytree(objects, self.state/'pim/objects', dirs_exist_ok=True)
        self.configuration()
        print('Attached to the existing ERP with its read-only account. No ERP records changed.')
        self.start()

    def compose_base(self):
        if not self.settings:
            raise RuntimeError('Run install first')
        private = read(self.state / 'private.json')
        # Generated per recipient. Never shipped in the source release.
        env = self.state / 'compose.env'
        text = 'DB_PASSWORD=' + private['db_password'] + '\nERP_PORT=' + str(self.settings['erp_port'])
        text += '\n'
        with os.fdopen(os.open(env, os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600), 'w') as stream:
            stream.write(text)
        return ['docker', 'compose', '--project-name', self.settings['project_name'],
                '--env-file', str(env), '-f', str(HERE / 'compose.yaml')]

    def compose(self, *args, capture=False, check=True, timeout=None):
        return subprocess.run(self.compose_base() + list(args), text=True, capture_output=capture, check=check,
                              timeout=timeout)

    def container(self):
        identifier = self.compose('ps', '-q', 'backend', capture=True).stdout.strip()
        if not identifier:
            raise RuntimeError('New deployment backend is not running')
        details = json.loads(subprocess.run(['docker', 'inspect', identifier], capture_output=True,
                                            text=True, check=True).stdout)[0]
        if details['Config']['Labels'].get('com.docker.compose.project') != self.settings['project_name']:
            raise RuntimeError('Unexpected Docker project')
        return details['Name'].lstrip('/')

    def run_server_script(self, name, request):
        working_directory = '/home/frappe/frappe-bench/sites' if name == 'import_master.py' else '/home/frappe/frappe-bench'
        cmd = self.compose_base() + ['exec', '-T', '-w', working_directory, 'backend', '/home/frappe/frappe-bench/env/bin/python',
                                    '-u', '/opt/gdstar-deployment/' + name]
        process = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                   stderr=subprocess.STDOUT, text=True)
        process.stdin.write(json.dumps(request))
        process.stdin.close()
        output, result = [], None
        for line in process.stdout:
            if line.startswith('GDSTAR_IMPORT_RESULT='):
                result = json.loads(line.split('=', 1)[1])
            else:
                output.append(line)
                if line.startswith('Imported identities:'):
                    print(line.strip(), flush=True)
        code = process.wait()
        if code:
            log = self.state / (name + '.error.log')
            log.write_text(''.join(output))
            log.chmod(0o600)
            raise RuntimeError(name + ' failed; private diagnostic: ' + str(log))
        return result

    def manifest(self):
        path = ROOT / 'real_parts/data/master.sqlite'
        items = []
        with sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True) as db:
            for sku, brand, mpn, payload in db.execute('select sku,brand,mpn,payload from product order by sku'):
                p = json.loads(payload)
                assert (p['sku'], p['brand'], p['mpn']) == (sku, brand, mpn)
                assert p['identity_status'] == 'verified_official_document'
                assert p['quality_status'] == 'admitted_category_required_fields_v1'
                assert p['quality_policy'] == 'GDSTAR-WEB-20261121'
                assert p['part_class'] in ('Genuine OE Part', 'Aftermarket Branded Part')
                assert p['price'] is None and p['stock'] is None
                unit = p['inquiry_unit']['code']
                assert unit in ('Piece', 'Bottle', 'Container', 'Set', 'Pair', 'Kit')
                source_hash = hashlib.sha256(json.dumps(p, sort_keys=True, ensure_ascii=False,
                                                        separators=(',', ':')).encode()).hexdigest()
                values = dict(item_name=p['name'], item_group=p['category'], brand=brand, stock_uom=unit,
                              is_stock_item=1, is_sales_item=0, is_purchase_item=0, disabled=0,
                              description='Source-backed category-required product data. Catalogue fitment is not VIN confirmation. Enterprise price, stock and cost unknown.',
                              custom_real_dataset='REAL-PARTS-20261029', custom_mpn=mpn, custom_gtin=p['gtin'],
                              custom_source_url=p['sources'][0]['url'], custom_source_hash=source_hash,
                              custom_source_version=p['source_version'], custom_identity_status=p['identity_status'],
                              custom_rights_status=p['rights_status'], custom_catalog_id=p['product_id'],
                              custom_catalog_published=1, custom_part_class=p['part_class'],
                              custom_quality_status=p['quality_status'], custom_data_verified_at=p['verified_at'],
                              custom_lifecycle_status=p['lifecycle_status'], custom_quality_policy=p['quality_policy'],
                              custom_business_scope=p['business_scope'], custom_inquiry_unit=unit,
                              custom_unit_basis='Project inquiry configuration')
                items.append(dict(sku=sku, values=values))
        if not items or len(items) != len({p['sku'] for p in items}):
            raise RuntimeError('Empty or duplicate source catalogue')
        checksum = hashlib.sha256(json.dumps(items, ensure_ascii=False, sort_keys=True,
                                             separators=(',', ':')).encode()).hexdigest()
        write(self.state / 'import-items.json', dict(items_sha256=checksum, items=items))
        return checksum, len(items)

    def seed_pim(self):
        destination = self.state / 'pim'
        if (destination / 'pim.sqlite').exists():
            return
        source = ROOT / 'real_parts/runtime/pim'
        if not (source / 'pim.sqlite').exists():
            return
        destination.mkdir(parents=True, exist_ok=True)
        destination.chmod(0o700)
        with sqlite3.connect((source / 'pim.sqlite').resolve().as_uri() + '?mode=ro', uri=True) as src:
            with sqlite3.connect(destination / 'pim.sqlite') as dest:
                src.backup(dest)
                dest.execute('delete from sessions')
                dest.commit()
        if (source / 'objects').exists():
            shutil.copytree(source / 'objects', destination / 'objects')
        # PIMStore creates a new admin-key. No former administrator credentials are copied.

    def configuration(self):
        if self.settings.get('external_erp'):
            config = read(self.state/'attached-config.json')
            config.update(host='127.0.0.1', port=self.catalog_port(),
                          repository_path=str(self.state/'catalog.sqlite'), pim_directory=str(self.state/'pim'),
                          runtime_directory=str(self.state), erp_credentials_file=str(self.state/'erp-readonly.json'),
                          catalog_url='http://127.0.0.1:'+str(self.settings['web_port']))
            write(self.state/'catalog.json', config)
            return
        config = dict(host='127.0.0.1', port=self.catalog_port(), adapter='real_erpnext',
                      erp_url='http://127.0.0.1:' + str(self.settings['erp_port']),
                      api_user='catalog-reader@gdstar.local', source_system='real-manufacturer-research',
                      pim_enabled=True, gallery_demo_enabled=False, real_gallery_enabled=True,
                      require_strict_quality=True, quality_policy='GDSTAR-WEB-20261121',
                      slow_ttl_seconds=60, fast_ttl_seconds=10, page_size=200,
                      request_timeout_seconds=15, retry_count=2, warehouses=[],
                      repository_path=str(self.state / 'catalog.sqlite'), pim_directory=str(self.state / 'pim'),
                      runtime_directory=str(self.state), erp_credentials_file=str(self.state / 'erp-readonly.json'),
                      erp_container=self.container(), erp_site='gdstar.local',
                      erp_bench_path='/home/frappe/frappe-bench',
                      catalog_url='http://127.0.0.1:' + str(self.settings['web_port']),
                      orders_url='http://127.0.0.1:' + str(self.orders_port()),
                      support_url='http://127.0.0.1:' + str(self.support_port()))
        write(self.state / 'catalog.json', config)

    def install(self, erp_port, web_port, orders_port=8092, catalog_port=8093, support_port=8765):
        self.prepare(erp_port, web_port, orders_port, catalog_port, support_port)
        if self.settings['installed']:
            print('Already installed; using this deployment without re-importing.')
            self.start()
            return
        self.compose('up', '-d')
        private = read(self.state / 'private.json')
        request = dict(site='gdstar.local', instance_id=self.settings['instance_id'], **private)
        print('Creating the new ERPNext site; existing ERP services are not touched.', flush=True)
        self.run_server_script('bootstrap_site.py', request)
        checksum, count = self.manifest()
        print('Importing ' + str(count) + ' verified identities into the new site.', flush=True)
        result = self.run_server_script('import_master.py', dict(site='gdstar.local', instance_id=self.settings['instance_id'],
                                                                items_sha256=checksum, manifest=read(self.state / 'import-items.json'),
                                                                token_needed=not (self.state / 'erp-readonly.json').exists()))
        credentials = result.pop('credentials')
        if credentials:
            write(self.state / 'erp-readonly.json', credentials)
        write(self.state / 'import-result.json', result)
        assert result['count'] == count and not any(result['business_counts'].values())
        self.seed_pim()
        self.configuration()
        self.settings.update(installed=True, product_count=count)
        write(self.state / 'settings.json', self.settings)
        self.start_api()
        self.start_support_api()
        self.start_orders_api()
        self.start_gateway()
        print('Installed. ERP Administrator password is in ' + str(self.state / 'private.json') + '. Do not share this file.')

    def healthy(self):
        if not self.settings:
            return False
        port = self.catalog_port() if self.settings.get('catalog_port') else int(self.settings['web_port'])
        try:
            with urllib.request.urlopen(f'http://127.0.0.1:{port}/health', timeout=10) as response:
                body = json.load(response)
            return (body.get('status') == 'ok' and body.get('schema_version') == '1.0'
                    and body.get('source_system') == 'real-manufacturer-research')
        except (OSError, ValueError):
            return False

    def orders_port(self):
        return int(self.settings.get('orders_port', 8092))

    def orders_healthy(self):
        try:
            with urllib.request.urlopen('http://127.0.0.1:' + str(self.orders_port()) + '/health', timeout=2) as response:
                return (response.headers.get('Server', '').startswith('AIE3905Orders/1.0')
                        and json.load(response).get('status') == 'ok')
        except (OSError, ValueError):
            return False

    def setup_orders_staff(self):
        subprocess.run([sys.executable, '-m', 'services.orders.app', 'setup-staff'],
                       cwd=ROOT, env=self.orders_environment(), check=True)

    def orders_environment(self):
        environment = os.environ.copy()
        destination = self.state/'orders/orders.sqlite3'
        legacy = ROOT/'services/orders/state/orders.sqlite3'
        destination.parent.mkdir(parents=True, exist_ok=True)
        if legacy.exists() and not destination.exists():
            with sqlite3.connect(legacy.resolve().as_uri()+'?mode=ro', uri=True) as src:
                with sqlite3.connect(destination) as dst: src.backup(dst)
        environment['ORDERS_DB'] = str(destination)
        environment['CATALOG_BASE_URL'] = 'http://127.0.0.1:' + str(self.catalog_port())
        environment['MAIN_SITE_URL'] = 'http://localhost:' + str(self.settings['web_port'])
        environment['SUPPORT_BASE_URL'] = 'http://127.0.0.1:' + str(self.support_port())
        return environment

    def start_orders_api(self):
        port = self.orders_port()
        environment = self.orders_environment()
        if not self.orders_healthy():
            if not port_free(port):
                raise RuntimeError('Orders port already in use; staff initialization was not run')
            subprocess.run([sys.executable, str(HERE / 'initialize_orders_staff.py')],
                           cwd=ROOT, env=environment, check=True)
        command = [sys.executable, '-m', 'services.orders.app', 'serve', '--port', str(port)]
        self.start_managed_service('orders', port, command, environment, self.orders_healthy)

    def support_port(self):
        return int(self.settings.get('support_port', 8765))

    def support_healthy(self):
        try:
            url = f'http://127.0.0.1:{self.support_port()}/healthz'
            with urllib.request.urlopen(url, timeout=2) as response:
                data = json.load(response)
            return data.get('service') == 'autoparts-desk' and data.get('status') == 'ok'
        except (OSError, ValueError):
            return False

    def support_environment(self):
        environment = os.environ.copy()
        # Private per-machine file; parse only the supported key, never execute it.
        private_env = self.state / 'support.env'
        if private_env.exists() and not environment.get('DEEPSEEK_API_KEY', '').strip():
            for line in private_env.read_text(encoding='utf-8').splitlines():
                name, separator, value = line.partition('=')
                if separator and name.strip() == 'DEEPSEEK_API_KEY':
                    environment['DEEPSEEK_API_KEY'] = value.strip()
        environment['CATALOG_BASE_URL'] = 'http://127.0.0.1:' + str(self.catalog_port())
        return environment

    def initialize_support_data(self, environment):
        # Called only before the support process takes its single-writer data lock.
        source = ROOT / 'services/support/knowledge/gdstar.json'
        marker = self.state / 'support/imported-resources.json'
        expected = dict(knowledge_sha256=file_sha256(source),
                        master_sha256=file_sha256(ROOT / 'real_parts/data/master.sqlite'))
        current = read(marker) if marker.exists() else {}
        support_db = self.state / 'support/workbench.sqlite3'
        if not support_db.exists() or current.get('knowledge_sha256') != expected['knowledge_sha256']:
            subprocess.run([sys.executable, str(ROOT / 'services/support/tools/import_knowledge.py'),
                            '--data-dir', str(self.state / 'support')], cwd=ROOT, env=environment, check=True)
        if not support_db.exists():
            raise RuntimeError('Support initialization did not create its database')
        with sqlite3.connect(support_db.resolve().as_uri() + '?mode=ro', uri=True) as db:
            product_count = db.execute('SELECT COUNT(*) FROM products').fetchone()[0]
        if not product_count or current.get('master_sha256') != expected['master_sha256']:
            subprocess.run([sys.executable, str(ROOT / 'services/support/sync_erp_parts.py'),
                            '--db', str(support_db)], cwd=ROOT, env=environment, check=True)
        write(marker, expected)

    def start_support_api(self):
        port = self.support_port()
        environment = self.support_environment()
        if not self.support_healthy():
            if not port_free(port):
                raise RuntimeError('Support port already in use; data initialization was not run')
            self.initialize_support_data(environment)
        command = [sys.executable, str(ROOT / 'services/support/service.py'), '--port', str(port),
                   '--data-dir', str(self.state / 'support')]
        self.start_managed_service('support', port, command, environment, self.support_healthy)

    def gateway_healthy(self):
        try:
            with urllib.request.urlopen('http://127.0.0.1:'+str(self.settings['web_port'])+'/api/site/health', timeout=10) as response:
                return json.load(response).get('service') == 'gdstar-unified'
        except (OSError, ValueError):
            return False

    def start_gateway(self):
        port = self.settings['web_port']
        command = [sys.executable, str(HERE/'gateway.py'), '--port', str(port),
                   '--catalog-port', str(self.catalog_port()), '--orders-port', str(self.orders_port()),
                   '--support-port', str(self.support_port())]
        self.start_managed_service('gateway', port, command, os.environ.copy(), self.gateway_healthy)

    def start_managed_service(self, name, port, command, environment, healthy):
        if healthy():
            record = self.state/(name+'-process.json')
            if not record.exists() or not self.process_matches(name,read(record)):
                raise RuntimeError(name+' is running without a matching deployment process; it was not adopted')
            print(f'{name} already running: http://localhost:{port}')
            return
        if not port_free(port):
            raise RuntimeError(f'{name} port already in use')
        logfile = self.state / (name + '.log')
        options = {}
        if os.name == 'nt':
            options['creationflags'] = subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP
        else:
            options['start_new_session'] = True
        with logfile.open('ab') as log:
            process = subprocess.Popen(command, cwd=ROOT, env=environment, stdin=subprocess.DEVNULL,
                                       stdout=log, stderr=log, **options)
        record = self.state / (name + '-process.json')
        write(record, dict(pid=process.pid, python=sys.executable, port=port, root=str(ROOT)))
        for attempt in range(30):
            if process.poll() is not None:
                record.unlink(missing_ok=True)
                raise RuntimeError(name + ' service did not start; inspect ' + str(logfile))
            if healthy():
                print(f'{name}: http://localhost:{port}')
                return
            time.sleep(1)
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
        record.unlink(missing_ok=True)
        raise RuntimeError(name + ' startup timed out; inspect ' + str(logfile))

    def stop_orders_api(self):
        self.stop_managed_service('orders')

    def process_matches(self, name, managed):
        pid = int(managed['pid'])
        command = subprocess.run(['ps','-p',str(pid),'-o','command='], capture_output=True,text=True).stdout.strip()
        if not command: return False
        if name == 'catalog':
            return (str(ROOT/'real_parts/tools/serve.py') in command and
                    '--config '+str(self.state/'catalog.json') in command and
                    managed.get('config') == str(self.state/'catalog.json'))
        if int(managed.get('port',0)) != {'orders':self.orders_port(), 'support':self.support_port(), 'gateway':self.settings['web_port']}[name]:
            return False
        if name == 'orders':
            expected = '-m services.orders.app serve --port '+str(managed['port'])
            proc_cwd = Path('/proc')/str(pid)/'cwd'
            if proc_cwd.exists(): same_root = proc_cwd.resolve() == ROOT.resolve()
            elif shutil.which('lsof'):
                cwd = subprocess.run(['lsof','-a','-p',str(pid),'-d','cwd','-Fn'],capture_output=True,text=True).stdout
                same_root = ('n'+str(ROOT)) in cwd.splitlines()
            else: same_root = False
        elif name == 'support':
            expected = f"{ROOT/'services/support/service.py'} --port {managed['port']} --data-dir {self.state/'support'}"
            same_root = True
        else:
            expected = f"{HERE/'gateway.py'} --port {managed['port']} --catalog-port {self.catalog_port()} --orders-port {self.orders_port()} --support-port {self.support_port()}"
            same_root = managed.get('root',str(ROOT)) == str(ROOT)
        return same_root and expected in command

    def stop_managed_service(self, name):
        record = self.state/(name+'-process.json')
        if not record.exists(): return
        managed=read(record); pid=int(managed['pid'])
        command=subprocess.run(['ps','-p',str(pid),'-o','command='],capture_output=True,text=True).stdout.strip()
        if command:
            if not self.process_matches(name,managed):
                raise RuntimeError('Process does not match this deployment; nothing was stopped')
            os.kill(pid,signal.SIGTERM)
            for _ in range(50):
                if port_free(managed['port']): break
                time.sleep(0.1)
        record.unlink()

    def wait_and_reload_erp_proxy(self, execute, attempts=30, timeout=60):
        """Container Started does not mean nginx has rendered its config and opened its PID file."""
        deadline = time.monotonic() + timeout
        diagnostics = []
        log = self.state / 'erp-proxy-startup.json'
        fatal_config = ('unknown directive', 'invalid number of arguments', 'directive is not allowed here',
                        'unexpected "}"', 'unexpected end of file', 'duplicate upstream')
        for attempt in range(attempts):
            completed = True
            for arguments in [('nginx', '-t'), ('nginx', '-s', 'reload')]:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    completed = False
                    break
                try:
                    result = execute(arguments, min(10, remaining))
                    code = result.returncode
                    output = ((result.stdout or '') + (result.stderr or ''))[-4000:]
                except subprocess.TimeoutExpired:
                    code, output = -1, 'Docker command timed out while waiting for nginx startup'
                diagnostics.append(dict(attempt=attempt + 1, command=list(arguments), code=code, output=output))
                if code:
                    completed = False
                    if any(fragment in output.lower() for fragment in fatal_config):
                        write(log, dict(ready=False, attempts=diagnostics))
                        raise RuntimeError('ERP proxy configuration is invalid; details: ' + str(log))
                    break
            if completed:
                write(log, dict(ready=True, attempts=diagnostics))
                return
            if attempt == 0:
                print('Waiting for the ERP web proxy to finish starting...', flush=True)
            if attempt + 1 < attempts and time.monotonic() < deadline:
                time.sleep(min(1, max(0, deadline - time.monotonic())))
        write(log, dict(ready=False, attempts=diagnostics))
        raise RuntimeError('ERP proxy did not become ready; details: ' + str(log))

    def refresh_attached_erp_proxy(self):
        # Opt-in for this locally attached ERP; validate the published endpoint first.
        config = read(self.state / 'attached-config.json')
        container = config.get('erp_frontend_container')
        if not container:
            return
        details = json.loads(subprocess.run(['docker', 'inspect', container],
                              capture_output=True, text=True, check=True).stdout)[0]
        bindings = details.get('NetworkSettings', {}).get('Ports', {}).get('8080/tcp') or []
        if not any(b.get('HostIp') in ('127.0.0.1', '::1') and
                   b.get('HostPort') == str(self.settings['erp_port']) for b in bindings):
            raise RuntimeError('Attached ERP proxy does not match the configured local ERP port')
        self.wait_and_reload_erp_proxy(lambda arguments, seconds:
            subprocess.run(['docker', 'exec', container, *arguments],
                           capture_output=True, text=True, check=False, timeout=seconds))

    def start_api(self):
        # A recreated backend can receive a different container IP; refresh nginx's upstream first.
        if not self.settings.get('external_erp'):
            self.wait_and_reload_erp_proxy(lambda arguments, seconds:
                self.compose('exec', '-T', 'frontend', *arguments, capture=True, check=False, timeout=seconds))
        else:
            self.refresh_attached_erp_proxy()
        credential = read(self.state / 'erp-readonly.json')
        request = urllib.request.Request(read(self.state/'catalog.json')['erp_url'].rstrip('/')
                                         + '/api/resource/Item?limit_page_length=1',
                                         headers={'Authorization': 'token ' + credential['api_key'] + ':' + credential['api_secret']})
        for attempt in range(60):
            try:
                with urllib.request.urlopen(request, timeout=5) as response:
                    if json.load(response).get('data'):
                        break
            except Exception:
                pass
            if attempt == 59:
                raise RuntimeError('New ERP reader endpoint is not ready; inspect this deployment with status')
            time.sleep(1)
        if self.healthy():
            record = self.state/'process.json'
            if not record.exists() or not self.process_matches('catalog',read(record)):
                raise RuntimeError('Catalog is running without a matching deployment process; it was not adopted')
            print('Website already running: http://localhost:' + str(self.settings['web_port']))
            return
        if not port_free(self.catalog_port()):
            raise RuntimeError('Website port belongs to an unverified service; nothing was stopped')
        logfile = self.state / 'server.log'
        with logfile.open('ab') as log:
            process = subprocess.Popen([sys.executable, '-B', str(ROOT / 'real_parts/tools/serve.py'),
                                        '--config', str(self.state / 'catalog.json')], cwd=ROOT,
                                       stdout=log, stderr=log, start_new_session=True)
        write(self.state / 'process.json', dict(pid=process.pid, config=str(self.state / 'catalog.json')))
        write(self.state / 'server.pid', process.pid)
        for _ in range(90):
            if process.poll() is not None:
                raise RuntimeError('Website did not start; inspect ' + str(logfile))
            if self.healthy():
                print('Website: http://localhost:' + str(self.settings['web_port']) + '/products.html', flush=True)
                return
            time.sleep(1)
        raise RuntimeError('Website startup timed out; inspect ' + str(logfile))

    def start(self):
        if not self.settings or not self.settings['installed']:
            raise RuntimeError('Complete install first')
        self.upgrade_settings()
        if not self.settings.get('external_erp'):
            self.compose('up', '-d')
        self.configuration()
        self.start_api()
        self.start_support_api()
        self.start_orders_api()
        self.start_gateway()

    def stop_api(self):
        record = self.state / 'process.json'
        if record.exists():
            managed = read(record)
            pid = int(managed['pid'])
            config_argument = str(managed['config'])
            config = Path(config_argument).resolve()
            if not Path(config_argument).is_absolute() or not config.is_relative_to(self.state):
                raise RuntimeError('Process configuration is outside this deployment; nothing was stopped')
            # Refuse to signal a recycled PID or a process started from another checkout.
            result = subprocess.run(['ps', '-p', str(pid), '-o', 'command='], capture_output=True, text=True)
            expected = str(ROOT / 'real_parts/tools/serve.py')
            if result.stdout.strip():
                if expected not in result.stdout or '--config' not in result.stdout or config_argument not in result.stdout:
                    raise RuntimeError('Process does not match this deployment record; nothing was stopped')
                os.kill(pid, signal.SIGTERM)
                port = self.catalog_port() if self.settings.get('catalog_port') else int(self.settings['web_port'])
                for _ in range(50):
                    if port_free(port): break
                    time.sleep(0.1)
            record.unlink()
            pidfile = self.state / 'server.pid'
            if pidfile.exists() and int(pidfile.read_text().strip()) == pid:
                pidfile.unlink()

    def stop(self):
        self.stop_managed_service('gateway')
        self.stop_managed_service('support')
        self.stop_orders_api()
        self.stop_api()
        if not self.settings.get('external_erp'):
            self.compose('stop')
        print('Stopped this website; ERP records and database volumes retained.')

    def status(self):
        if not self.settings:
            print('Not installed')
            return
        if not self.settings.get('external_erp'):
            self.compose('ps')
        print('Unified website ready: ' + str(self.gateway_healthy()))
        print('Catalog ready: ' + str(self.healthy()))
        print('ERP: http://localhost:' + str(self.settings['erp_port']))
        print('Website: http://localhost:' + str(self.settings['web_port']))
        print('Orders service ready: ' + str(self.orders_healthy()))
        print('Support service ready: ' + str(self.support_healthy()))

    def pim(self):
        self.start()
        subprocess.run([sys.executable, '-B', str(ROOT / 'real_parts/tools/open_pim.py'),
                        '--config', str(self.state / 'catalog.json')], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['install', 'start', 'stop', 'status', 'pim', 'attach', 'setup_orders_staff'])
    parser.add_argument('--state-dir', type=Path, default=HERE / 'state')
    parser.add_argument('--erp-port', type=int, default=8082)
    parser.add_argument('--web-port', type=int, default=8091)
    parser.add_argument('--orders-port', type=int, default=8092)
    parser.add_argument('--catalog-port', type=int, default=8093)
    parser.add_argument('--support-port', type=int, default=8765)
    parser.add_argument('--existing-config', type=Path, help='Existing Catalog config; attach uses its read-only ERP connection')
    args = parser.parse_args()
    if not all(1024 <= port <= 65535 for port in (args.erp_port, args.web_port, args.orders_port, args.catalog_port, args.support_port)):
        parser.error('Ports must be between 1024 and 65535')
    if not shutil.which('docker'):
        parser.error('Install and start Docker Desktop / Docker Compose first')
    deployment = Deployment(args.state_dir)
    if args.action == 'attach':
        if not args.existing_config: parser.error('attach requires --existing-config')
        deployment.attach(args.existing_config, args.web_port)
    elif args.action == 'install':
        deployment.install(args.erp_port, args.web_port, args.orders_port, args.catalog_port, args.support_port)
    else:
        getattr(deployment, args.action)()


if __name__ == '__main__':
    main()

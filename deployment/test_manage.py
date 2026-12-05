import io
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import call, patch

from deployment.manage import Deployment


class HealthResponse(io.BytesIO):
    def __init__(self, source_system):
        body = ('{"status":"ok","schema_version":"1.0","source_system":"'
                + source_system + '"}').encode()
        super().__init__(body)


class DeploymentHealthTests(unittest.TestCase):
    def setUp(self):
        self.deployment = Deployment.__new__(Deployment)
        self.deployment.settings = {'web_port': 8091, 'catalog_port': 8093}

    @patch('deployment.manage.urllib.request.urlopen')
    def test_healthy_uses_lightweight_endpoint_for_real_catalog(self, urlopen):
        urlopen.return_value = HealthResponse('real-manufacturer-research')

        self.assertTrue(self.deployment.healthy())
        urlopen.assert_called_once_with('http://127.0.0.1:8093/health', timeout=10)

    @patch('deployment.manage.urllib.request.urlopen')
    def test_healthy_rejects_another_catalog_source(self, urlopen):
        urlopen.return_value = HealthResponse('demo')

        self.assertFalse(self.deployment.healthy())

    @patch('deployment.manage.urllib.request.urlopen')
    def test_legacy_health_uses_website_port_when_catalog_port_is_null(self, urlopen):
        self.deployment.settings['catalog_port'] = None
        urlopen.return_value = HealthResponse('real-manufacturer-research')

        self.assertTrue(self.deployment.healthy())
        urlopen.assert_called_once_with('http://127.0.0.1:8091/health', timeout=10)

    def test_orders_start_preserves_deployment_database_and_internal_routes(self):
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment.__new__(Deployment)
            deployment.state = Path(directory)
            deployment.settings = {'web_port': 8091, 'catalog_port': 8093,
                                   'orders_port': 8092, 'support_port': 8765}
            with patch.object(deployment, 'start_managed_service') as start:
                deployment.start_orders_api()
            environment = start.call_args.args[3]
            self.assertEqual(environment['ORDERS_DB'], str(Path(directory) / 'orders/orders.sqlite3'))
            self.assertEqual(environment['CATALOG_BASE_URL'], 'http://127.0.0.1:8093')
            self.assertEqual(environment['SUPPORT_BASE_URL'], 'http://127.0.0.1:8765')

    def test_support_private_environment_survives_restart_and_respects_override(self):
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment.__new__(Deployment)
            deployment.state = Path(directory)
            deployment.settings = {'catalog_port': 8093}
            (deployment.state / 'support.env').write_text('DEEPSEEK_API_KEY=test-private-value\nUNRELATED_SECRET=not-exported\n')
            with patch.dict('deployment.manage.os.environ', {}, clear=True):
                self.assertEqual(deployment.support_environment()['DEEPSEEK_API_KEY'], 'test-private-value')
                self.assertNotIn('UNRELATED_SECRET', deployment.support_environment())
                self.assertEqual(deployment.support_environment()['CATALOG_BASE_URL'], 'http://127.0.0.1:8093')
            with patch.dict('deployment.manage.os.environ', {'DEEPSEEK_API_KEY': 'explicit-override'}, clear=True):
                self.assertEqual(deployment.support_environment()['DEEPSEEK_API_KEY'], 'explicit-override')

    def test_attached_erp_proxy_refresh_checks_loopback_port(self):
        from types import SimpleNamespace
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment.__new__(Deployment)
            deployment.state = Path(directory)
            deployment.settings = {'erp_port': 8082, 'external_erp': True}
            (deployment.state / 'attached-config.json').write_text('{"erp_frontend_container":"verified-frontend"}')
            info = [{'NetworkSettings': {'Ports': {'8080/tcp': [{'HostIp':'127.0.0.1','HostPort':'8082'}]}}}]
            with patch('deployment.manage.subprocess.run', return_value=SimpleNamespace(stdout=json.dumps(info),stderr='',returncode=0)) as run:
                deployment.refresh_attached_erp_proxy()
                self.assertEqual(run.call_count, 3)
                self.assertEqual(run.call_args.args[0], ['docker','exec','verified-frontend','nginx','-s','reload'])
            info[0]['NetworkSettings']['Ports']['8080/tcp'][0]['HostPort'] = '9999'
            with patch('deployment.manage.subprocess.run', return_value=SimpleNamespace(stdout=json.dumps(info))) as run:
                with self.assertRaises(RuntimeError): deployment.refresh_attached_erp_proxy()
                self.assertEqual(run.call_count, 1)

    def test_proxy_waits_for_pid_then_reloads(self):
        from types import SimpleNamespace
        from unittest.mock import Mock
        ok = SimpleNamespace(returncode=0, stdout='', stderr='syntax is ok')
        starting = SimpleNamespace(returncode=1, stdout='', stderr='open() /var/run/nginx.pid failed (2: No such file or directory)')
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment(Path(directory))
            execute = Mock(side_effect=[ok, starting, ok, ok])
            with patch('deployment.manage.time.sleep'):
                deployment.wait_and_reload_erp_proxy(execute, attempts=3)
            self.assertEqual(execute.call_count, 4)
            result=json.loads((Path(directory)/'erp-proxy-startup.json').read_text())
            self.assertTrue(result['ready'])
            self.assertEqual(result['attempts'][-1]['attempt'], 2)

    def test_proxy_permanent_failure_is_bounded_and_recorded(self):
        from types import SimpleNamespace
        from unittest.mock import Mock
        fail = SimpleNamespace(returncode=1, stdout='', stderr='container is restarting')
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment(Path(directory))
            execute = Mock(return_value=fail)
            with patch('deployment.manage.time.sleep'):
                with self.assertRaisesRegex(RuntimeError, 'erp-proxy-startup.json'):
                    deployment.wait_and_reload_erp_proxy(execute, attempts=3)
            self.assertEqual(execute.call_count, 3)
            result=json.loads((Path(directory)/'erp-proxy-startup.json').read_text())
            self.assertFalse(result['ready'])
            self.assertEqual(result['attempts'][-1]['output'], 'container is restarting')

    def test_proxy_configuration_error_is_not_retried_or_hidden(self):
        from types import SimpleNamespace
        from unittest.mock import Mock
        fail = SimpleNamespace(returncode=1, stdout='', stderr='[emerg] unknown directive "broken"')
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment(Path(directory))
            execute = Mock(return_value=fail)
            with patch('deployment.manage.time.sleep') as sleep:
                with self.assertRaisesRegex(RuntimeError, 'configuration is invalid'):
                    deployment.wait_and_reload_erp_proxy(execute, attempts=3)
            self.assertEqual(execute.call_count, 1)
            sleep.assert_not_called()

    def test_upgrade_migrates_null_catalog_port(self):
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment.__new__(Deployment)
            deployment.state = Path(directory)
            deployment.settings = {'web_port': 8091, 'catalog_port': None, 'installed': True}
            with patch.object(deployment, 'stop_managed_service') as stop_service, \
                    patch.object(deployment, 'stop_api') as stop_api:
                deployment.upgrade_settings()

            stop_service.assert_has_calls([call('gateway'), call('support'), call('orders')])
            stop_api.assert_called_once_with()
            self.assertEqual(deployment.settings['catalog_port'], 8093)
            saved = json.loads((Path(directory) / 'settings.json').read_text(encoding='utf-8'))
            self.assertEqual(saved['catalog_port'], 8093)

    def test_prepare_accepts_fully_isolated_ports_and_keeps_them_on_rerun(self):
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment(Path(directory))
            with patch('deployment.manage.port_free', return_value=True):
                deployment.prepare(18082, 18091, 18092, 18093, 18765)
            self.assertEqual([deployment.settings[k] for k in ('erp_port','web_port','orders_port','catalog_port','support_port')],
                             [18082,18091,18092,18093,18765])
            deployment.prepare(8082, 8091)
            self.assertEqual(deployment.catalog_port(), 18093)
            with patch.dict('deployment.manage.os.environ', {}, clear=True):
                self.assertEqual(deployment.orders_environment()['MAIN_SITE_URL'], 'http://localhost:18091')
                self.assertEqual(deployment.support_environment()['CATALOG_BASE_URL'], 'http://127.0.0.1:18093')

    def test_prepare_rejects_duplicate_ports_before_state_creation(self):
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment(Path(directory))
            with patch('deployment.manage.port_free', return_value=True):
                with self.assertRaises(RuntimeError): deployment.prepare(8082, 8091, 8091)
            self.assertFalse((Path(directory)/'settings.json').exists())

    def test_new_order_staff_are_private_unique_and_not_reset(self):
        from deployment import initialize_orders_staff
        from services.orders import app
        with tempfile.TemporaryDirectory() as directory:
            database = Path(directory)/'orders.sqlite3'
            credentials = Path(directory)/'initial-staff.txt'
            with patch.object(app, 'DATABASE', database):
                first = initialize_orders_staff.initialize(credentials)
                with app.connect() as db:
                    before = [tuple(row) for row in db.execute('SELECT * FROM staff ORDER BY username')]
                private_text = credentials.read_text()
                second = initialize_orders_staff.initialize(credentials)
                with app.connect() as db:
                    after = [tuple(row) for row in db.execute('SELECT * FROM staff ORDER BY username')]
            self.assertEqual(first['created'], 4)
            self.assertEqual(second['created'], 0)
            self.assertEqual(before, after)
            self.assertEqual(private_text, credentials.read_text())
            passwords = [line.split(': ',1)[1] for line in private_text.splitlines() if line.startswith('密码: ')]
            self.assertEqual(len(set(passwords)), 4)
            self.assertTrue(all(len(p) >= 24 for p in passwords))
            self.assertEqual(credentials.stat().st_mode & 0o777, 0o600)

    def test_support_initialization_runs_knowledge_before_sync_and_uses_checkpoint(self):
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment(Path(directory))
            deployment.settings = {'catalog_port':18093}
            calls=[]
            def initialize(command, **kwargs):
                calls.append(command)
                if 'import_knowledge.py' in command[1]:
                    target=Path(directory)/'support/workbench.sqlite3'
                    target.parent.mkdir(parents=True, exist_ok=True)
                    with sqlite3.connect(target) as db: db.execute('CREATE TABLE products(sku TEXT)')
                else:
                    with sqlite3.connect(Path(directory)/'support/workbench.sqlite3') as db:
                        db.execute("INSERT INTO products VALUES('verified-test-sku')")
            with patch('deployment.manage.subprocess.run', side_effect=initialize):
                deployment.initialize_support_data({'CATALOG_BASE_URL':'http://127.0.0.1:18093'})
                deployment.initialize_support_data({'CATALOG_BASE_URL':'http://127.0.0.1:18093'})
            self.assertEqual(len(calls), 2)
            self.assertTrue(calls[0][1].endswith('import_knowledge.py'))
            self.assertTrue(calls[1][1].endswith('sync_erp_parts.py'))
            self.assertTrue((Path(directory)/'support/imported-resources.json').exists())

    def test_support_sync_failure_does_not_mark_import_complete(self):
        with tempfile.TemporaryDirectory() as directory:
            deployment = Deployment(Path(directory))
            deployment.settings = {'catalog_port':18093}
            with patch('deployment.manage.subprocess.run', side_effect=subprocess.CalledProcessError(1,['import'])):
                with self.assertRaises(subprocess.CalledProcessError): deployment.initialize_support_data({})
            self.assertFalse((Path(directory)/'support/imported-resources.json').exists())


if __name__ == '__main__':
    unittest.main()

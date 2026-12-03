import io
import json
from pathlib import Path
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


if __name__ == '__main__':
    unittest.main()

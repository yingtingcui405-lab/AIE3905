import io
import unittest
from unittest.mock import patch

from deployment.manage import Deployment


class HealthResponse(io.BytesIO):
    def __init__(self, source_system):
        body = ('{"status":"ok","schema_version":"1.0","source_system":"'
                + source_system + '"}').encode()
        super().__init__(body)


class DeploymentHealthTests(unittest.TestCase):
    def setUp(self):
        self.deployment = Deployment.__new__(Deployment)
        self.deployment.settings = {'web_port': 8091}

    @patch('deployment.manage.urllib.request.urlopen')
    def test_healthy_uses_lightweight_endpoint_for_real_catalog(self, urlopen):
        urlopen.return_value = HealthResponse('real-manufacturer-research')

        self.assertTrue(self.deployment.healthy())
        urlopen.assert_called_once_with('http://127.0.0.1:8091/health', timeout=10)

    @patch('deployment.manage.urllib.request.urlopen')
    def test_healthy_rejects_another_catalog_source(self, urlopen):
        urlopen.return_value = HealthResponse('demo')

        self.assertFalse(self.deployment.healthy())


if __name__ == '__main__':
    unittest.main()

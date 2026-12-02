import json
import tempfile
from pathlib import Path
import unittest
from unittest.mock import patch,MagicMock
from deployment.manage import Deployment,ROOT,write

class DeploymentTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.d=Deployment(Path(self.temp.name));self.d.settings={'web_port':8091,'erp_port':8082,'installed':True}
    def test_legacy_upgrade_restarts_all_owned_services(self):
        events=[]
        with patch.object(self.d,'stop_managed_service',side_effect=lambda n:events.append(n)),patch.object(self.d,'stop_api',side_effect=lambda:events.append('catalog')):
            self.d.upgrade_settings()
        self.assertEqual(events,['gateway','support','orders','catalog'])
        self.assertEqual(self.d.settings['catalog_port'],8093)
    def test_healthy_process_with_stale_record_is_not_adopted(self):
        write(self.d.state/'orders-process.json',{'pid':123,'port':8092})
        with patch.object(self.d,'process_matches',return_value=False):
            with self.assertRaisesRegex(RuntimeError,'not adopted'):
                self.d.start_managed_service('orders',8092,[],{},lambda:True)
    def test_external_erp_not_stopped(self):
        self.d.settings['external_erp']=True
        with patch.object(self.d,'stop_managed_service'),patch.object(self.d,'stop_api'),patch.object(self.d,'compose') as compose:
            self.d.stop()
        compose.assert_not_called()
    def test_catalog_record_must_identify_this_config(self):
        foreign='/other/project/catalog.json'
        result=MagicMock(stdout=f'python {ROOT}/real_parts/tools/serve.py --config {foreign}')
        with patch('deployment.manage.subprocess.run',return_value=result):
            self.assertFalse(self.d.process_matches('catalog',{'pid':123,'config':foreign}))

if __name__=='__main__':unittest.main()

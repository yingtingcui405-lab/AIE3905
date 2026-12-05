"""Portable startup and clean distribution boundaries, without starting services."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import zipfile

from deployment import bootstrap
from tools import build_portable_package as package


class BootstrapTests(unittest.TestCase):
    def test_other_directory_venv_is_rejected(self):
        response = subprocess.CompletedProcess([], 0, json.dumps([[3, 13], '/old/path/.venv']))
        with patch.object(bootstrap.subprocess, 'run', return_value=response):
            self.assertFalse(bootstrap.compatible_python(Path('/new/.venv/bin/python'), Path('/new/.venv')))

    def test_current_directory_venv_is_accepted(self):
        response = subprocess.CompletedProcess([], 0, json.dumps([[3, 13], '/new/.venv']))
        with patch.object(bootstrap.subprocess, 'run', return_value=response):
            self.assertTrue(bootstrap.compatible_python(Path('/new/.venv/bin/python'), Path('/new/.venv')))

    def test_unsupported_python_is_rejected(self):
        response = subprocess.CompletedProcess([], 0, json.dumps([[3, 14], '/new/.venv']))
        with patch.object(bootstrap.subprocess, 'run', return_value=response):
            self.assertFalse(bootstrap.compatible_python(Path('/new/.venv/bin/python'), Path('/new/.venv')))

    def test_first_run_restores_manifest_data(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(bootstrap.subprocess, 'run') as run:
            root = Path(folder)
            bootstrap.prepare_data(root, Path('/python'))
            self.assertEqual(run.call_args.args[0], ['/python', str(root / 'deployment/fetch_data.py')])

    def test_installed_operational_updates_not_reset(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(bootstrap.subprocess, 'run') as run:
            root = Path(folder)
            for path, content in {
                'deployment/state/settings.json': '{"installed": true}',
                'real_parts/data/master.sqlite': 'reviewed updated master',
                'real_parts/data/products.json': 'reviewed updated products',
                'real_parts/gallery/mapping.json': 'reviewed new pictures',
            }.items():
                p = root / path; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(content)
            bootstrap.prepare_data(root, Path('/python'))
            run.assert_not_called()
            self.assertEqual((root / 'real_parts/data/products.json').read_text(), 'reviewed updated products')


class PortablePackageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name) / 'project'
        self.root.mkdir()
        self.write('index.html', 'website')
        self.write('启动独立站.sh', '#!/bin/bash\ntrue\n')
        self.write('deployment/bootstrap.py', '# bootstrap')
        self.write('deployment/data-manifest.json', '{}')
        self.write('services/support/knowledge/gdstar.json', '{"articles":[]}')
        for private in ['deployment/state/support.env', '.venv/bin/python',
                        'services/support/data/conversations.db', 'real_parts/config/catalog.json',
                        'autoparts_erp_project/config/compose.research-proxy.yaml']:
            self.write(private, 'private local values')
        content = b'approved gallery image'
        self.write('real_parts/runtime/pim/objects/image.jpg', content)
        self.manifest = {'files': [{'path': 'real_parts/runtime/pim/objects/image.jpg',
                                   'bytes': len(content), 'sha256': hashlib.sha256(content).hexdigest()}]}
        self.loader = patch.object(package, 'load_manifest', return_value=(self.manifest, {}, {}))
        self.loader.start()

    def tearDown(self):
        self.loader.stop(); self.temp.cleanup()

    def write(self, name, content):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content if isinstance(content, bytes) else content.encode())

    def test_shareable_archive_excludes_state_but_keeps_manifest_seed_objects(self):
        output = Path(self.temp.name) / 'complete.zip'
        result = package.build(self.root, output)
        self.assertTrue(result['crc_verified'])
        with zipfile.ZipFile(output) as z:
            names = z.namelist()
            self.assertIn('GDSTAR/real_parts/runtime/pim/objects/image.jpg', names)
            self.assertIn('GDSTAR/services/support/knowledge/gdstar.json', names)
            self.assertFalse(any('state/' in name or '.venv/' in name or 'config/' in name for name in names))
            self.assertEqual((z.getinfo('GDSTAR/启动独立站.sh').external_attr >> 16) & 0o777, 0o755)

    def test_modified_manifest_data_aborts_and_removes_partial_archive(self):
        self.write('real_parts/runtime/pim/objects/image.jpg', 'unexpected replacement')
        output = Path(self.temp.name) / 'bad.zip'
        with self.assertRaisesRegex(ValueError, 'differs from its manifest'):
            package.build(self.root, output)
        self.assertFalse(output.exists())
        self.assertFalse(output.with_name('bad.zip.partial').exists())

    def test_source_secret_is_rejected(self):
        self.write('docs/accidental.txt', 'key=' + 'sk-' + 'a' * 32)
        with self.assertRaisesRegex(ValueError, 'Credential-like'):
            package.gather_files(self.root)


if __name__ == '__main__':
    unittest.main()

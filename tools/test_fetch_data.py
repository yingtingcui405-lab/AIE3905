"""Offline tests for the release-data installer; never touches the real catalogue."""
import contextlib
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import stat
import tempfile
import unittest
from unittest.mock import patch
import zipfile

MODULE = Path(__file__).resolve().parents[1] / 'deployment/fetch_data.py'
spec = importlib.util.spec_from_file_location('gdstar_fetch_data', MODULE)
fetch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fetch)


def sha(data):
    return hashlib.sha256(data).hexdigest()


class FetchTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='gdstar-fetch-test-')
        self.base = Path(self.tmp.name)
        self.root = self.base / 'site'
        self.root.mkdir()
        self.parts = self.base / 'assets'
        self.parts.mkdir()
        self.payload = {'real_parts/data/example.json': b'{"sku":"REAL-1"}\n',
                        'real_parts/gallery/photos/example.jpg': b'photo-bytes'}
        self.manifest = {'schema_version': '1.0', 'repository': 'example/repo',
                         'release_tag': 'data-v1', 'files': [], 'assets': []}
        self.make_asset('data.zip', self.payload)
        (self.root / 'deployment').mkdir()
        self.save_manifest()

    def tearDown(self):
        self.tmp.cleanup()

    def make_asset(self, name, payload, zip_members=None):
        target = self.parts / name
        with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED) as z:
            for path, data in (zip_members or payload).items():
                z.writestr(path, data)
        raw = target.read_bytes()
        self.manifest['assets'].append({'name': name, 'bytes': len(raw), 'sha256': sha(raw),
                                       'url': 'https://example.test/' + name, 'files': len(payload)})
        self.manifest['files'].extend({'path': path, 'bytes': len(data), 'sha256': sha(data), 'asset': name}
                                      for path, data in payload.items())

    def save_manifest(self):
        path = self.root / 'deployment/data-manifest.json'
        path.write_text(json.dumps(self.manifest))
        return path

    def run_restore(self, **kw):
        m, a, g = fetch.load_manifest(self.save_manifest())
        return fetch.restore(self.root, m, a, g, **kw)

    def replace_zip(self, members):
        target = self.parts / 'data.zip'
        with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED) as z:
            for path, data in members:
                z.writestr(path, data)
        raw = target.read_bytes()
        self.manifest['assets'][0].update(bytes=len(raw), sha256=sha(raw))

    def assert_no_data(self):
        for path in self.payload:
            self.assertFalse((self.root / path).exists())

    def test_local_install_and_idempotent_rerun(self):
        first = self.run_restore(from_dir=self.parts)
        self.assertEqual(first['installed'], 2)
        self.assertEqual(first['present'], 2)
        for path, data in self.payload.items():
            self.assertEqual((self.root / path).read_bytes(), data)
        with patch.object(fetch, 'obtain_archive', side_effect=AssertionError('must not download')):
            second = self.run_restore()
        self.assertEqual(second['installed'], 0)
        self.assertEqual(second['assets_used'], 0)

    def test_check_only_creates_nothing(self):
        before = set(self.root.rglob('*'))
        result = self.run_restore(check_only=True)
        self.assertEqual(len(result['missing']), 2)
        self.assertEqual(before, set(self.root.rglob('*')))
        self.assertFalse((self.root / '.data-downloads').exists())

    def test_same_existing_file_keeps_inode(self):
        path = self.root / next(iter(self.payload))
        path.parent.mkdir(parents=True)
        path.write_bytes(self.payload[next(iter(self.payload))])
        ino = path.stat().st_ino
        result = self.run_restore(from_dir=self.parts)
        self.assertEqual(result['installed'], 1)
        self.assertEqual(ino, path.stat().st_ino)

    def test_existing_conflict_stops_before_download(self):
        path = self.root / next(iter(self.payload))
        path.parent.mkdir(parents=True)
        path.write_bytes(b'local modification')
        with patch.object(fetch, 'obtain_archive', side_effect=AssertionError('download attempted')):
            with self.assertRaises(fetch.DataError):
                self.run_restore(from_dir=self.parts)
        self.assertEqual(path.read_bytes(), b'local modification')
        self.assertFalse((self.root / 'real_parts/gallery').exists())

    def test_check_reports_same_size_hash_conflict(self):
        path, data = next(iter(self.payload.items()))
        target = self.root / path
        target.parent.mkdir(parents=True)
        target.write_bytes(b'X' * len(data))
        result = self.run_restore(check_only=True)
        self.assertEqual(result['mismatch'], [path])
        self.assertEqual(len(result['missing']), 1)

    def test_wrong_asset_hash_rejected(self):
        self.manifest['assets'][0]['sha256'] = '0' * 64
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assert_no_data()

    def test_extra_zip_member_rejected(self):
        self.replace_zip(list(self.payload.items()) + [('extra.txt', b'unexpected')])
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assert_no_data()

    def test_missing_zip_member_rejected(self):
        self.replace_zip(list(self.payload.items())[:1])
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assert_no_data()

    def test_duplicate_zip_member_rejected(self):
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            self.replace_zip(list(self.payload.items()) + [next(iter(self.payload.items()))])
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assert_no_data()

    def test_bad_member_hash_does_not_partially_install_asset(self):
        entries = list(self.payload.items())
        entries[1] = (entries[1][0], b'X' * len(entries[1][1]))
        self.replace_zip(entries)
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assert_no_data()

    def test_zip_path_traversal_absolute_and_windows_paths(self):
        for bad in ('../escape.txt', '/absolute.txt', 'C:/absolute.txt', 'a\\..\\escape', 'a/./b'):
            with self.subTest(path=bad):
                self.replace_zip(list(self.payload.items()) + [(bad, b'bad')])
                with self.assertRaises(fetch.DataError):
                    self.run_restore(from_dir=self.parts)
                self.assert_no_data()

    def test_zip_symlink_rejected(self):
        info = zipfile.ZipInfo(next(iter(self.payload)))
        info.create_system = 3
        info.external_attr = (stat.S_IFLNK | 0o777) << 16
        self.replace_zip([(info, b'../../outside')] + list(self.payload.items())[1:])
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assert_no_data()

    def test_target_parent_symlink_rejected(self):
        outside = self.base / 'outside'
        outside.mkdir()
        (self.root / 'real_parts').symlink_to(outside, target_is_directory=True)
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assertEqual(list(outside.iterdir()), [])

    def test_target_file_symlink_rejected(self):
        path = self.root / next(iter(self.payload))
        path.parent.mkdir(parents=True)
        outside = self.base / 'outside'
        outside.write_bytes(b'unchanged')
        path.symlink_to(outside)
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assertEqual(outside.read_bytes(), b'unchanged')

    def test_cache_parent_symlink_rejected(self):
        outside = self.base / 'outside'
        outside.mkdir()
        (self.root / '.data-downloads').symlink_to(outside, target_is_directory=True)
        with self.assertRaises(fetch.DataError):
            self.run_restore(from_dir=self.parts)
        self.assertEqual(list(outside.iterdir()), [])

    def test_completed_cache_reused_without_network(self):
        cache = self.root / '.data-downloads'
        cache.mkdir()
        (cache / 'data.zip').write_bytes((self.parts / 'data.zip').read_bytes())
        with patch.object(fetch.urllib.request, 'urlopen', side_effect=AssertionError('network attempted')):
            result = self.run_restore()
        self.assertEqual(result['installed'], 2)

    def test_only_missing_asset_is_read(self):
        self.make_asset('other.zip', {'real_parts/raw/other.txt': b'other'})
        target = self.root / 'real_parts/raw/other.txt'
        target.parent.mkdir(parents=True)
        target.write_bytes(b'other')
        (self.parts / 'other.zip').unlink()
        result = self.run_restore(from_dir=self.parts)
        self.assertEqual(result['assets_used'], 1)
        self.assertEqual(result['present'], 3)

    def test_conflicting_file_race_is_not_overwritten(self):
        row = self.manifest['files'][0]
        staged = self.base / 'staged'
        staged.write_bytes(self.payload[row['path']])
        original = fetch.os.link
        def raced(src, dst, **kw):
            if dst == row['path'].split('/')[-1]:
                fd = fetch.os.open(dst, fetch.os.O_WRONLY | fetch.os.O_CREAT | fetch.os.O_EXCL, 0o644, dir_fd=kw['dst_dir_fd'])
                with fetch.os.fdopen(fd, 'wb') as f:
                    f.write(b'concurrent-edit')
            return original(src, dst, **kw)
        with patch.object(fetch.os, 'link', side_effect=raced):
            with self.assertRaises(fetch.DataError):
                fetch.install_missing(self.root, row, staged)
        self.assertEqual((self.root / row['path']).read_bytes(), b'concurrent-edit')

    def test_manifest_duplicate_and_unsafe_paths(self):
        for bad in ('../x', '/x', 'C:/x', 'a\\b', 'a//b'):
            with self.subTest(path=bad):
                self.manifest['files'][0]['path'] = bad
                with self.assertRaises(fetch.DataError):
                    fetch.load_manifest(self.save_manifest())
        self.manifest['files'][0]['path'] = self.manifest['files'][1]['path']
        with self.assertRaises(fetch.DataError):
            fetch.load_manifest(self.save_manifest())

    def test_asset_count_must_match_manifest(self):
        self.manifest['assets'][0]['files'] = 99
        with self.assertRaises(fetch.DataError):
            fetch.load_manifest(self.save_manifest())

    def test_cli_check_returns_nonzero_without_writes(self):
        with patch.object(fetch, 'ROOT', self.root), contextlib.redirect_stdout(io.StringIO()) as output:
            status = fetch.main(['--check'])
        self.assertEqual(status, 1)
        self.assertEqual(json.loads(output.getvalue())['missing'], 2)
        self.assertFalse((self.root / '.data-downloads').exists())

    def test_interrupted_download_restarts_without_using_partial(self):
        class Broken(io.BytesIO):
            def geturl(self):
                return 'https://example.test/data.zip'
            def read(self, size=-1):
                raise TimeoutError('simulated timeout')
        with patch.object(fetch.urllib.request, 'urlopen', return_value=Broken(b'')):
            with self.assertRaises(TimeoutError):
                self.run_restore()
        self.assertEqual(list((self.root / '.data-downloads').iterdir()), [])
        class Complete(io.BytesIO):
            def geturl(self):
                return 'https://example.test/data.zip'
        with patch.object(fetch.urllib.request, 'urlopen', return_value=Complete((self.parts / 'data.zip').read_bytes())):
            result = self.run_restore()
        self.assertEqual(result['installed'], 2)
        self.assertTrue((self.root / '.data-downloads/data.zip').exists())


if __name__ == '__main__':
    unittest.main(verbosity=2)

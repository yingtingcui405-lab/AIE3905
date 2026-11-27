#!/usr/bin/env python3
"""Restore release data without replacing existing files (Python standard library)."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import sys
import tempfile
import unicodedata
import urllib.parse
import urllib.request
import uuid
import zipfile

ROOT = Path(__file__).resolve().parent.parent
CHUNK = 1024 * 1024
NOFOLLOW = getattr(os, 'O_NOFOLLOW', 0)
DIRECTORY = getattr(os, 'O_DIRECTORY', 0)


class DataError(Exception):
    pass


def safe_name(value, *, asset=False):
    if not isinstance(value, str) or not value or '\\' in value or '\x00' in value:
        raise DataError('Invalid relative path')
    parts = value.split('/')
    if (any(p in ('', '.', '..') or ':' in p for p in parts)
            or PurePosixPath(value).is_absolute()
            or any(ord(c) < 32 for c in value)
            or (asset and len(parts) != 1)):
        raise DataError('Unsafe path: ' + value)
    return value


def valid_hash(value):
    return isinstance(value, str) and re.fullmatch(r'[0-9a-f]{64}', value) is not None


def load_manifest(path):
    with Path(path).open(encoding='utf-8') as f:
        data = json.load(f)
    if data.get('schema_version') != '1.0':
        raise DataError('Unsupported data manifest version')
    if not isinstance(data.get('files'), list) or not isinstance(data.get('assets'), list):
        raise DataError('Manifest needs files and assets arrays')
    if not re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+', data.get('repository', '')):
        raise DataError('Invalid repository')
    if not isinstance(data.get('release_tag'), str) or not data['release_tag']:
        raise DataError('Missing release tag')
    assets = {}
    for row in data['assets']:
        name = safe_name(row['name'], asset=True)
        if name in assets or type(row.get('bytes')) is not int or row['bytes'] < 0 or not valid_hash(row.get('sha256')):
            raise DataError('Invalid or duplicate asset: ' + name)
        if type(row.get('files')) is not int or row['files'] < 0:
            raise DataError('Asset files must be a nonnegative count: ' + name)
        assets[name] = row
    seen = set()
    by_asset = {name: {} for name in assets}
    for row in data['files']:
        name = safe_name(row['path'])
        portable_key = unicodedata.normalize('NFC', name).casefold()
        if portable_key in seen:
            raise DataError('Duplicate or case-conflicting path: ' + name)
        seen.add(portable_key)
        if type(row.get('bytes')) is not int or row['bytes'] < 0 or not valid_hash(row.get('sha256')):
            raise DataError('Invalid file size or hash: ' + name)
        if row.get('asset') not in assets:
            raise DataError('Unknown asset for ' + name)
        by_asset[row['asset']][name] = row
    for name, entries in by_asset.items():
        if len(entries) != assets[name]['files']:
            raise DataError('Asset member count disagrees: ' + name)
    return data, assets, by_asset


def parent_fd(root, relative, *, create=False):
    """Traverse using directory descriptors; never follow a target-directory symlink."""
    safe_name(relative)
    fd = os.open(root, os.O_RDONLY | DIRECTORY | NOFOLLOW)
    try:
        for part in relative.split('/')[:-1]:
            if create:
                try:
                    os.mkdir(part, mode=0o755, dir_fd=fd)
                except FileExistsError:
                    pass
            try:
                child = os.open(part, os.O_RDONLY | DIRECTORY | NOFOLLOW, dir_fd=fd)
            except FileNotFoundError:
                os.close(fd)
                return None
            except OSError as exc:
                raise DataError('Unsafe or inaccessible parent directory: ' + relative) from exc
            os.close(fd)
            fd = child
        return fd
    except BaseException:
        os.close(fd)
        raise


def stream_hash(file):
    total = 0
    h = hashlib.sha256()
    while block := file.read(CHUNK):
        total += len(block)
        h.update(block)
    return total, h.hexdigest()


def inspect_file(root, row):
    fd = parent_fd(root, row['path'])
    if fd is None:
        return 'missing'
    try:
        try:
            info = os.stat(row['path'].split('/')[-1], dir_fd=fd, follow_symlinks=False)
        except FileNotFoundError:
            return 'missing'
        if not stat.S_ISREG(info.st_mode):
            raise DataError('Target is not a regular file (symlinks are refused): ' + row['path'])
        if info.st_size != row['bytes']:
            return 'mismatch'
        try:
            handle = os.open(row['path'].split('/')[-1], os.O_RDONLY | NOFOLLOW, dir_fd=fd)
        except OSError as exc:
            raise DataError('Target changed or cannot be opened: ' + row['path']) from exc
        with os.fdopen(handle, 'rb') as f:
            before = os.fstat(f.fileno())
            size, sha = stream_hash(f)
            after = os.fstat(f.fileno())
        if (before.st_ino, before.st_size, before.st_mtime_ns) != (after.st_ino, after.st_size, after.st_mtime_ns):
            raise DataError('File changed during checking: ' + row['path'])
        return 'present' if size == row['bytes'] and sha == row['sha256'] else 'mismatch'
    finally:
        os.close(fd)


def check_files(root, files):
    result = {'checked': len(files), 'present': 0, 'missing': [], 'mismatch': []}
    for row in files:
        status = inspect_file(root, row)
        if status == 'present':
            result['present'] += 1
        else:
            result[status].append(row['path'])
    return result


def verify_archive_file(path, asset):
    if path.is_symlink() or not path.is_file():
        raise DataError('Asset is not a regular file: ' + str(path))
    with path.open('rb') as f:
        size, sha = stream_hash(f)
    if size != asset['bytes'] or sha != asset['sha256']:
        raise DataError('Asset bytes/hash do not match manifest: ' + asset['name'])


def ensure_cache(root):
    fd = parent_fd(root, '.data-downloads/cache-file', create=True)
    if fd is None:
        raise DataError('Cannot create download cache')
    os.close(fd)
    return root / '.data-downloads'


def asset_url(manifest, asset):
    url = asset.get('url') or ('https://github.com/' + manifest['repository'] + '/releases/download/'
                              + urllib.parse.quote(manifest['release_tag'], safe='') + '/'
                              + urllib.parse.quote(asset['name'], safe=''))
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != 'https' or not parsed.netloc or parsed.username or parsed.password:
        raise DataError('Release download URL must use HTTPS without credentials')
    return url


def obtain_archive(root, manifest, asset, from_dir=None):
    if from_dir is not None:
        source = Path(from_dir) / asset['name']
        verify_archive_file(source, asset)
        return source
    cache = ensure_cache(root)
    target = cache / asset['name']
    if target.exists() or target.is_symlink():
        verify_archive_file(target, asset)
        return target
    request = urllib.request.Request(asset_url(manifest, asset), headers={'User-Agent': 'GDSTAR-data-fetch/1.0'})
    # Unique partial files are never accepted as complete archives. No byte-range resume.
    handle, temporary = tempfile.mkstemp(prefix='.download-', suffix='.part', dir=cache)
    temporary = Path(temporary)
    try:
        with os.fdopen(handle, 'wb') as dest, urllib.request.urlopen(request, timeout=60) as response:
            if urllib.parse.urlsplit(response.geturl()).scheme != 'https':
                raise DataError('Refusing a non-HTTPS download redirect')
            total = 0
            h = hashlib.sha256()
            while block := response.read(CHUNK):
                total += len(block)
                if total > asset['bytes']:
                    raise DataError('Download exceeds manifest size: ' + asset['name'])
                h.update(block)
                dest.write(block)
            dest.flush()
            os.fsync(dest.fileno())
        if total != asset['bytes'] or h.hexdigest() != asset['sha256']:
            raise DataError('Incomplete or mismatched download: ' + asset['name'])
        try:
            os.link(temporary, target, follow_symlinks=False)
        except FileExistsError:
            verify_archive_file(target, asset)
        return target
    finally:
        temporary.unlink(missing_ok=True)


def extract_verified(archive, expected, stage):
    """Verify the exact archive member set before extracting any declared data."""
    with zipfile.ZipFile(archive) as z:
        entries = z.infolist()
        names = []
        for item in entries:
            name = safe_name(item.filename)
            kind = stat.S_IFMT(item.external_attr >> 16)
            if item.is_dir() or kind not in (0, stat.S_IFREG) or item.flag_bits & 1:
                raise DataError('Non-regular/encrypted ZIP member refused: ' + name)
            names.append(name)
        if len(names) != len(set(names)) or set(names) != set(expected):
            raise DataError('ZIP member set differs from the manifest')
        for item in entries:
            row = expected[item.filename]
            if item.file_size != row['bytes']:
                raise DataError('ZIP member size differs: ' + item.filename)
            target = stage / item.filename
            target.parent.mkdir(parents=True, exist_ok=True)
            total = 0
            h = hashlib.sha256()
            with z.open(item) as source, target.open('xb') as dest:
                while block := source.read(CHUNK):
                    total += len(block)
                    if total > row['bytes']:
                        raise DataError('Expanded ZIP member exceeds declared size: ' + item.filename)
                    h.update(block)
                    dest.write(block)
            if total != row['bytes'] or h.hexdigest() != row['sha256']:
                raise DataError('ZIP member hash differs: ' + item.filename)


def install_missing(root, row, staged):
    status = inspect_file(root, row)
    if status == 'present':
        return False
    if status == 'mismatch':
        raise DataError('Existing file differs; refusing to overwrite: ' + row['path'])
    fd = parent_fd(root, row['path'], create=True)
    if fd is None:
        raise DataError('Cannot create target parent')
    name = row['path'].split('/')[-1]
    temporary = '.gdstar-install-' + uuid.uuid4().hex + '.tmp'
    try:
        handle = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL | NOFOLLOW, 0o644, dir_fd=fd)
        with staged.open('rb') as source, os.fdopen(handle, 'wb') as dest:
            shutil.copyfileobj(source, dest, CHUNK)
            dest.flush()
            os.fsync(dest.fileno())
        try:
            # Same-directory hard link publishes the fully written inode atomically and cannot overwrite.
            os.link(temporary, name, src_dir_fd=fd, dst_dir_fd=fd, follow_symlinks=False)
        except FileExistsError:
            if inspect_file(root, row) == 'present':
                return False
            raise DataError('A conflicting file appeared; refusing to overwrite: ' + row['path'])
        return True
    finally:
        try:
            os.unlink(temporary, dir_fd=fd)
        except FileNotFoundError:
            pass
        os.close(fd)


def restore(root, manifest, assets, by_asset, *, from_dir=None, check_only=False):
    before = check_files(root, manifest['files'])
    if check_only:
        return dict(before, installed=0, assets_used=0, no_overwrite=True)
    if before['mismatch']:
        raise DataError('Existing files differ; no download or replacement performed: '
                        + ', '.join(before['mismatch'][:12]))
    missing = set(before['missing'])
    installed = 0
    used = 0
    for name, entries in by_asset.items():
        if not (set(entries) & missing):
            continue
        archive = obtain_archive(root, manifest, assets[name], from_dir)
        cache = ensure_cache(root)
        with tempfile.TemporaryDirectory(prefix='.verified-', dir=cache) as folder:
            stage = Path(folder)
            extract_verified(archive, entries, stage)
            # Recheck every target after complete validation, before installing this asset.
            current = check_files(root, list(entries.values()))
            if current['mismatch']:
                raise DataError('A target changed while validating the asset; no replacement performed')
            for row in entries.values():
                installed += install_missing(root, row, stage / row['path'])
        used += 1
    after = check_files(root, manifest['files'])
    if after['missing'] or after['mismatch']:
        raise DataError('Final data verification failed; existing files were not overwritten')
    return dict(after, installed=installed, assets_used=used, no_overwrite=True)


def public_summary(result):
    return {'checked': result['checked'], 'present': result['present'],
            'missing': len(result['missing']), 'mismatch': len(result['mismatch']),
            'installed': result['installed'], 'assets_used': result['assets_used'],
            'missing_paths': result['missing'][:20], 'mismatch_paths': result['mismatch'][:20],
            'paths_truncated': len(result['missing']) > 20 or len(result['mismatch']) > 20,
            'no_overwrite': True,
            'note': 'Existing identical files are kept. Different existing files are never overwritten.'}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--from-dir', type=Path, help='Use complete local release ZIP assets instead of downloading')
    parser.add_argument('--check', action='store_true', help='Check every declared file without modifying anything')
    args = parser.parse_args(argv)
    try:
        manifest, assets, grouped = load_manifest(ROOT / 'deployment/data-manifest.json')
        result = restore(ROOT, manifest, assets, grouped, from_dir=args.from_dir, check_only=args.check)
        print(json.dumps(public_summary(result), ensure_ascii=False, indent=2))
        return 1 if result['missing'] or result['mismatch'] else 0
    except KeyboardInterrupt:
        print('Interrupted. Rerun to reuse verified complete archives; partial downloads are not resumed.', file=sys.stderr)
        return 130
    except (DataError, OSError, ValueError, KeyError, TypeError, zipfile.BadZipFile, RuntimeError) as exc:
        print('Data restore failed: ' + str(exc), file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())

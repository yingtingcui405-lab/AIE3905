"""Build a clean, complete sharing ZIP, never copying machine state or credentials.

Data is allowlisted by the immutable Release manifest; runtime/pim contains only
the declared clean seed. Do not ZIP the live project directory manually.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import stat
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'deployment'))
from fetch_data import load_manifest

SOURCE_DIRS = ['.github', 'assets', 'css', 'js', 'autoparts_erp_project/catalog',
               'deployment', 'docs', 'maintenance', 'services', 'tools',
               'real_parts/tools']
EXCLUDED_DIRS = {'state', 'runtime', 'logs', 'data', 'node_modules', '__pycache__',
                 '.git', '.venv', '.secrets', 'test-results', 'playwright-report'}
EXCLUDED_SUFFIXES = ('.log', '.pid', '.pyc', '.pyo', '.zip', '.sqlite', '.sqlite3',
                     '.db', '-wal', '-shm', '-journal', '.pem', '.key', '.p12', '.pfx')
SENSITIVE_NAMES = {'private.json', 'initial-admin.txt', 'support.env', 'admin-key'}


def secret_free_path(relative: Path) -> bool:
    if any(part in EXCLUDED_DIRS or part.startswith(('state-', '.venv-', '.data-downloads'))
           for part in relative.parts[:-1]):
        return False
    name = relative.name
    return (name not in SENSITIVE_NAMES and name not in {'.DS_Store'}
            and not name.startswith('.env') and not name.endswith(EXCLUDED_SUFFIXES))


def gather_files(root: Path):
    manifest, _, _ = load_manifest(root / 'deployment/data-manifest.json')
    data = {row['path']: row for row in manifest['files']}
    for name in data:
        if not (name.startswith(('real_parts/data/', 'real_parts/gallery/', 'real_parts/raw/'))
                or re.match(r'^real_parts/phase[0-9]+/', name)
                or name == 'real_parts/runtime/pim/pim.sqlite'
                or name.startswith('real_parts/runtime/pim/objects/')):
            raise ValueError('Manifest file is outside shareable data roots: ' + name)
    selected = set(data)
    for folder in SOURCE_DIRS:
        for path in (root / folder).rglob('*'):
            relative = path.relative_to(root)
            if secret_free_path(relative) and (path.is_file() or path.is_symlink()):
                selected.add(relative.as_posix())
    for path in root.iterdir():
        if path.is_file() and (path.suffix in {'.md', '.html', '.txt', '.command', '.sh', '.bat'}
                              or path.name in {'.gitignore', '.gitattributes'}) and secret_free_path(path.relative_to(root)):
            selected.add(path.name)
    for name in selected:
        path = root / name
        if path.is_symlink() or not path.is_file():
            raise ValueError('Missing or symlinked package file: ' + name)
        if name not in data and path.stat().st_size < 4 * 1024**2:
            contents = path.read_bytes()
            if re.search(rb'(?<![A-Za-z0-9])(?:sk-[0-9a-f]{32,}|gh[pousr]_[A-Za-z0-9]{20,})(?![A-Za-z0-9])', contents):
                raise ValueError('Credential-like value in source; inspect privately: ' + name)
    seed = root / 'real_parts/runtime/pim/pim.sqlite'
    if 'real_parts/runtime/pim/pim.sqlite' in data:
        with sqlite3.connect(seed.as_uri() + '?mode=ro', uri=True) as db:
            if db.execute('SELECT COUNT(*) FROM sessions').fetchone()[0]:
                raise ValueError('Clean PIM seed unexpectedly contains login sessions')
    return sorted(selected), data


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024**2), b''):
            h.update(block)
    return h.hexdigest()


def build(root: Path, output: Path, *, dry_run=False):
    files, data = gather_files(root)
    summary = {'files': len(files), 'manifest_data_files': len(data),
               'uncompressed_bytes': sum((root / f).stat().st_size for f in files),
               'excluded': ['machine state', 'credentials', 'virtual environments', 'old versions'],
               'root_folder': 'GDSTAR', 'data_mode': 'complete'}
    if dry_run:
        return summary
    output = output.resolve()
    if output.is_relative_to(root):
        raise ValueError('Output must be outside the running project')
    if output.exists():
        raise ValueError('Output already exists; use a new filename')
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_name(output.name + '.partial')
    entries = []
    try:
        with zipfile.ZipFile(temporary, 'w', zipfile.ZIP_DEFLATED, compresslevel=4, allowZip64=True) as archive:
            for index, name in enumerate(files):
                path = root / name
                before = path.stat()
                info = zipfile.ZipInfo('GDSTAR/' + name)
                info.compress_type = zipfile.ZIP_DEFLATED
                executable = path.suffix in {'.command', '.sh'}
                info.create_system = 3
                info.external_attr = (stat.S_IFREG | (0o755 if executable else 0o644)) << 16
                info.file_size = before.st_size
                h = hashlib.sha256()
                size = 0
                with path.open('rb') as source, archive.open(info, 'w', force_zip64=True) as target:
                    for block in iter(lambda: source.read(1024**2), b''):
                        target.write(block); h.update(block); size += len(block)
                after = path.stat()
                if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
                    raise ValueError('File changed while packaging: ' + name)
                sha = h.hexdigest()
                if name in data and (size != data[name]['bytes'] or sha != data[name]['sha256']):
                    raise ValueError('Release data differs from its manifest: ' + name)
                entries.append({'path': name, 'bytes': size, 'sha256': sha})
                if index and index % 1000 == 0:
                    print(f'Packed {index}/{len(files)} files', flush=True)
            archive.writestr('GDSTAR/PACKAGE-MANIFEST.json', json.dumps({
                'schema_version': 1, 'created_at': datetime.now(timezone.utc).isoformat(),
                **summary, 'files': entries}, ensure_ascii=False, indent=2) + '\n')
        with zipfile.ZipFile(temporary) as archive:
            corrupt = archive.testzip()
            if corrupt:
                raise ValueError('Archive CRC verification failed: ' + corrupt)
        temporary.rename(output)
        summary.update(output=str(output), bytes=output.stat().st_size, sha256=digest(output), crc_verified=True)
        output.with_suffix(output.suffix + '.sha256').write_text(summary['sha256'] + '  ' + output.name + '\n')
        output.with_suffix(output.suffix + '.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n')
        return summary
    except BaseException:
        temporary.unlink(missing_ok=True)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    print(json.dumps(build(ROOT, args.output, dry_run=args.dry_run), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()

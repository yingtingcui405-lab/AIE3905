"""Build immutable Release data assets; code remains in Git. Run only by the owner."""
import argparse
import hashlib
import json
from pathlib import Path
import sqlite3
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def files_under(folder):
    if not folder.exists():
        return []
    result = []
    for path in sorted(folder.rglob('*')):
        if path.is_symlink():
            raise ValueError('Symlink is not allowed: ' + str(path))
        if path.is_file():
            if path.name.startswith('.') or path.name.endswith(('-wal', '-shm', '-journal')):
                raise ValueError('Unexpected runtime/hidden data file: ' + str(path))
            result.append(path)
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, required=True)
    p.add_argument('--tag', required=True)
    args = p.parse_args()
    if any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._' for c in args.tag):
        p.error('Tag contains unsafe characters')
    out = args.output.resolve()
    if out.exists() and any(out.iterdir()):
        p.error('Use an empty output directory and a new release tag')
    out.mkdir(parents=True, exist_ok=True)
    base = ROOT / 'real_parts'
    seed = base / 'runtime/pim/pim.sqlite'
    with sqlite3.connect(seed.as_uri() + '?mode=ro', uri=True) as db:
        if db.execute('select count(*) from sessions').fetchone()[0]:
            raise ValueError('PIM seed contains live sessions; refuse to publish')
    groups = {
        'master': files_under(base / 'data') + [seed] + files_under(base / 'runtime/pim/objects'),
        'gallery': files_under(base / 'gallery'),
        'sources': files_under(base / 'raw') + [f for folder in sorted(base.glob('phase*')) for f in files_under(folder)],
    }
    doc = dict(schema_version='1.0', repository='yingtingcui405-lab/AIE3905', release_tag=args.tag,
               files=[], assets=[])
    for group, paths in groups.items():
        chunks, current, size = [], [], 0
        for path in paths:
            length = path.stat().st_size
            if length >= 1800 * 1024**2:
                raise ValueError('Single data file exceeds release size budget')
            if current and size + length > 900 * 1024**2:
                chunks.append(current)
                current, size = [], 0
            current.append(path)
            size += length
        if current:
            chunks.append(current)
        for number, chunk in enumerate(chunks, 1):
            name = f'gdstar-{group}-{number:02d}.zip'
            target = out / name
            print(f'Building {name}: {len(chunk)} files', flush=True)
            with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED, compresslevel=4) as z:
                for path in chunk:
                    relative = path.relative_to(ROOT).as_posix()
                    before = (path.stat().st_mtime_ns, path.stat().st_size)
                    sha = digest(path)
                    z.write(path, relative)
                    if before != (path.stat().st_mtime_ns, path.stat().st_size):
                        raise ValueError('Source changed during packaging: ' + relative)
                    doc['files'].append(dict(path=relative, bytes=before[1], sha256=sha, asset=name))
            if target.stat().st_size >= 2 * 1024**3:
                raise ValueError('Release asset exceeds GitHub limit')
            doc['assets'].append(dict(name=name, bytes=target.stat().st_size, sha256=digest(target), files=len(chunk),
                url=f'https://github.com/{doc["repository"]}/releases/download/{args.tag}/{name}'))
    manifest = ROOT / 'deployment/data-manifest.json'
    manifest.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + '\n')
    (out / 'SHA256SUMS.txt').write_text(''.join(f'{a["sha256"]}  {a["name"]}\n' for a in doc['assets']))
    print(json.dumps(dict(files=len(doc['files']), assets=doc['assets'], manifest=str(manifest)), ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()

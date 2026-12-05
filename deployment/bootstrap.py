"""Prepare a machine-local Python environment and release data, then launch GD-STAR.

Run with Python 3.11-3.13, preferably through the root shell launcher.
No credentials, operating-system security settings, or existing data are reset.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
import venv

ROOT = Path(__file__).resolve().parents[1]


def compatible_python(executable: Path, expected_prefix: Path) -> bool:
    try:
        result = subprocess.run(
            [str(executable), '-c', 'import sys,json; print(json.dumps([sys.version_info[:2],sys.prefix]))'],
            capture_output=True, text=True, timeout=15, check=True,
        )
        version, prefix = json.loads(result.stdout)
        return (3, 11) <= tuple(version) <= (3, 13) and Path(prefix).resolve() == expected_prefix.resolve()
    except (OSError, ValueError, subprocess.SubprocessError):
        return False


def prepare_environment(root: Path) -> Path:
    env = root / '.venv'
    python = env / 'bin/python'
    if not compatible_python(python, env):
        if env.exists() or env.is_symlink():
            backup = root / ('.venv-unusable-' + str(time.time_ns()))
            env.rename(backup)
            print('原 Python 环境不能在当前路径运行，已保留为 ' + backup.name, flush=True)
        print('正在为当前电脑创建 Python 环境……', flush=True)
        venv.EnvBuilder(with_pip=True).create(env)
    requirement_paths = [root / 'deployment/requirements.txt', root / 'services/support/requirements.txt']
    fingerprint = hashlib.sha256(b'\n'.join(p.read_bytes() for p in requirement_paths)).hexdigest()
    stamp = env / '.gdstar-requirements.sha256'
    modules = subprocess.run([str(python), '-c', 'import PIL,fitz,fastapi,uvicorn,pydantic'],
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not stamp.exists() or stamp.read_text().strip() != fingerprint or modules.returncode:
        print('正在安装当前版本依赖；首次运行需要网络……', flush=True)
        subprocess.run([str(python), '-m', 'pip', 'install', '-r', str(requirement_paths[0])],
                       cwd=root, check=True)
        subprocess.run([str(python), '-m', 'pip', 'check'], cwd=root, check=True)
        stamp.write_text(fingerprint + '\n')
    return python


def prepare_data(root: Path, python: Path) -> None:
    settings = root / 'deployment/state/settings.json'
    installed = False
    if settings.exists():
        installed = bool(json.loads(settings.read_text()).get('installed'))
    if installed:
        # Reviewed operational updates must not be reset to the original Release.
        required = ['real_parts/data/master.sqlite', 'real_parts/data/products.json',
                    'real_parts/gallery/mapping.json']
        missing = [name for name in required if not (root / name).is_file()]
        if missing:
            raise RuntimeError('已安装环境缺少核心文件，保留运行数据并停止：' + ', '.join(missing))
        print('保留本机现有部署和商品更新。', flush=True)
        return
    print('首次启动：校验商品、图库和来源文件；源码包会恢复缺失的 Release 数据……', flush=True)
    subprocess.run([str(python), str(root / 'deployment/fetch_data.py')], cwd=root, check=True)


def require_docker() -> None:
    if not shutil.which('docker'):
        # Finder does not necessarily inherit the interactive shell PATH.
        for folder in [Path('/Applications/Docker.app/Contents/Resources/bin'),
                       Path.home() / '.docker/bin', Path('/usr/local/bin')]:
            if (folder / 'docker').is_file():
                os.environ['PATH'] = str(folder) + os.pathsep + os.environ.get('PATH', '')
                break
    if not shutil.which('docker'):
        raise RuntimeError('请先安装并启动 Docker Desktop；Windows 还需启用 WSL2 集成。')
    result = subprocess.run(['docker', 'info', '--format', '{{.ServerVersion}}'],
                            capture_output=True, text=True, timeout=30)
    if result.returncode:
        raise RuntimeError('Docker 尚未就绪。请打开 Docker Desktop，等待运行完成后重试。')
    subprocess.run(['docker', 'compose', 'version'], check=True)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--no-browser', action='store_true')
    parser.add_argument('--prepare-only', action='store_true', help='Prepare Python/data without starting services')
    parser.add_argument('--pim', action='store_true', help='Start the complete stack, then open the media administration page only')
    args = parser.parse_args(argv)
    if args.pim and args.no_browser:
        parser.error('--pim opens the media page; do not combine it with --no-browser')
    try:
        if not (3, 11) <= sys.version_info[:2] <= (3, 13):
            raise RuntimeError('需要 Python 3.11–3.13，请使用根目录启动脚本。')
        if os.name == 'nt':
            raise RuntimeError('Windows 请使用启动独立站.bat，通过 WSL2 运行。')
        if not args.prepare_only:
            require_docker()
        python = prepare_environment(ROOT)
        prepare_data(ROOT, python)
        if not args.prepare_only:
            command = [str(python), str(ROOT / 'deployment/launch.py')]
            if args.no_browser or args.pim:
                command.append('--no-browser')
            subprocess.run(command, cwd=ROOT, check=True)
            settings = json.loads((ROOT / "deployment/state/settings.json").read_text())
            (ROOT / "deployment/state/website-url.txt").write_text(
                "http://localhost:" + str(int(settings["web_port"])) + "/\n")
            if args.pim:
                subprocess.run([str(python), str(ROOT / 'deployment/manage.py'), 'pim'], cwd=ROOT, check=True)
        return 0
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as exc:
        print('\n启动未完成：' + str(exc), file=sys.stderr)
        print('现有数据库与账号未清空。请查看 deployment/README.md 后重试。', file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())

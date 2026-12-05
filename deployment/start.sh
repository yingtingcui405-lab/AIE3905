#!/bin/bash
# Portable macOS/Linux/WSL entry point. Does not disable Gatekeeper.
set -eu
cd -- "$(dirname -- "$0")/.."
for candidate in python3.13 python3.12 python3.11 python3 \
  /opt/homebrew/bin/python3.13 /opt/homebrew/bin/python3.12 /opt/homebrew/bin/python3.11 \
  /usr/local/bin/python3.13 /usr/local/bin/python3.12 /usr/local/bin/python3.11 \
  /Library/Frameworks/Python.framework/Versions/3.13/bin/python3.13 \
  /Library/Frameworks/Python.framework/Versions/3.12/bin/python3.12 \
  /Library/Frameworks/Python.framework/Versions/3.11/bin/python3.11; do
  if command -v "$candidate" >/dev/null 2>&1 && \
    "$candidate" -c 'import sys; raise SystemExit(not ((3, 11) <= sys.version_info[:2] <= (3, 13)))' 2>/dev/null; then
    exec "$candidate" deployment/bootstrap.py "$@"
  fi
done
printf '%s\n' '未找到 Python 3.11–3.13。请先安装 Python 3.13，再重新运行。' \
  'macOS: https://www.python.org/downloads/macos/' \
  'Linux/WSL: install python3 and python3-venv using your distribution package manager.'
exit 1

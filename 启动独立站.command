#!/bin/zsh
set -e
cd -- "${0:A:h}"
if [[ ! -x .venv/bin/python ]]; then
  printf "%s\n" "请先按照 deployment/README.md 创建 Python 环境并安装依赖。"
  exit 1
fi
exec .venv/bin/python deployment/manage.py install

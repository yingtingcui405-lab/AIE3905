#!/bin/bash
# Finder entry point. Downloaded scripts may require one-time approval in macOS.
cd -- "$(dirname -- "$0")" || exit 1
bash ./启动独立站.sh "$@"
result=$?
if [ "$result" -ne 0 ]; then
  printf '\n启动未完成。请阅读上方原因及 deployment/README.md。按回车关闭。\n'
  read -r _
fi
exit "$result"

#!/bin/bash
cd -- "$(dirname -- "$0")" || exit 1
bash ./启动独立站.sh --pim "$@"
result=$?
if [ "$result" -ne 0 ]; then
  printf '\n媒体后台尚未启动，请阅读上方原因。按回车关闭。\n'
  read -r _
fi
exit "$result"

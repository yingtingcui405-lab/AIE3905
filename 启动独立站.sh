#!/bin/bash
set -eu
cd -- "$(dirname -- "$0")"
exec bash deployment/start.sh "$@"

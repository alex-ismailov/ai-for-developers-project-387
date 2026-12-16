#!/bin/bash
set -euo pipefail

cd /app/apps/api
.venv/bin/fastapi run --host 127.0.0.1 --port 8000 &
api_pid=$!

ready=0
for _ in $(seq 1 20); do
  if .venv/bin/python -c 'import urllib.request; urllib.request.urlopen("http://127.0.0.1:8000/health", timeout=1)'; then
    ready=1
    break
  fi
  sleep 0.5
done
test "$ready" = 1

cd /app/apps/web
./node_modules/.bin/next start --hostname 0.0.0.0 --port "${PORT:-3000}" &
web_pid=$!

trap 'kill $api_pid $web_pid' TERM INT
wait -n "$api_pid" "$web_pid"
kill "$api_pid" "$web_pid" 2>/dev/null || true
wait

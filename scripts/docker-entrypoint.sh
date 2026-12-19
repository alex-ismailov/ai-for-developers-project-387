#!/bin/bash
set -euo pipefail

export HOSTNAME=0.0.0.0
export PORT="${PORT:-3000}"
export NODE_ENV=production
export NEXT_TELEMETRY_DISABLED=1
export PYTHONUNBUFFERED=1
export PYTHONDONTWRITEBYTECODE=1
export API_BASE_URL="${API_BASE_URL:-http://127.0.0.1:8000}"
export HOME=/home/app
export PATH="/opt/python/3.15.2/bin:/opt/node/24.22.3/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export XDG_CACHE_HOME="${XDG_CACHE_HOME:-$HOME/.cache}"

readonly API_DIR=/app/apps/api
readonly WEB_DIR=/app/apps/web
readonly API_HOST=127.0.0.1
readonly API_PORT=8000

api_pid=""
web_pid=""
exit_code=0

cleanup_children() {
  local pid waited
  for pid in "$api_pid" "$web_pid"; do
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid" 2>/dev/null || true
    fi
  done
  for pid in "$api_pid" "$web_pid"; do
    [ -n "$pid" ] || continue
    waited=0
    while kill -0 "$pid" 2>/dev/null && [ "$waited" -lt 50 ]; do
      sleep 0.1
      waited=$((waited + 1))
    done
    if kill -0 "$pid" 2>/dev/null; then
      kill -KILL "$pid" 2>/dev/null || true
    fi
    wait "$pid" 2>/dev/null || true
  done
  api_pid=""
  web_pid=""
}

fail() {
  local code="$1"
  shift
  printf 'docker-entrypoint: %s\n' "$*" >&2
  if [ "$code" -eq 0 ]; then
    code=1
  fi
  exit_code="$code"
  cleanup_children
  exit "$code"
}

# shellcheck disable=SC2329 # invoked by the EXIT trap
cleanup_on_exit() {
  local status=$?
  trap - EXIT TERM INT
  if [ "$exit_code" -eq 0 ] && [ "$status" -ne 0 ]; then
    exit_code="$status"
  fi
  cleanup_children
  exit "$exit_code"
}

# shellcheck disable=SC2329 # invoked by the TERM trap
on_term() {
  exit_code=143
  exit 143
}

# shellcheck disable=SC2329 # invoked by the INT trap
on_int() {
  exit_code=130
  exit 130
}

start_api() {
  (cd "$API_DIR" && exec .venv/bin/uvicorn app.main:app --host "$API_HOST" --port "$API_PORT") &
  api_pid=$!
}

start_web() {
  (cd "$WEB_DIR" && exec node "$WEB_DIR/server.js") &
  web_pid=$!
}

wait_for_api() {
  local ready=0
  local status
  local attempt=0
  while [ "$attempt" -lt 60 ]; do
    attempt=$((attempt + 1))
    if ! kill -0 "$api_pid" 2>/dev/null; then
      status=0
      wait "$api_pid" 2>/dev/null || status=$?
      if [ "$status" -eq 0 ]; then
        status=1
      fi
      fail "$status" "API process exited before becoming ready"
    fi
    if (cd "$API_DIR" && .venv/bin/python -c 'import urllib.request; urllib.request.urlopen("http://127.0.0.1:8000/health", timeout=1)' >/dev/null 2>&1); then
      ready=1
      break
    fi
    sleep 0.5
  done
  if [ "$ready" -ne 1 ]; then
    if ! kill -0 "$api_pid" 2>/dev/null; then
      status=0
      wait "$api_pid" 2>/dev/null || status=$?
      if [ "$status" -eq 0 ]; then
        status=1
      fi
      fail "$status" "API process exited before becoming ready"
    fi
    fail 1 "API did not become ready at http://${API_HOST}:${API_PORT}/health"
  fi
}

start_api
wait_for_api
start_web

# Both child PIDs are recorded above before traps are installed.
trap cleanup_on_exit EXIT
trap on_term TERM
trap on_int INT

status=0
wait -n "$api_pid" "$web_pid" || status=$?
if [ "$status" -eq 0 ]; then
  printf 'docker-entrypoint: API or web process exited unexpectedly\n' >&2
  status=1
fi
exit_code="$status"
cleanup_children
exit "$exit_code"

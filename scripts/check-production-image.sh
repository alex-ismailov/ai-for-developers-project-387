#!/usr/bin/env bash
# Check the built production image against the production-image contract (#40/#42).
#
# Usage: scripts/check-production-image.sh [IMAGE]
#   IMAGE defaults to $IMAGE or calendar-production:check.
#
# Self-contained host requirements: bash/coreutils, docker, curl, jq.
# Host-side build invariants run first (without Docker), then one static
# container check, then one smoke check using the default entrypoint and user.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
image="${1:-${IMAGE:-calendar-production:check}}"

violations=()

add_violation() {
  violations+=("$1")
}

trim() {
  local value="$1"
  value="${value#"${value%%[![:space:]]*}"}"
  value="${value%"${value##*[![:space:]]}"}"
  printf '%s' "$value"
}

report_static_violations() {
  local violation
  printf 'Production image static build invariants failed (%d violation(s)):\n' "${#violations[@]}" >&2
  for violation in "${violations[@]}"; do
    printf '  - %s\n' "$violation" >&2
  done
}

dockerfile_instructions() {
  awk '
    { sub(/\r$/, "") }
    /^[[:space:]]*#/ { next }
    /^[[:space:]]*$/ { next }
    {
      line = $0
      if (line ~ /\\[[:space:]]*$/) {
        sub(/\\[[:space:]]*$/, " ", line)
        buffer = buffer line
        next
      }
      buffer = buffer line
      print buffer
      buffer = ""
    }
    END {
      if (buffer != "") print buffer
    }
  ' "$1"
}

check_dockerfile() {
  local dockerfile="$repo_root/Dockerfile"
  if [ ! -f "$dockerfile" ]; then
    add_violation "Dockerfile is missing"
    return
  fi

  local instruction trimmed keyword image_ref src
  local idx src_count i
  local -a tokens
  while IFS= read -r instruction; do
    trimmed="$(trim "$instruction")"
    [ -n "$trimmed" ] || continue
    read -r -a tokens <<< "$trimmed"
    keyword="${tokens[0]^^}"

    if [ "$keyword" = "COPY" ]; then
      idx=1
      while [ "$idx" -lt "${#tokens[@]}" ] && [[ "${tokens[$idx]}" == --* ]]; do
        idx=$((idx + 1))
      done
      if [ "$idx" -ge "${#tokens[@]}" ]; then
        continue
      fi
      # The final COPY argument is the destination; all preceding ones are sources.
      src_count=$((${#tokens[@]} - idx - 1))
      i=$idx
      while [ "$i" -lt $((idx + src_count)) ]; do
        src="${tokens[$i]}"
        src="${src#[}"
        src="${src%]}"
        src="${src%,}"
        src="${src#\"}"
        src="${src%\"}"
        if [ "$src" = "." ] || [ "$src" = "./" ]; then
          add_violation "Dockerfile copies the whole build context (COPY . ...): $trimmed"
          break
        fi
        i=$((i + 1))
      done
    elif [ "$keyword" = "FROM" ]; then
      idx=1
      while [ "$idx" -lt "${#tokens[@]}" ] && [[ "${tokens[$idx]}" == --* ]]; do
        idx=$((idx + 1))
      done
      image_ref="${tokens[$idx]:-}"
      if [[ ! "$image_ref" =~ @sha256:[0-9a-f]{64}$ ]]; then
        add_violation "Dockerfile FROM is not pinned by sha256 digest: $trimmed"
      fi
    elif [ "$keyword" = "HEALTHCHECK" ]; then
      add_violation "Dockerfile must not define HEALTHCHECK: $trimmed"
    fi
  done < <(dockerfile_instructions "$dockerfile")
}

# Matches a .dockerignore rule against a context-relative path. It intentionally
# supports the literal, "/*", "*" / "**" and trailing "/**" forms needed for the
# allowlist checks below.
dockerignore_matches() {
  local pattern="$1"
  local path="$2"

  pattern="${pattern#./}"
  pattern="${pattern#/}"
  while [[ "$pattern" == */ ]]; do
    pattern="${pattern%/}"
  done
  [ -n "$pattern" ] || return 1

  if [ "$pattern" = "*" ] || [ "$pattern" = "**" ]; then
    return 0
  fi

  if [[ "$pattern" == *"/**" ]]; then
    local prefix="${pattern%/**}"
    prefix="${prefix%/}"
    if [ "$path" = "$prefix" ] || [[ "$path" == "$prefix/"* ]]; then
      return 0
    fi
  fi

  if [[ "$pattern" != *[\*\?\[]* ]]; then
    if [ "$path" = "$pattern" ] || [[ "$path" == "$pattern/"* ]]; then
      return 0
    fi
    return 1
  fi

  # shellcheck disable=SC2053 # .dockerignore patterns intentionally use globs.
  if [[ "$path" == $pattern ]]; then
    return 0
  fi

  local current="$path"
  while [[ "$current" == */* ]]; do
    current="${current%/*}"
    # shellcheck disable=SC2053 # .dockerignore patterns intentionally use globs.
    if [[ "$current" == $pattern ]]; then
      return 0
    fi
  done
  return 1
}

# Evaluates ordered .dockerignore rules against a context-relative path.
dockerignore_includes() {
  local path="$1"
  shift
  local included=0 rule pattern
  for rule in "$@"; do
    if [[ "$rule" == !* ]]; then
      pattern="${rule#!}"
      if dockerignore_matches "$pattern" "$path"; then
        included=1
      fi
    elif dockerignore_matches "$rule" "$path"; then
      included=0
    fi
  done
  [ "$included" -eq 1 ]
}

check_dockerignore() {
  local dockerignore="$repo_root/.dockerignore"
  if [ ! -f "$dockerignore" ]; then
    add_violation ".dockerignore is missing"
    return
  fi

  local -a rules=()
  local raw line
  while IFS= read -r raw || [ -n "$raw" ]; do
    raw="${raw%$'\r'}"
    line="$(trim "$raw")"
    [ -n "$line" ] || continue
    if [[ "$line" == \#* ]]; then
      continue
    fi
    rules+=("$line")
  done < "$dockerignore"

  if [ "${#rules[@]}" -eq 0 ]; then
    add_violation ".dockerignore is empty; expected allowlist mode with '*' and '!' re-includes"
    return
  fi

  local first="${rules[0]}"
  case "$first" in
    '*'|'**'|'/*') ;;
    *)
      add_violation ".dockerignore is not in allowlist mode: first rule must ignore everything with '*' (found '$first')"
      ;;
  esac

  local -a required_inputs=(
    "mise.toml"
    "mise.lock"
    "apps/api/pyproject.toml"
    "apps/api/uv.lock"
    "apps/api/alembic.ini"
    "apps/api/app"
    "apps/api/migrations"
    "apps/web/package.json"
    "apps/web/pnpm-lock.yaml"
    "apps/web/pnpm-workspace.yaml"
    "apps/web/patches"
    "apps/web/next.config.ts"
    "apps/web/next-env.d.ts"
    "apps/web/postcss.config.mjs"
    "apps/web/proxy.ts"
    "apps/web/tsconfig.json"
    "apps/web/app"
    "apps/web/src"
    "apps/web/scripts/prepare-standalone.mjs"
    "scripts/docker-entrypoint.sh"
  )
  if [ -d "$repo_root/apps/web/public" ]; then
    required_inputs+=("apps/web/public")
  fi

  local -a must_ignore=(
    ".env"
    ".env.local"
    ".git"
    ".github"
    ".devcontainer"
    ".agents"
    ".cursor"
    ".opencode"
    "docs"
    "EXAMPLES"
    "contract"
    "Dockerfile.dev"
    "docker-compose-dev.yaml"
    "apps/api/tests"
    "apps/api/.venv"
    "apps/api/.pytest_cache"
    "apps/web/node_modules"
    "apps/web/.next"
    "apps/web/e2e"
    "apps/web/playwright.config.ts"
    "apps/web/vitest.config.ts"
    "apps/web/tsconfig.tsbuildinfo"
  )

  local -a missing_required=()
  local -a included_forbidden=()
  local path
  for path in "${required_inputs[@]}"; do
    if ! dockerignore_includes "$path" "${rules[@]}"; then
      missing_required+=("$path")
    fi
  done

  for path in "${must_ignore[@]}"; do
    if dockerignore_includes "$path" "${rules[@]}"; then
      included_forbidden+=("$path")
    fi
  done

  local joined
  if [ "${#missing_required[@]}" -gt 0 ]; then
    joined="$(printf '%s, ' "${missing_required[@]}")"
    joined="${joined%, }"
    add_violation ".dockerignore does not re-include required build inputs: $joined"
  fi
  if [ "${#included_forbidden[@]}" -gt 0 ]; then
    joined="$(printf '%s, ' "${included_forbidden[@]}")"
    joined="${joined%, }"
    add_violation ".dockerignore re-includes forbidden dev paths: $joined"
  fi
}

check_dockerfile
check_dockerignore

if [ "${#violations[@]}" -gt 0 ]; then
  report_static_violations
  exit 1
fi
printf 'Static build invariants OK\n'

missing_tools=()
for tool in docker jq curl; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    missing_tools+=("$tool")
  fi
done
if [ "${#missing_tools[@]}" -gt 0 ]; then
  printf 'Missing required host tools: %s\n' "${missing_tools[*]}" >&2
  exit 1
fi

web_package_json="$repo_root/apps/web/package.json"
if [ ! -f "$web_package_json" ]; then
  printf 'Missing web package manifest: %s\n' "$web_package_json" >&2
  exit 1
fi
if ! jq -e '.devDependencies | type == "object"' "$web_package_json" >/dev/null; then
  printf 'Cannot derive devDependencies from %s\n' "$web_package_json" >&2
  exit 1
fi
node_dev_deps="$(jq -r '.devDependencies | keys[]' "$web_package_json")"
if [ -z "$node_dev_deps" ]; then
  printf 'Cannot derive a non-empty devDependencies list from %s\n' "$web_package_json" >&2
  exit 1
fi

container_static_script="$(cat <<'CONTAINER_SCRIPT'
set -u

fail_count=0
fail() {
  printf '  - %s\n' "$*" >&2
  fail_count=$((fail_count + 1))
}

check_absent_path() {
  local path="$1"
  if [ -e "$path" ] || [ -L "$path" ]; then
    fail "forbidden path present: $path"
  fi
}

forbidden_paths=(
  /app/.git
  /app/.github
  /app/.agents
  /app/.cursor
  /app/.opencode
  /app/.devcontainer
  /app/.mise
  /app/.venv
  /app/contract
  /app/docs
  /app/EXAMPLES
  /app/examples
  /app/tests
  /app/e2e
  /app/Dockerfile
  /app/.dockerignore
  /app/Dockerfile.dev
  /app/docker-compose.yaml
  /app/docker-compose.yml
  /app/docker-compose-dev.yaml
  /app/.env.example
  /app/AGENTS.md
  /app/README.md
  /app/REVIEW.md
  /app/GLOSSARY.md
  /app/mise.toml
  /app/mise.lock
  /app/hk.pkl
  /app/pyrightconfig.json
  /app/skills-lock.json
  /app/release-please-config.json
  /app/.release-please-manifest.json
  /app/apps/api/tests
  /app/apps/api/e2e
  /app/apps/api/docs
  /app/apps/api/examples
  /app/apps/api/scripts
  /app/apps/api/pyproject.toml
  /app/apps/api/uv.lock
  /app/apps/api/README.md
  /app/apps/api/CHANGELOG.md
  /app/apps/api/.gitkeep
  /app/apps/api/.pytest_cache
  /app/apps/api/.ruff_cache
  /app/apps/web/e2e
  /app/apps/web/tests
  /app/apps/web/__tests__
  /app/apps/web/src
  /app/apps/web/app
  /app/apps/web/scripts
  /app/apps/web/patches
  /app/apps/web/playwright.config.ts
  /app/apps/web/vitest.config.ts
  /app/apps/web/steiger.config.mjs
  /app/apps/web/openapi-ts.config.ts
  /app/apps/web/next.config.ts
  /app/apps/web/tsconfig.json
  /app/apps/web/tsconfig.tsbuildinfo
  /app/apps/web/postcss.config.mjs
  /app/apps/web/proxy.ts
  /app/apps/web/next-env.d.ts
  /app/apps/web/.oxlintrc.json
  /app/apps/web/.oxfmtrc.json
  /app/apps/web/AGENTS.md
  /app/apps/web/README.md
  /app/apps/web/CHANGELOG.md
  /app/apps/web/pnpm-lock.yaml
  /app/apps/web/pnpm-workspace.yaml
  /app/apps/web/.pnpm-store
  /app/scripts/tests
  /app/scripts/workflows
)
for path in "${forbidden_paths[@]}"; do
  check_absent_path "$path"
done

uid="$(id -u 2>/dev/null || true)"
gid="$(id -g 2>/dev/null || true)"
username="$(id -un 2>/dev/null || true)"
if [ "$uid" != "1000" ]; then
  fail "container runs as UID ${uid:-unknown}, expected 1000"
fi
if [ "$gid" != "1000" ]; then
  fail "container runs as GID ${gid:-unknown}, expected 1000"
fi
if [ "$username" != "app" ]; then
  fail "container user is ${username:-unknown}, expected app"
fi

for tool in mise uv pnpm; do
  if tool_path="$(command -v "$tool" 2>/dev/null)"; then
    fail "forbidden command on PATH: $tool ($tool_path)"
  fi
done

for search_root in /usr/local /usr/bin /bin /sbin /opt /home/app /root/.local /app/scripts /app/apps/api/.venv/bin; do
  if [ -d "$search_root" ] && [ -r "$search_root" ]; then
    while IFS= read -r found_tool; do
      [ -n "$found_tool" ] || continue
      fail "forbidden tool binary present: $found_tool"
    done < <(find "$search_root" -maxdepth 6 \( -type f -o -type l \) \( -name mise -o -name uv -o -name pnpm \) 2>/dev/null || true)
  fi
done

for compiler in gcc g++ cc c++ clang clang++ make cmake; do
  if compiler_path="$(command -v "$compiler" 2>/dev/null)"; then
    fail "compiler/build tool present on PATH: $compiler ($compiler_path)"
  fi
done

entrypoint=/app/scripts/docker-entrypoint.sh
if [ ! -f "$entrypoint" ]; then
  fail "entrypoint missing: $entrypoint"
elif [ ! -x "$entrypoint" ]; then
  fail "entrypoint is not executable: $entrypoint"
fi

web_dir=/app/apps/web
if [ ! -f "$web_dir/server.js" ]; then
  fail "standalone web server missing: $web_dir/server.js"
fi
if [ ! -d "$web_dir/.next/static" ]; then
  fail "standalone web static directory missing: $web_dir/.next/static"
fi

api_dir=/app/apps/api
venv_python="$api_dir/.venv/bin/python"
if [ ! -x "$venv_python" ]; then
  fail "API production virtualenv python missing or not executable: $venv_python"
fi
if [ ! -x "$api_dir/.venv/bin/alembic" ]; then
  fail "alembic executable missing or not executable: $api_dir/.venv/bin/alembic"
fi

if [ -x "$venv_python" ]; then
  for package in ruff ty pytest httpx deptry; do
    if "$venv_python" -c 'import importlib.metadata as metadata, sys; metadata.distribution(sys.argv[1])' "$package" >/dev/null 2>&1; then
      fail "Python dev dependency installed in API virtualenv: $package"
    fi
  done
fi

dummy_database_url='postgresql+psycopg://invalid:invalid@127.0.0.1:1/invalid'
if [ -x "$api_dir/.venv/bin/alembic" ]; then
  for subcommand in heads history; do
    alembic_output="$(cd "$api_dir" && DATABASE_URL="$dummy_database_url" PGCONNECT_TIMEOUT=1 ./.venv/bin/alembic "$subcommand" 2>&1)" && alembic_status=0 || alembic_status=$?
    if [ "$alembic_status" -ne 0 ]; then
      fail "alembic $subcommand failed offline without a database: $alembic_output"
    fi
  done
fi

if [ -x "$venv_python" ]; then
  for module in app.main alembic psycopg ssl; do
    import_output="$(cd "$api_dir" && DATABASE_URL="$dummy_database_url" ./.venv/bin/python -c 'import importlib, sys; importlib.import_module(sys.argv[1])' "$module" 2>&1)" && import_status=0 || import_status=$?
    if [ "$import_status" -ne 0 ]; then
      fail "Python import failed for $module from $api_dir: $import_output"
    fi
  done
fi

web_node_modules="$web_dir/node_modules"
if [ ! -d "$web_node_modules" ]; then
  fail "web node_modules missing in runtime: $web_node_modules"
fi
if [ -z "${NODE_DEV_DEPS:-}" ]; then
  fail "NODE_DEV_DEPS is empty; cannot verify absence of Node dev dependencies"
fi
if [ -d "$web_node_modules" ] && [ -n "${NODE_DEV_DEPS:-}" ]; then
  bin_dirs=()
  while IFS= read -r bin_dir; do
    if [ -n "$bin_dir" ]; then
      bin_dirs+=("$bin_dir")
    fi
  done < <(find "$web_node_modules" -type d -name .bin -print 2>/dev/null || true)

  while IFS= read -r dependency; do
    [ -n "$dependency" ] || continue
    installed_path="$(find "$web_node_modules" -path "*/node_modules/$dependency" -print -quit 2>/dev/null || true)"
    if [ -n "$installed_path" ]; then
      fail "Node dev dependency installed in web node_modules: $dependency ($installed_path)"
    fi
    for bin_dir in "${bin_dirs[@]}"; do
      for entry in "$bin_dir"/*; do
        [ -e "$entry" ] || [ -L "$entry" ] || continue
        target="$(readlink -f "$entry" 2>/dev/null || true)"
        if [ -z "$target" ]; then
          target="$entry"
        fi
        case "$target" in
          *"/node_modules/$dependency/"*)
            fail "Node dev dependency binary installed: ${entry##*/} -> $target"
            ;;
        esac
      done
    done
  done <<< "$NODE_DEV_DEPS"
fi

if [ "$fail_count" -gt 0 ]; then
  printf 'Container content check failed with %d violation(s).\n' "$fail_count" >&2
  exit 1
fi
printf 'Container content checks OK\n'
CONTAINER_SCRIPT
)"

printf '== Container content checks: %s ==\n' "$image"
if ! docker run --rm --entrypoint bash --env "NODE_DEV_DEPS=$node_dev_deps" "$image" -c "$container_static_script"; then
  printf 'Production image container content check failed.\n' >&2
  exit 1
fi

printf '== Smoke check: default entrypoint and user, /health via Next.js ==\n'
container_name="calendar-image-check-$$-$RANDOM"
cleanup_smoke() {
  docker stop -t 5 "$container_name" >/dev/null 2>&1 || true
  docker rm -f "$container_name" >/dev/null 2>&1 || true
}
trap cleanup_smoke EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if ! docker run --detach --name "$container_name" --publish 127.0.0.1::3000/tcp "$image" >/dev/null; then
  printf 'Failed to start production container for smoke check.\n' >&2
  exit 1
fi

published_port=""
attempt=0
while [ "$attempt" -lt 10 ] && [ -z "$published_port" ]; do
  published_port="$(docker port "$container_name" 3000/tcp 2>/dev/null | sed -n '1p' || true)"
  if [ -z "$published_port" ]; then
    attempt=$((attempt + 1))
    sleep 0.5
  fi
done
if [ -z "$published_port" ]; then
  printf 'Could not determine published host port for container port 3000.\n' >&2
  docker logs "$container_name" >&2 || true
  exit 1
fi
host_port="${published_port##*:}"
host_port="${host_port%$'\r'}"
health_url="http://127.0.0.1:${host_port}/health"

health_timeout="${IMAGE_CHECK_TIMEOUT:-60}"
case "$health_timeout" in
  ''|*[!0-9]*)
    printf 'IMAGE_CHECK_TIMEOUT must be a positive integer (got %s).\n' "$health_timeout" >&2
    exit 1
    ;;
esac
if [ "$health_timeout" -lt 1 ]; then
  printf 'IMAGE_CHECK_TIMEOUT must be at least 1 second.\n' >&2
  exit 1
fi

smoke_ok=0
last_smoke_error="timed out waiting for $health_url after ${health_timeout}s"
deadline=$((SECONDS + health_timeout))
while [ "$SECONDS" -lt "$deadline" ]; do
  running="$(docker inspect --format '{{.State.Running}}' "$container_name" 2>/dev/null || true)"
  if [ "$running" != "true" ]; then
    last_smoke_error="container exited before $health_url became healthy"
    break
  fi
  if curl --fail --silent --max-time 2 "$health_url" >/dev/null 2>&1; then
    smoke_ok=1
    break
  fi
  last_smoke_error="GET $health_url did not become healthy before the timeout"
  sleep 1
done

if [ "$smoke_ok" -ne 1 ]; then
  printf 'Smoke check failed: %s\n' "$last_smoke_error" >&2
  printf 'Container logs (%s):\n' "$container_name" >&2
  docker logs "$container_name" >&2 || true
  exit 1
fi

printf 'Production image check passed: %s\n' "$image"

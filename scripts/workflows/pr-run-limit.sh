#!/usr/bin/env bash
# Calculate the OpenCode attempt budget for a pull request from paginated
# GitHub Actions workflow-runs JSON. Called by opencode.yml and the offline
# fixture tests in scripts/tests/test-workflow-logic.sh.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: pr-run-limit.sh --is-pr true|false --number N --run-id ID \
         --run-attempt A --max-requests M [--runs-file PATH]

Reads paginated workflow-runs JSON from --runs-file (or stdin when --is-pr is
true). For pull requests, sums run_attempt of completed, non-skipped runs for
the same PR display title, excluding the current run, and adds the current
run attempt. For regular issues the limit does not apply.

Writes attempts and exhausted to stdout, and to $GITHUB_OUTPUT when set.
EOF
}

is_pr=""
number=""
run_id=""
run_attempt=""
max_requests=""
runs_file=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    --is-pr)
      is_pr="${2:-}"
      shift 2
      ;;
    --number)
      number="${2:-}"
      shift 2
      ;;
    --run-id)
      run_id="${2:-}"
      shift 2
      ;;
    --run-attempt)
      run_attempt="${2:-}"
      shift 2
      ;;
    --max-requests)
      max_requests="${2:-}"
      shift 2
      ;;
    --runs-file)
      runs_file="${2:-}"
      shift 2
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

case "$is_pr" in
  true | false) ;;
  *)
    echo "--is-pr must be true or false" >&2
    exit 2
    ;;
esac

for required in number run_id run_attempt max_requests; do
  if [ -z "${!required}" ]; then
    echo "Missing --${required//_/-}" >&2
    usage >&2
    exit 2
  fi
done

write_output() {
  local attempts="$1" exhausted="$2"
  if [ -n "${GITHUB_OUTPUT:-}" ]; then
    printf 'attempts=%s\nexhausted=%s\n' "$attempts" "$exhausted" >> "$GITHUB_OUTPUT"
  else
    printf 'attempts=%s\nexhausted=%s\n' "$attempts" "$exhausted"
  fi
}

if [ "$is_pr" != "true" ]; then
  echo "OpenCode run limit does not apply to issue #$number"
  write_output 0 false
  exit 0
fi

jq_args=(
  -s -r
  --arg "title" "opencode #$number"
  --argjson "run_id" "$run_id"
  --argjson "current_attempt" "$run_attempt"
)

# shellcheck disable=SC2016 # jq variables ($run_id, $title, ...) are not shell expansions.
filter='
  ([.[]
    | .workflow_runs[]?
    | select(.id != $run_id)
    | select(.display_title == $title)
    | select(.status == "completed")
    | select(.conclusion != null and .conclusion != "skipped")
    | .run_attempt
   ] | add // 0) + $current_attempt
'

if [ -n "$runs_file" ]; then
  attempts="$(jq "${jq_args[@]}" "$filter" "$runs_file")"
else
  attempts="$(jq "${jq_args[@]}" "$filter")"
fi

echo "OpenCode attempts for PR #$number (including current attempt): $attempts"
if [ "$attempts" -gt "$max_requests" ]; then
  write_output "$attempts" true
else
  write_output "$attempts" false
fi

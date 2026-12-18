#!/usr/bin/env bash
# Offline fixture tests for the workflow scripts used by opencode.yml and
# opencode-review.yml. No network, GitHub API, or secrets are needed.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
fixtures="$repo_root/scripts/tests/fixtures"
run_limit_script="$repo_root/scripts/workflows/pr-run-limit.sh"
review_context_script="$repo_root/scripts/workflows/review-context.sh"
fake_bin="$repo_root/scripts/tests/fake-bin"

fail() {
  echo "ASSERTION FAILED: $*" >&2
  exit 1
}

assert_eq() {
  local label="$1" actual="$2" expected="$3"
  if [ "$actual" != "$expected" ]; then
    fail "$label: expected '$expected', got '$actual'"
  fi
}

assert_contains() {
  local label="$1" haystack="$2" needle="$3"
  case "$haystack" in
    *"$needle"*) ;;
    *) fail "$label: expected output to contain '$needle', got: $haystack" ;;
  esac
}

assert_file_contains() {
  local label="$1" file="$2" needle="$3"
  [ -f "$file" ] || fail "$label: missing file $file"
  if ! grep -Fq -- "$needle" "$file"; then
    fail "$label: $file does not contain '$needle'"
  fi
}

assert_file_not_contains() {
  local label="$1" file="$2" needle="$3"
  [ -f "$file" ] || fail "$label: missing file $file"
  if grep -Fq -- "$needle" "$file"; then
    fail "$label: $file unexpectedly contains '$needle'"
  fi
}

assert_file_not_exists() {
  local label="$1" file="$2"
  if [ -e "$file" ]; then
    fail "$label: unexpected file $file"
  fi
}

output_field() {
  local output="$1" key="$2"
  printf '%s\n' "$output" | sed -n "s/^${key}=//p" | tail -n 1
}

count_call() {
  local log="$1" pattern="$2"
  grep -Fc -- "$pattern" "$log" || true
}

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "# PR run limit"
[ -x "$run_limit_script" ] || fail "missing executable $run_limit_script"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr true --number 29 --run-id 1000 --run-attempt 1 --max-requests 3 \
    --runs-file "$fixtures/run-limit/pr-29-mixed.json"
)"
assert_eq "mixed fixture: completed non-skipped same-PR/title attempts plus current attempt" "$(output_field "$out" attempts)" "5"
assert_eq "mixed fixture: budget exhausted above max" "$(output_field "$out" exhausted)" "true"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr true --number 29 --run-id 4000 --run-attempt 1 --max-requests 3 \
    --runs-file "$fixtures/run-limit/pr-29-allowed.json"
)"
assert_eq "completed run_attempt sum plus current attempt equals 3" "$(output_field "$out" attempts)" "3"
assert_eq "skipped run does not exhaust budget at 3" "$(output_field "$out" exhausted)" "false"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr true --number 29 --run-id 4000 --run-attempt 1 --max-requests 3 \
    --runs-file "$fixtures/run-limit/pr-29-exhausted.json"
)"
assert_eq "completed run_attempt sum plus current attempt equals 4" "$(output_field "$out" attempts)" "4"
assert_eq "4 attempts exhaust budget" "$(output_field "$out" exhausted)" "true"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr true --number 29 --run-id 6000 --run-attempt 1 --max-requests 3 \
    --runs-file "$fixtures/run-limit/pr-29-queued-in-progress.json"
)"
assert_eq "queued/in-progress conclusion:null runs are ignored" "$(output_field "$out" attempts)" "2"
assert_eq "queued/in-progress runs do not exhaust budget" "$(output_field "$out" exhausted)" "false"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr true --number 29 --run-id 7000 --run-attempt 1 --max-requests 3 \
    --runs-file "$fixtures/run-limit/pr-29-cancelled.json"
)"
assert_eq "cancelled run consumes budget" "$(output_field "$out" attempts)" "2"
assert_eq "cancelled run below max is not exhausted" "$(output_field "$out" exhausted)" "false"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr true --number 29 --run-id 5000 --run-attempt 1 --max-requests 3 \
    --runs-file "$fixtures/run-limit/pr-29-paginated.json"
)"
assert_eq "paginated concatenated JSON pages are all counted" "$(output_field "$out" attempts)" "4"
assert_eq "paginated pages exceed max" "$(output_field "$out" exhausted)" "true"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr true --number 29 --run-id 4000 --run-attempt 1 --max-requests 3 \
    --runs-file "$fixtures/run-limit/empty.json"
)"
assert_eq "empty history still counts current attempt" "$(output_field "$out" attempts)" "1"
assert_eq "empty history is not exhausted" "$(output_field "$out" exhausted)" "false"

github_output="$tmp/github-output"
: > "$github_output"
GITHUB_OUTPUT="$github_output" "$run_limit_script" \
  --is-pr true --number 29 --run-id 1000 --run-attempt 1 --max-requests 3 \
  --runs-file "$fixtures/run-limit/pr-29-mixed.json" > /dev/null
assert_file_contains "GitHub output attempts" "$github_output" "attempts=5"
assert_file_contains "GitHub output exhausted" "$github_output" "exhausted=true"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr false --number 29 --run-id 1000 --run-attempt 1 --max-requests 3 < /dev/null
)"
assert_eq "issue does not consume budget" "$(output_field "$out" attempts)" "0"
assert_eq "issue is never exhausted" "$(output_field "$out" exhausted)" "false"

out="$(
  env -u GITHUB_OUTPUT "$run_limit_script" \
    --is-pr false --number 29 --run-id 1000 --run-attempt 1 --max-requests 3 \
    --runs-file "$fixtures/run-limit/pr-29-exhausted.json"
)"
assert_eq "issue ignores exhausted PR fixture" "$(output_field "$out" exhausted)" "false"

echo "# Review context"
[ -x "$review_context_script" ] || fail "missing executable $review_context_script"

run_review_context() {
  local fixture_dir="$1" pr_number="$2" workspace="$3" runner_temp="$4" log="$5"
  mkdir -p "$workspace" "$runner_temp"
  : > "$log"
  PATH="$fake_bin:$PATH" \
  GH_FIXTURE_DIR="$fixture_dir" \
  GH_MAIN_PR="$pr_number" \
  GH_CALL_LOG="$log" \
  GH_CHECKS_EXIT=1 \
  GITHUB_REPOSITORY="owner/repo" \
  GITHUB_WORKSPACE="$workspace" \
  RUNNER_TEMP="$runner_temp" \
  PR_NUMBER="$pr_number" \
    "$review_context_script"
}

full_workspace="$tmp/full-workspace"
full_runner="$tmp/full-runner"
full_log="$tmp/full-calls.log"
run_review_context \
  "$fixtures/review-context/full" 29 "$full_workspace" "$full_runner" "$full_log"
full_context="$full_workspace/.opencode-review-context"
full_view="$full_context/pr-view.md"

assert_file_contains "PR title retained" "$full_view" "# Pull request #29: Add workflow fixture tests #29"
assert_file_contains "PR author retained" "$full_view" "Author: alice"
assert_file_contains "PR state retained" "$full_view" "State: OPEN"
assert_file_contains "PR reviewDecision rendered" "$full_view" "Review decision: APPROVED"
assert_file_contains "PR body retained" "$full_view" "Implements spec #12, follows up #12 and #13."
assert_file_contains "conversation comment author" "$full_view" "### bob (2026-12-18T10:00:00Z)"
assert_file_contains "conversation comment body" "$full_view" "Please recheck #12 and #999."
assert_file_contains "first review" "$full_view" "### carol — CHANGES_REQUESTED (2026-12-18T11:00:00Z)"
assert_file_contains "first review body" "$full_view" "Needs changes referencing #13."
assert_file_contains "second page review" "$full_view" "### oscar — APPROVED (2026-12-18T11:45:00Z)"
assert_file_contains "empty review body" "$full_view" "_No comment._"
assert_file_contains "inline line" "$full_view" "### dave — scripts/foo.sh:42 (2026-12-18T12:00:00Z)"
assert_file_contains "inline line body" "$full_view" "Inline comment with line."
assert_file_contains "inline original_line fallback" "$full_view" "### erin — README.md:15 (2026-12-18T12:05:00Z)"
assert_file_contains "inline position fallback" "$full_view" "### frank — mise.toml:9 (2026-12-18T12:10:00Z)"
assert_file_contains "inline missing location fallback" "$full_view" "### grace — AGENTS.md:? (2026-12-18T12:15:00Z)"
assert_file_contains "diff saved" "$full_context/pr-diff.patch" "+new"
assert_file_contains "checks saved despite non-zero exit" "$full_context/pr-checks.txt" "All checks have passed"

issue_12="$full_context/issue-12.md"
assert_file_contains "issue title" "$issue_12" "# Issue #12: Original specification"
assert_file_contains "issue author" "$issue_12" "Author: alice"
assert_file_contains "issue state" "$issue_12" "State: OPEN"
assert_file_contains "issue body" "$issue_12" "Issue body text."
assert_file_contains "issue comment" "$issue_12" "### bob (2026-12-17T09:00:00Z)"
assert_file_contains "issue comment body" "$issue_12" "Issue comment."

fallback_pr="$full_context/issue-13.md"
assert_file_contains "fallback PR title" "$fallback_pr" "# Pull request #13: Related pull request"
assert_file_contains "fallback PR author" "$fallback_pr" "Author: carol"
assert_file_contains "fallback PR state" "$fallback_pr" "State: MERGED"
assert_file_contains "fallback PR body" "$fallback_pr" "PR body text."
assert_file_contains "fallback PR empty comments" "$fallback_pr" "_No comments._"

assert_file_not_exists "current PR reference skipped" "$full_context/issue-29.md"
assert_file_not_exists "unresolvable reference removed" "$full_context/issue-999.md"

assert_eq "duplicate #12 extracted once" "$(count_call "$full_log" "issue view 12 ")" "1"
assert_eq "duplicate #12 does not fall back to PR" "$(count_call "$full_log" "pr view 12 ")" "0"
assert_eq "PR #13 tried as issue once" "$(count_call "$full_log" "issue view 13 ")" "1"
assert_eq "PR #13 falls back to PR once" "$(count_call "$full_log" "pr view 13 ")" "1"
assert_eq "missing #999 issue lookup once" "$(count_call "$full_log" "issue view 999 ")" "1"
assert_eq "missing #999 PR lookup once" "$(count_call "$full_log" "pr view 999 ")" "1"
assert_eq "current PR not looked up as issue" "$(count_call "$full_log" "issue view 29 ")" "0"
assert_eq "current PR only viewed as main PR" "$(count_call "$full_log" "pr view 29 ")" "1"

empty_workspace="$tmp/empty-workspace"
empty_runner="$tmp/empty-runner"
empty_log="$tmp/empty-calls.log"
run_review_context \
  "$fixtures/review-context/empty" 30 "$empty_workspace" "$empty_runner" "$empty_log"
empty_context="$empty_workspace/.opencode-review-context"
empty_view="$empty_context/pr-view.md"
assert_file_contains "empty PR title retained" "$empty_view" "# Pull request #30: Empty review context"
assert_file_contains "empty PR author fallback" "$empty_view" "Author: unknown"
assert_file_contains "empty PR reviewDecision fallback" "$empty_view" "Review decision: _None._"
assert_file_contains "empty reviews placeholder" "$empty_view" "_No reviews._"
assert_file_contains "empty review comments placeholder" "$empty_view" "_No review comments._"
assert_file_contains "empty comments placeholder" "$empty_view" "_No comments._"
assert_eq "no reference lookups for empty PR" "$(count_call "$empty_log" "issue view ")" "0"

echo "# Workflow script wiring"
assert_file_contains "opencode.yml invokes shared run-limit script" \
  "$repo_root/.github/workflows/opencode.yml" "scripts/workflows/pr-run-limit.sh"
assert_file_contains "opencode-review.yml invokes shared review-context script" \
  "$repo_root/.github/workflows/opencode-review.yml" "scripts/workflows/review-context.sh"
assert_file_contains "opencode-review.yml applies workflow checklist to scripts/workflows" \
  "$repo_root/.github/workflows/opencode-review.yml" "touches .github/workflows/ or scripts/workflows/"

echo "All workflow logic tests passed."

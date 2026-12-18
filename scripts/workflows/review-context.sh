#!/usr/bin/env bash
# Build the offline-readable review context for opencode-review.yml:
# pr-view.md, pr-diff.patch, pr-checks.txt and issue-*.md for referenced #N.
# Called by opencode-review.yml and the fixture tests in
# scripts/tests/test-workflow-logic.sh.
set -euo pipefail

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"
: "${GITHUB_WORKSPACE:?GITHUB_WORKSPACE is required}"
: "${RUNNER_TEMP:?RUNNER_TEMP is required}"

context_dir="$GITHUB_WORKSPACE/.opencode-review-context"
mkdir -p "$context_dir"

format_context() {
  jq -r --arg kind "$1" '
    "# \($kind) #\(.number): \(.title)\n\n" +
    "Author: \(.author.login // "unknown")\n" +
    "State: \(.state)\n\n" +
    "## Description\n\n\(.body // "")\n\n" +
    "## Comments\n\n" +
    ([.comments[]? | "### \(.author.login // "unknown") (\(.createdAt // ""))\n\n\(.body // "")"]
      | if length == 0 then "_No comments._" else join("\n\n") end)
  '
}

pr_file="$RUNNER_TEMP/pr.json"
reviews_file="$RUNNER_TEMP/pr-reviews.json"
review_comments_file="$RUNNER_TEMP/pr-review-comments.json"

gh pr view "$PR_NUMBER" \
  --json number,title,body,author,state,reviewDecision,comments \
  > "$pr_file"
gh api --paginate --slurp \
  "repos/$GITHUB_REPOSITORY/pulls/$PR_NUMBER/reviews" \
  | jq 'add // []' > "$reviews_file"
gh api --paginate --slurp \
  "repos/$GITHUB_REPOSITORY/pulls/$PR_NUMBER/comments" \
  | jq 'add // []' > "$review_comments_file"

jq -rn \
  --slurpfile pr "$pr_file" \
  --slurpfile reviews "$reviews_file" \
  --slurpfile review_comments "$review_comments_file" '
    ($pr[0]) as $pr |
    "# Pull request #\($pr.number): \($pr.title)\n\n" +
    "Author: \($pr.author.login // "unknown")\n" +
    "State: \($pr.state)\n" +
    "Review decision: \((($pr.reviewDecision // "")) | if . == "" then "_None._" else . end)\n\n" +
    "## Description\n\n\($pr.body // "")\n\n" +
    "## Reviews\n\n" +
    ([$reviews[0][] |
      "### \(.user.login // "unknown") — \(.state // "COMMENTED") (\(.submitted_at // ""))\n\n" +
      (if (.body // "") == "" then "_No comment._" else .body end)
    ] | if length == 0 then "_No reviews._" else join("\n\n") end) + "\n\n" +
    "## Review comments\n\n" +
    ([$review_comments[0][] |
      "### \(.user.login // "unknown") — \(.path):\(.line // .original_line // .position // "?") (\(.created_at // ""))\n\n" +
      (.body // "")
    ] | if length == 0 then "_No review comments._" else join("\n\n") end) + "\n\n" +
    "## Comments\n\n" +
    ([$pr.comments[]? |
      "### \(.author.login // "unknown") (\(.createdAt // ""))\n\n\(.body // "")"
    ] | if length == 0 then "_No comments._" else join("\n\n") end)
  ' > "$context_dir/pr-view.md"

gh pr diff "$PR_NUMBER" > "$context_dir/pr-diff.patch"
gh pr checks "$PR_NUMBER" > "$context_dir/pr-checks.txt" 2>&1 || true

references="$(
  grep -oE '#[0-9]+' "$context_dir/pr-view.md" | tr -d '#' | sort -u || true
)"
while IFS= read -r number; do
  [ -z "$number" ] && continue
  [ "$number" = "$PR_NUMBER" ] && continue
  target="$context_dir/issue-$number.md"
  if gh issue view "$number" --json number,title,body,author,state,comments 2>/dev/null \
    | format_context "Issue" > "$target"; then
    continue
  fi
  if gh pr view "$number" --json number,title,body,author,state,comments 2>/dev/null \
    | format_context "Pull request" > "$target"; then
    continue
  fi
  rm -f "$target"
done <<< "$references"

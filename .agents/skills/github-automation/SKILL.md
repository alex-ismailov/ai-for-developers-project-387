---
name: github-automation
description: Manually set up or audit GitHub automation for a project using the portable playbook and this repository's canonical workflows as examples.
disable-model-invocation: true
---

# GitHub automation

Manual-only skill for setting up or auditing GitHub automation in a new or
existing project. Invoke it explicitly when the user asks for this work; it is
not triggered automatically by GitHub events or by matching a task.

The skill is portable: copy `.agents/skills/github-automation/` into another
project or install it globally. Paths below are relative to this repository
root and are examples — in another project use its own files or adapt the paths.

## References

- Portable playbook: `docs/agents/github-automation-playbook.md` — the main
  step-by-step checklist for secrets, token permissions, GitHub settings,
  default-branch behavior and deployment verification.
- Canonical workflow examples in `.github/workflows/` — read the files
  directly; never copy their YAML, scripts or jq filters into documentation or
  into this skill:
  - `opencode.yml` — comment-triggered agent (`/oc`, `/opencode`) and per-PR
    attempt limit;
  - `opencode-triage.yml` — automatic triage of new issues;
  - `opencode-review.yml` — read-only PR review job and separate publish job;
  - `check.yml` — required CI, including the browser job at the exact PR head
    SHA without secrets;
  - `release-please.yml` — release PR and tags from Conventional Commits;
  - `hexlet-check.yml` — course-specific workflow; keep it unless the target
    project does not use Hexlet.
- Workflow review risks: `docs/agents/workflow-review-checklist.md`.
- Project rules to review against: `AGENTS.md`, `REVIEW.md` and the PR
  template.

## General checklist

- [ ] **Least-privilege token.** Create a fine-grained token for the selected
      repository only, with `Contents`, `Pull requests` and `Workflows` write
      access, no Actions access, a short expiry and rotation reminder. Store
      only the token value in GitHub Secrets; documentation may name the secret
      but never show its value.
- [ ] **GitHub Actions PR permission.** Enable `Allow GitHub Actions to create
      and approve pull requests` so release-please can open its PR; re-run the
      failed workflow after changing the setting. Merging stays manual.
- [ ] **Model and provider secret.** Add the model provider key to GitHub
      Secrets under the name expected by the workflows; never commit or print
      it.
- [ ] **Default branch and comment workflows.** Remember that comment-triggered
      workflows run from the default branch. Merge changes there first, then
      verify commands, run limits and workflow display titles on a fresh issue
      or PR. Configure branch protection or record the plan limitation and
      check required statuses manually.
- [ ] **CI and PR safety.** Require the stack's lint/typecheck/test/smoke checks
      and workflow lint in CI. Keep secrets out of fork PR jobs; verify the
      exact PR head SHA in browser checks without secrets.
- [ ] **Agent environment.** Install the project toolchain manager (for example
      `mise`) before the interactive agent runs so it can execute available
      static checks before pushing. Do not add database or browser services to
      that job; full checks stay in CI.
- [ ] **Review automation.** Keep the review job read-only with its own
      read-only token, publish through a separate minimal-permission job, and
      feed it complete PR context (title, body, discussion, reviews, review
      decision and inline comments). It must read `AGENTS.md` and `REVIEW.md`
      and follow the workflow review checklist when workflows change.
- [ ] **Release and merge flow.** Use Conventional Commits and release-please;
      keep the human decision on merges and verify the released tag after a
      release PR merge.
- [ ] **Deployment verification.** After merging to the deploy branch, verify
      which commit is deployed and whether the deployment succeeded. If
      auto-deploy did not run, redeploy from an owner-authorized CLI/MCP
      session. Configure pre-deploy migrations and environment variables in the
      hosting service, never in the repository.
- [ ] **Documentation hygiene.** Point to canonical workflow files as the source
      of truth. Do not duplicate YAML or jq/shell logic; do not write secrets,
      tokens, connection strings or private project/service IDs anywhere.

## What to replace in a new project

Copy the general setup steps, then adapt:

- **Repository basics:** owner/repository name, default branch, integration
  branch, branch model, workflow names, workflow display-title prefix, triage
  labels and run-limit values.
- **Check commands and toolchain:** tool installation (`mise` or equivalent) and
  check commands such as lint, typecheck, tests, contract checks, smoke, E2E and
  workflow lint; replace this repository's `mise run check:pre-push` /
  `mise run ci:lint` names with the new project's tasks.
- **Model and provider:** agent/reviewer model, provider, CLI version and the
  model API key secret name (this repository uses `DEEPSEEK_API_KEY` as an
  example).
- **Review criteria:** `AGENTS.md`, `REVIEW.md`, PR template and any
  domain-specific review notes; replace the booking rules with the new
  project's specification and finding format.
- **Secret and service names:** `AGENT_GITHUB_TOKEN` and other secret names,
  the hosting account/project/service names, deployment branch and
  environment-variable names (names only, values are configured in GitHub or
  the hosting dashboard).
- **Deployment settings:** hosting service branch, build/start commands,
  pre-deploy migration command, health check or public verification step and
  manual redeploy procedure. Never copy this repository's values or IDs.
- **Release automation:** release-please configuration, package/version files
  and commit scope conventions.

Run both the verification checks available in the target project (at minimum
its workflow lint and relevant static checks) and the playbook's acceptance
checklist before declaring the setup complete.

---
name: github-automation
description: Manually set up or audit GitHub automation for a project using the portable playbook and this repository's canonical workflows as examples.
disable-model-invocation: true
---

# GitHub automation

Manual-only skill for setting up or auditing GitHub automation in a new or
existing project. Invoke it explicitly; it never triggers from GitHub events or
by matching a task. The skill is portable: copy this directory into another
project or install it globally. Paths below are relative to this repository and
are examples — in another project use its own files or adapt the paths.

## References

- Portable playbook — setup steps, token permissions, GitHub settings,
  default-branch behavior, deployment verification and acceptance checklist:
  `docs/agents/github-automation-playbook.md`.
- Canonical examples — read the YAML and scripts directly; never copy them:
  - `.github/workflows/` (`opencode.yml`, `opencode-triage.yml`,
    `opencode-review.yml`, `check.yml`, `release-please.yml`,
    `hexlet-check.yml`);
  - `scripts/workflows/` (`pr-run-limit.sh`, `review-context.sh`).
- Workflow review risks: `docs/agents/workflow-review-checklist.md`.
- Project rules to review against: `AGENTS.md`, `REVIEW.md` and the PR
  template.

## General checklist

Follow the playbook for details; verify at minimum:

- [ ] **Least-privilege secrets.** Fine-grained token scoped to the selected
      repository with `Contents`, `Pull requests` and `Workflows` write access,
      no Actions access and a short expiry; model key and token stored only in
      GitHub Secrets (names allowed, values never documented or logged).
- [ ] **GitHub settings.** `Allow GitHub Actions to create and approve pull
      requests` enabled; re-run release-please after the change; merges stay
      manual.
- [ ] **Default branch.** Comment-triggered workflows run from the default
      branch: bring changes there first and verify commands, run limits and
      display titles on a fresh issue or PR. Configure branch protection or
      record the plan limitation and check required statuses manually.
- [ ] **CI and PR safety.** Required stack lint/typecheck/test/smoke checks and
      workflow lint in CI; no secrets in fork PR jobs; exact head SHA checked
      without secrets.
- [ ] **Agent environment.** Install the project toolchain (for example
      `mise`) before the interactive agent runs; keep database and browser
      services out of that job.
- [ ] **Review automation.** Read-only review job and token, separate minimal
      publish job, complete PR context, mandatory `AGENTS.md`/`REVIEW.md` read
      and the workflow review checklist for workflow changes.
- [ ] **Release and deployment.** Conventional Commits and release-please;
      after merge verify the deployed commit, redeploy from an owner-authorized
      session if needed, and configure pre-deploy migrations and environment
      variables in the hosting service.
- [ ] **Documentation hygiene.** Point to canonical workflow YAML and
      `scripts/workflows/`; do not duplicate YAML or jq/shell logic and do not
      write secrets, tokens, connection strings or private IDs.

## What to replace in a new project

Keep the general checklist and adapt these to the target project (details and
examples in playbook §2):

- check and toolchain commands (`mise` tasks, workflow lint);
- model, provider, CLI version and model API key secret name;
- `AGENTS.md`, `REVIEW.md` review criteria and PR template;
- secret and service names, repository and branch model, default branch,
  workflow names, triage labels, display-title prefix and run-limit values;
- deployment host, branch, build/pre-deploy commands and verification steps;
- release-please configuration and commit/version conventions.

Run the target project's workflow lint, relevant static checks and the
playbook's acceptance checklist before reporting completion.

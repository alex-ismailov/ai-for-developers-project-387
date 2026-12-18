# AGENTS.md

## Project
- `apps/api` — FastAPI + SQLModel: routes in `app/routers`, DB session in `app/database.py`, env in `app/config.py`.
- `/health` must stay dependency-free: it is the smoke test, and CI runs without a database.
- `apps/web` — Next.js with Feature-Sliced Design in `src` (enforced by steiger).
- `apps/web/src/shared/api` — generated client, never edit by hand: `mise run web:sdk`.

## Web UI (design system)
- Build screens from `apps/web/src/shared/ui` (Button, Link, Badge, Card, Header, …). Do not reimplement them with raw tags + one-off classes.
- Colors and surfaces: only daisyUI semantic tokens (`bg-primary`, `text-base-content`, `btn-primary`, `bg-base-100`, …). No hardcoded palette utilities (`bg-orange-500`, `from-sky-100`, hex/rgb in className).
- Theme lives in `apps/web/src/_app/styles/globals.css` (`@plugin "daisyui"` + optional `@plugin "daisyui/theme"`) and `apps/web/src/shared/theme/`. Change the theme there; do not paint a page around a fixed light mock.
- Layout helpers from the same CSS: prefer `flex-x`, `flex-y`, `flex-y-grow`, `header-h`, `page-pb` over ad-hoc flex stacks when they fit.
- Lesson/mock screenshots define structure and copy, not a free pass to bypass the kit or semantic colors.
- A file under `apps/web/app` only re-exports its page from `src/_pages`.

## Commands
All commands are listed in [README.md](README.md). Full run before push: `mise run check`.
Background dev servers: `mise daemons start api` / `mise daemons start web`.

## Branches
`feature-<n>-<slug>`, `bugfix-<n>-<slug>`, `release/<version>` or `hotfix/<version>`.
`release/<version>` — только под версию, которую реально выпускает release-please; после merge release PR проверить тег.

## Commits
Conventional Commits only: `feat:`, `fix:`, `chore:`, `docs:`, `ci:`, `test:`, ...
Reference the branch number: `feat: [#2] …`.
Each implementation commit also names the ticket it closes: `feat: [#6] book a free slot (#17)`.

## Debugging
Fix the root cause, not the symptom. Prefer correcting the source of a bug over patching downstream effects.

## Agent skills

### Issue workflow

Specs and tickets for development work are created through the project skills,
not by hand:

- use `wayfinder` for a decision map;
- use `to-spec` for a spec issue;
- use `to-tickets` for implementation tickets.

Invoke these skills when the user asks. Use direct `gh issue create` only for
test or service issues, or when explicitly requested. Other issue operations
follow `docs/agents/issue-tracker.md`; before creating an issue, verify the
target repository.

### Issue tracker

Issues and specs live as GitHub issues in `alex-ismailov/ai-for-developers-project-387` (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### GitHub automation

- New-project setup and audit: use the playbook
  [docs/agents/github-automation-playbook.md](docs/agents/github-automation-playbook.md)
  and the manual-only skill
  [`.agents/skills/github-automation/SKILL.md`](.agents/skills/github-automation/SKILL.md).
- Before changing or reviewing workflows, follow
  [docs/agents/workflow-review-checklist.md](docs/agents/workflow-review-checklist.md).
- Source of truth: workflow YAML in `.github/workflows/` and extracted
  run-limit/review-context logic in `scripts/workflows/`. Do not duplicate YAML
  or jq logic in documentation.

### Source spec and decisions

The application was moved from `alex-ismailov/ai-for-developers-project-386`. The original spec and decisions live there:

- Specification: [issue #12](https://github.com/alex-ismailov/ai-for-developers-project-386/issues/12)
- Decision map: [issue #5](https://github.com/alex-ismailov/ai-for-developers-project-386/issues/5)
- Architecture decisions from the first project: [docs/adr/](docs/adr/) ([original](https://github.com/alex-ismailov/ai-for-developers-project-386/tree/main/docs/adr))

### Triage labels

Five canonical triage roles map to the default label strings (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root plus `docs/adr/`. See `docs/agents/domain.md`.

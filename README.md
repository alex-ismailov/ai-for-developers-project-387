# Календарь звонков

![hexlet-check](https://github.com/alex-ismailov/ai-for-developers-project-387/actions/workflows/hexlet-check.yml/badge.svg)

Разработайте совместно с ИИ сервис для бронирования календаря

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

## Stack

- Backend: Python, FastAPI, SQLModel, uv
- Frontend: Next.js 16, React 19, TypeScript, Tailwind 4 + daisyUI 5, next-intl
- Tooling: mise, pnpm, oxlint/oxfmt, steiger (FSD), Vitest, Ruff, hk

## Setup

```bash
git clone https://github.com/alex-ismailov/ai-for-developers-project-387.git
cd ai-for-developers-project-387
cp .env.example .env
```

## OpenCode agent in GitHub Actions

Portable setup and verification checklist for a new project:
[docs/agents/github-automation-playbook.md](docs/agents/github-automation-playbook.md).
Workflow review risks:
[docs/agents/workflow-review-checklist.md](docs/agents/workflow-review-checklist.md).
Source of truth: workflow YAML in `.github/workflows/` and extracted
run-limit/review-context logic in `scripts/workflows/`.

The `.github/workflows/opencode.yml` workflow is triggered by comments:

- `issue_comment` of type `created` — the `/oc` and `/opencode` commands in an issue or PR;
- `pull_request_review_comment` of type `created` — the same commands in a diff line thread.

It runs only for the repository owner, collaborators, and organization members.
Comments from bots and fork pull requests are rejected before agent secrets are used.
The model is `deepseek/deepseek-flash`.

The agent reads the issue or PR, replies with a comment, and can create a spec and
tickets or push a branch and open a PR. The reply appears in the discussion, the run
and log are in Actions → `opencode`, branches and PRs are pushed by the owner of
`AGENT_GITHUB_TOKEN`, and commits are authored as `opencode-agent`.

Invoke it with `/oc explain this issue` or `/opencode ...`.

For pull requests the workflow allows at most 3 model attempts per PR. The
attempt counting lives in
[`scripts/workflows/pr-run-limit.sh`](scripts/workflows/pr-run-limit.sh) and is
checked before the model is called. When the budget is exhausted, a comment is
published with `limit_exhausted`, the last PR head SHA, the run logs URL, and the
status «нужен человек». If a run ends with a model timeout, an infrastructure
failure, or `agent_failed`, a separate workflow step publishes the same summary
without calling the model. The limit does not apply to `/oc` commands in regular
issues.

### Auto-triage of new issues

The `.github/workflows/opencode-triage.yml` workflow runs on `issues` of type `opened`.
It runs only for the repository owner, collaborators, and organization members; bot
issues and issues already labelled `ready-for-agent` are skipped. Runs are serialized
with one global concurrency group, the job times out after 10 minutes, and the agent
step times out after 7 minutes.

Because the `issues` event has no comment with a command, the instruction is passed
in the text of `opencode run`. The model is `deepseek/deepseek-flash`, and the CLI is
pinned to `@opencode/cli@2.5.1`. The agent reads the issue and codebase, checks the
affected components, and posts a preliminary triage comment with questions when
conditions are missing; it also applies `needs-info` or `needs-triage`. It does not
change code or create specs and tickets.

The job has `issues: write` and uses `GH_TOKEN` from `GITHUB_TOKEN`, so issues and
comments created by the agent do not trigger another workflow run. Specs and tickets
created by `to-spec` and `to-tickets` carry `ready-for-agent` and are not triaged again.

### Independent pull request review

The `.github/workflows/opencode-review.yml` workflow runs on `pull_request` of types
`opened`, `synchronize`, `reopened`, and `ready_for_review`. It reviews only non-draft
pull requests from this repository authored by the owner. Runs use the concurrency
group `opencode-review-<PR number>` with `cancel-in-progress: true`, so a new push
cancels an outdated review. The job times out after 15 minutes, CLI installation after
2 minutes, and the review step after 600 seconds.

The `review` job is read-only: it has read access to actions, checks, contents,
issues, pull requests, and statuses, and its `GITHUB_TOKEN` has no write
permissions. It checks out the repository with `persist-credentials: false` and
`fetch-depth: 0`, uses Node 24.x and `@opencode/cli@2.5.1`, and runs the
`deepseek/deepseek-flash` model with `DEEPSEEK_API_KEY`. A trusted preparation step
runs [`scripts/workflows/review-context.sh`](scripts/workflows/review-context.sh)
with the read-only token to save the PR title, body, review decision, conversation
comments, submitted reviews, inline review comments, diff, checks, and referenced
`#N` context to `.opencode-review-context/`. This gives the reviewer approvals,
requested changes, and line-level review notes. Shell access
is denied entirely (`OPENCODE_CONFIG_CONTENT` denies `question`, `edit`,
`webfetch`, `websearch`, and `shell` with no allowlist rules), so the agent cannot
run arbitrary commands or mutate comments or reviews. The review runs with
`--agent plan --format json`, and the last text response is extracted with `jq`
and uploaded as the `opencode-review` artifact.

The reviewer explicitly reads `AGENTS.md` and `REVIEW.md` (the booking rules from the
specification and the required finding format), plus
`docs/agents/workflow-review-checklist.md` when the diff touches
`.github/workflows/` or `scripts/workflows/`. It checks the specification,
tickets, human approval, diff, and current CI state, and reports each confirmed
defect with file, line, failure condition, and consequence, or explicitly states
that none were found. It does not wait for CI, change files, commit, approve, merge,
or post comments.
A separate `publish` job receives only `actions: read` and `pull-requests: write` with
its own `GITHUB_TOKEN`, downloads the `opencode-review` artifact, and publishes the
Markdown review with `gh pr comment`.

### Scheduled performance audit

The `.github/workflows/opencode-audit.yml` workflow runs a Lighthouse performance
audit of the deployed application. It is scheduled daily at 06:17 in the
`America/La_Paz` timezone (`17 6 * * *`) and can also be started manually with
`workflow_dispatch`. The manual event accepts an optional `educational_report`
input to test the creation of an educational issue.

Runs are serialized with the single global concurrency group `opencode-audit` and
`cancel-in-progress: false`, so a new run waits instead of cancelling the active
one. The job has `permissions: {}` at the workflow level and `contents: read` plus
`issues: write` at the job level. It times out after 15 minutes: Lighthouse is
limited to 5 minutes, OpenCode installation to 2 minutes, and the analysis step to
7 minutes (390 seconds with a 10-second kill timeout). The audit step receives
`GH_TOKEN` from `GITHUB_TOKEN`, `DEEPSEEK_API_KEY` from repository secrets, and
`APP_URL` from the `APP_URL` repository variable.

Lighthouse writes its JSON report to `.audit/lighthouse-report.json`; an optional
`.audit/educational-report.md` is also saved for manual runs. The `.audit/`
directory is ignored by Git and is never committed. The workflow uploads the
`.audit/` contents as the `audit-report` artifact with hidden files included and
fails if no files are found. The OpenCode run reads the report and publishes its
results as the reusable open audit-log issue titled
[Performance audit log](https://github.com/alex-ismailov/ai-for-developers-project-387/issues/37).
A new finding is reported in a separate issue, and the summary is also written to
the Actions step summary.

Reference runs and issues:

- Successful manual run: [actions/runs/50402712304](https://github.com/alex-ismailov/ai-for-developers-project-387/actions/runs/50402712304)
- Issue with a finding: [#36](https://github.com/alex-ismailov/ai-for-developers-project-387/issues/36)
- Performance audit log: [#37](https://github.com/alex-ismailov/ai-for-developers-project-387/issues/37)
- Repeat run: [actions/runs/50403931434](https://github.com/alex-ismailov/ai-for-developers-project-387/actions/runs/50403931434)

#### Lessons learned

- The schedule timezone from the lesson example did not match my location; I changed it to `America/La_Paz` and used `workflow_dispatch` instead of waiting for the scheduled run.
- I clarified that the audit must record its result even without findings and search existing issues first; deduplication compares the finding and evidence ignoring the new run link.
- The first run found a real performance issue, so the educational report was not needed for the main acceptance scenario.

## Prerequisites

- [mise](https://mise.jdx.dev/) — installs Node 24, pnpm, Python, uv, hk and gh from `mise.toml`.
- Postgres reachable through `DATABASE_URL` in `.env`. The Dev Container starts it for you.
- Playwright's Chromium system libraries. The Dev Container bakes them into `Dockerfile.dev`; CI installs them with `playwright install --with-deps`. On a bare Linux host without root, `mise run web:e2e` unpacks the missing Debian packages into `~/.cache/playwright-system-deps` on first run.

## Dev Container

Development happens inside the container. In VS Code/Cursor (Dev Containers extension):

- **Reopen in Container** — open the existing container (builds on first run).
- **Rebuild and Reopen in Container** — rebuild the image and reopen.
- **Rebuild and Reopen in Container without cache** — full rebuild (no cache) and reopen.

## Run (inside the container)

```bash
mise run install        # API + web + contract deps
mise run dev:all        # API + web together, logs in one terminal
mise run api:dev        # FastAPI :8000
mise run web:dev        # Next.js :3000
mise run contract:build # compile the TypeSpec contract to OpenAPI 3 JSON
mise run web:sdk        # generate TS client from the TypeSpec-derived OpenAPI contract
mise run contract:check # fail if the committed SDK is stale vs the contract
mise run api:migrate    # apply Alembic migrations
mise run check          # all checks below
```

### GitHub CLI (`gh`)

After **Rebuild and Reopen**, if `gh auth status` is not ok:

```
gh auth login    # GitHub.com
gh auth status
gh repo view
```

### SSH (git over SSH from the container)

`origin` uses SSH (`git fetch` / `pull` / `push`). Keep your key on the **host**; the Dev Container forwards the agent into the container.

On the host:

```bash
ssh-add -l                 # key already in the agent?
ssh-add ~/.ssh/<your-key>  # if not — add your key
ssh -T git@github.com      # Hi <user>! ...
```

In the container:

```bash
ssh -T git@github.com      # same Hi <user>!
```

### Checks

```bash
mise run api:lint        # Ruff lint + format check
mise run api:typecheck   # ty check
mise run api:deps        # deptry
mise run api:test        # pytest against calendar_test (migrates + reseeds first)
mise run web:lint        # oxlint + steiger + oxfmt --check
mise run web:format      # oxfmt (write)
mise run web:typecheck   # pnpm type-check
mise run web:test        # Vitest
mise run web:smoke       # build + start + GET /
mise run web:e2e         # Playwright, against a live api + web + calendar_e2e
mise run check:pre-push  # all checks except web:e2e (used by the pre-push hook)
mise run contract:check  # regenerate the SDK and fail on drift from the commit
mise run ci:lint         # jactionlint for workflows
mise run ci:test         # offline fixture tests for workflow logic
```

`mise run web:e2e` builds and starts the real API and web app on ports 8010/3010 against the `calendar_e2e` database, then runs the Playwright specs. It does not stub booking API responses. The first local run downloads Chromium and, if the system libraries are missing, unpacks them into the user cache. `mise run check` includes this browser test; the pre-push hook runs `mise run check:pre-push`, which is the same set without E2E, so pushing does not need a browser. The full `mise run check` stays in CI.

`.github/workflows/check.yml` runs on `pull_request` and on pushes to `main` and
`develop`. The `check` job runs `mise run check:pre-push` (lint, format, typecheck,
tests, contract check, smoke, workflow lint and workflow fixture tests). The separate `browser` job checks
out the exact `pull_request.head.sha`, verifies `git rev-parse HEAD` matches it, runs
Playwright with `PLAYWRIGHT_TRACE=on`, and always uploads the
`browser-check-<sha>` artifact with Playwright traces and `result.json` containing
the result and SHA. The browser job receives no secrets, including the model
secret.

- Frontend: http://localhost:3000
- API: http://localhost:8000/docs

## Исходные материалы первого проекта

Приложение перенесено из [ai-for-developers-project-386](https://github.com/alex-ismailov/ai-for-developers-project-386).

- [Спецификация](https://github.com/alex-ismailov/ai-for-developers-project-386/issues/12)
- [Карта решений](https://github.com/alex-ismailov/ai-for-developers-project-386/issues/5)
- Архитектурные решения: [docs/adr/](docs/adr/)
- Глоссарий: [GLOSSARY.md](GLOSSARY.md)

## Ветки и релиз

`main` — production, `develop` — интеграция. Фичи и багфиксы идут в `develop`; релиз — через `release/<version>` в `main`, затем back-merge `main` в `develop`. Railway деплоит только `main`.

## Deploy

Публичный сервис первого проекта: https://calendar-production-19b96f6b.up.railway.app

Приложение — один Docker-образ, который собирается из корневого `Dockerfile` в две стадии. Builder на `mise` ставит закреплённые в `mise.lock` Python, Node, `uv`, `pnpm` и все зависимости, собирает Next.js в standalone-режиме и создаёт production-виртуальное окружение API. Runtime — минимальный `debian:trixie-slim` только с production-кодом API, миграциями и Alembic-конфигом, production-виртуальным окружением, standalone-сервером Next.js, entrypoint и нужными системными библиотеками; `mise`, `uv`, `pnpm`, компиляторы, кэши, dev-зависимости, тесты, документация и dev-конфиги в образ не попадают. Контейнер запускается под non-root пользователем `app` (UID/GID 1000), базовые образы закреплены по digest.

В runtime через `tini`/entrypoint поднимаются API и standalone-web: Next.js слушает `$PORT` (по умолчанию 3000), API — `127.0.0.1:8000`. Абсолютные пути `/app/apps/api` и `/app/apps/api/.venv` сохранены, поэтому pre-deploy command `alembic upgrade head` и остальные настройки Railway-сервиса менять не нужно. База — Neon Postgres; `DATABASE_URL` задаётся в Railway Variables и не коммитится.

Проверить production-образ локально: `mise run image:check`. Задача собирает образ и запускает `scripts/check-production-image.sh`: проверяет инварианты `Dockerfile`/`.dockerignore`, состав runtime, отсутствие dev-путей и dev-зависимостей, non-root UID 1000, офлайн `alembic` и импорты API, а также smoke-запуск штатного entrypoint с ожиданием `/health` через Next.js. Нужен Docker daemon, поэтому задача не входит в `mise run check` и `mise run check:pre-push` (в devcontainer Docker нет). В CI тот же скрипт запускает отдельный workflow `image` (`.github/workflows/image.yml`), который через нативный `paths-ignore` пропускает заведомо не-runtime изменения.

Данные хранятся в Neon и при перезапуске контейнера не сбрасываются. База создаётся пустой; типы встреч создаются через интерфейс владельца.

### Локальный запуск без публичного сервиса

```bash
cp .env.example .env
mise run install
mise run api:migrate
mise run dev:all
```

Затем открыть http://localhost:3000 (API: http://localhost:8000/docs).

### MCP Railway

Конфиг — [.opencode/opencode.json](.opencode/opencode.json). В репозитории нет токена и нет файла сессии. Нужен Railway CLI ≥ 5.44.0.

1. Установить Railway CLI: https://docs.railway.com/guides/cli
2. Войти: `railway login` (без браузера — `railway login --browserless`).
3. OpenCode подхватит конфиг автоматически (при необходимости `/reload`) и запустит `railway mcp local`.

Документация: https://docs.railway.com/ai/mcp-server.

---

Автоматические тесты Хекслета

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.



## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.

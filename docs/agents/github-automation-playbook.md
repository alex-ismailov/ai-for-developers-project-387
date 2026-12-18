# Playbook: GitHub-автоматизация для нового проекта

Переносимый чеклист настройки GitHub-автоматизации (OpenCode-агент по комментариям,
автотрейаж, авторевью PR, обязательный CI, release-please и деплой Railway).
Документ описывает только назначение, права, настройки и порядок проверки.

**Единственный источник правды** — файлы репозитория: YAML workflow в
[`.github/workflows/`](../../.github/workflows/), вынесенная логика лимита
запусков и сборки review-контекста в
[`scripts/workflows/`](../../scripts/workflows/). Не копируйте YAML и
jq/shell-логику в документацию. Текущая специфика этого репозитория и список
заменяемых под новый проект параметров вынесены в конец документа.

Никогда не записывайте в репозиторий, документацию, issue, PR или логи значения
секретов, токенов, паролей, строку подключения к БД и приватные project/service ID.

## 1. Общие инструкции (переносимая часть)

### 1.1 Секреты репозитория

Храните значения только в GitHub Secrets:
`Settings → Secrets and variables → Actions → New repository secret`.
В документации, коде и переписке допустимы только имена секретов, без значений.

- `AGENT_GITHUB_TOKEN` — fine-grained personal access token, от имени которого
  агент коммитит, пушит ветки и создаёт/обновляет PR.
- `DEEPSEEK_API_KEY` — ключ модели для интерактивного агента и авторевью
  (имя меняется вместе с моделью/провайдером в новом проекте).

Другие секреты деплоя и БД задаются в переменных окружения хостинга (Railway),
а не в GitHub-репозитории.

### 1.2 Права fine-grained `AGENT_GITHUB_TOKEN`

Создайте fine-grained token с доступом **только к выбранному репозиторию**
(Repository access: Only select repositories) и минимальными правами:

- `Contents: Read and write` — push веток и коммитов;
- `Pull requests: Read and write` — создание и обновление PR;
- `Workflows: Read and write` — обязателен, если push затрагивает файлы
  `.github/workflows/`; без него первый же push PR с изменением workflow
  отклоняется GitHub;
- `Actions: No access` — агенту не нужно право на Actions; это защищает историю
  запусков и бюджет (проверка лимита читает Actions read-токеном workflow);
- `Metadata: Read-only` — выдаётся GitHub автоматически.

Задайте короткий срок действия токена (например, 30 дней) и ротируйте его до
истечения. Значение секрета никогда не коммитится и не печатается в логах.

### 1.3 Настройка репозитория для PR и release-please

В `Settings → Actions → General → Workflow permissions` включите
`Allow GitHub Actions to create and approve pull requests`.

- Симптом отсутствия настройки: release-please падает на попытке создать или
  обновить release-PR (GitHub Actions не разрешено создавать/одобрять PR).
- После включения настройки перезапустите упавший запуск release-please
  (`Actions → release-please → Re-run failed jobs`).
- Автоматическое создание и одобрение PR не означает автоматический мерж:
  решение о мерже release-PR и обычных PR остаётся за человеком.

### 1.4 Default branch, comment-triggered workflow и защита ветки

События `issue_comment` и `pull_request_review_comment` запускают workflow из
**default branch** (в этом репозитории — `main`), а не из ветки PR или
интеграционной ветки.

Порядок проверки изменений comment-workflow:

1. Довести изменение до `main` (через PR и мерж).
2. Убедиться, что в Actions запускается новая версия файла workflow.
3. На **новом PR** проверить команду `/oc`, срабатывание лимита запусков и
   `display_title` / историю запусков этого PR (старые запуски и прежние
   условия лимита на старом PR могут дать ложную картину).

Рекомендации по защите default branch:

- Защищать `main`: запретить прямой push, требовать PR и успешный обязательный
  CI-статус; при возможности — требовать актуальную ветку и ревью.
- Проверить ограничение тарифа GitHub: часть правил защиты ветки / обязательных
  статусов недоступна на бесплатных private-репозиториях (зависит от текущего
  тарифа и типа репозитория). Если правило недоступно, это нужно явно
  зафиксировать и **вручную сверять статусы обязательных проверок и ревью перед
  мержем**, не полагаясь на блокировку кнопки мержа.

### 1.5 Railway: проверка деплоя и redeploy

Хостинг Railway связан с GitHub-репозиторием и деплоит `main`.

После мержа в `main`:

1. Проверить, какой commit является последним задеплоенным, и статус деплоя
   (в Railway dashboard/CLI или по публичному сервису). Commit должен совпадать с
   текущим head `main`.
2. Если автодеплой не сработал, выполнить ручной redeploy через Railway CLI или
   Railway MCP из локально авторизованного окружения владельца. Токен/сессию
   Railway не хранить в репозитории.
3. Убедиться, что деплой завершился успешно и сервис отвечает по публичному URL.

Настройки Railway, которые задаются в сервисе, а не в репозитории:

- переменные окружения (строка подключения к БД и остальные секреты) — в
  Railway Variables; значения не коммитятся;
- pre-deploy миграции — команда миграций должна выполняться в pre-deploy
  команде сервиса до старта нового контейнера (в этом репозитории — Alembic
  `upgrade head`);
- не публиковать в документации и логах токены, строку подключения, приватные
  project/service ID и внутренние учётные данные; используйте общие названия
  сервисов и шаги.

## 2. Что заменить в новом проекте

Общие шаги выше копируются как есть; под новый проект адаптируются:

- владелец/имя репозитория, имена workflow и default branch (если он не `main`,
  поправить триггеры и документацию);
- имена секретов и модель/провайдер (`DEEPSEEK_API_KEY`,
  `AGENT_GITHUB_TOKEN`, модель и версия CLI);
- стек, версии инструментов и команды проверок (`mise run check:pre-push`,
  `mise run ci:lint` и lint/typecheck/test/smoke);
- `AGENTS.md`, `REVIEW.md` (критерии ревью) и шаблон PR;
- модель веток (`main`/`develop`), настройки release-please и Conventional
  Commits;
- названия меток трейажа, префикс `display_title` и лимит запусков;
- Railway: имя сервиса, ветка деплоя, pre-deploy команда миграций и переменные
  окружения;
- всё, что относится к приватным ID, токенам и секретам этого репозитория, не
  переносится — задаётся заново в новом проекте.

## 3. Специфика текущего репозитория (не копировать дословно)

Канонические workflow, скрипты и их назначение — читать файлы, а не пересказ:

- [`.github/workflows/opencode.yml`](../../.github/workflows/opencode.yml) —
  интерактивный агент по `/oc` и `/opencode` в issue и PR-комментариях; лимит
  попыток на PR, фильтры автора/fork, `AGENT_GITHUB_TOKEN`, модель
  `deepseek/deepseek-flash`;
- [`.github/workflows/opencode-triage.yml`](../../.github/workflows/opencode-triage.yml)
  — автотрейаж новых issue;
- [`.github/workflows/opencode-review.yml`](../../.github/workflows/opencode-review.yml)
  — независимое read-only ревью PR с отдельным publish job;
- [`.github/workflows/check.yml`](../../.github/workflows/check.yml) — CI на PR и
  push в `main`/`develop`, включая browser job с точным head SHA без секретов;
- [`.github/workflows/release-please.yml`](../../.github/workflows/release-please.yml)
  — release-PR и теги по Conventional Commits;
- [`.github/workflows/hexlet-check.yml`](../../.github/workflows/hexlet-check.yml)
  — учебная проверка Хекслета, не удалять и не переименовывать;
- [`scripts/workflows/pr-run-limit.sh`](../../scripts/workflows/pr-run-limit.sh) —
  логика лимита запусков PR;
- [`scripts/workflows/review-context.sh`](../../scripts/workflows/review-context.sh) —
  сборка review-контекста.

GitHub-специфика этого репозитория: default branch — `main` (production),
интеграционная ветка — `develop`; релиз идёт через `release/<version>` из
`develop` в `main`; Railway деплоит только `main`, публичный URL и приватные
ID сервиса в документации не дублируются. Секреты: `AGENT_GITHUB_TOKEN` и
`DEEPSEEK_API_KEY`; значения хранятся только в GitHub Secrets, переменные
окружения приложения — в Railway Variables. Пре-деплой миграции — Alembic
`upgrade head` в настройках сервиса Railway.

## 4. Чеклист приёмки настройки

- [ ] Fine-grained `AGENT_GITHUB_TOKEN` выдан только выбранному репозиторию с
      правами `Contents: Read and write`, `Pull requests: Read and write`,
      `Workflows: Read and write`, без Actions, с коротким сроком действия.
- [ ] `DEEPSEEK_API_KEY` и `AGENT_GITHUB_TOKEN` заведены в GitHub Secrets, значения
      нигде не закоммичены и не напечатаны.
- [ ] Включено `Allow GitHub Actions to create and approve pull requests`;
      release-please перезапущен после включения; мерж остаётся ручным.
- [ ] Изменения comment-workflow доведены до `main`; `/oc`, лимит и
      `display_title`/история проверены на новом PR.
- [ ] Защита ветки настроена или ограничение тарифа GitHub явно учтено и статусы
      проверяются вручную.
- [ ] После мержа в `main` проверен задеплоенный commit Railway; при необходимости
      выполнен ручной redeploy; pre-deploy миграции и переменные окружения заданы
      в Railway, без секретов и приватных ID в репозитории.
- [ ] Документация ссылается на `.github/workflows/` (YAML) и `scripts/workflows/`
      (логика) как источники правды и не копирует YAML/jq-логику.

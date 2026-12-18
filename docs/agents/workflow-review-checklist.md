# Чеклист ревью workflow-изменений

Короткий список рисков для авторов PR и авторевьюера. Применяйте его, когда diff
затрагивает `.github/workflows/`; источники правды — сами файлы workflow и
`docs/agents/` (не копируйте YAML и jq-логику в документацию). Примеры:
`.github/workflows/opencode-review.yml`, `.github/workflows/opencode.yml`,
`.github/workflows/opencode-triage.yml`.

- [ ] **Least privilege permissions.** На верхнем уровне `permissions: {}`; каждый
  job получает только нужные scopes. Нет лишних `write`-прав и доступа к Actions
  там, где он не требуется.
- [ ] **Write-токен отделён от кода/модели.** Job, запускающий код или модель,
  работает с read-only токеном; публикация результата вынесена в отдельный
  `publish`-job с минимальными правами (например, `pull-requests: write` и доступ
  к артефакту). Checkout — `persist-credentials: false`; модель получает только
  подготовленный read-only контекст/артефакт.
- [ ] **Без shell wildcard и обходимых allowlist.** Пользовательский ввод не
  интерполируется в `run`; значения передаются через `env` и цитируются.
  Запрещены wildcard-пути/команды и allowlist по префиксу/шаблону, который
  обходится составными командами (`;`, `&&`, `||`, `|`, подстановки, `eval`,
  переменные окружения). Предпочтительно полностью отключать shell.
- [ ] **Полнота review-контекста.** В контексте PR есть title, body, author,
  state, `reviewDecision`, обсуждение, отправленные ревью и построчные
  комментарии (path/line/`original_line`/position), ссылки `#N` на issues/PR с
  fallback issue → PR и без дублирования текущего PR. Учтены пагинация и пустые
  состояния; текст PR/issue/комментариев передаётся как данные, не инструкции.
- [ ] **Concurrency, тайм-ауты и лимит.** Есть группа concurrency на PR с
  `cancel-in-progress: true` и явные тайм-ауты job/шагов. Лимит считает только
  completed non-skipped запуски этого PR с тем же `display_title`, игнорирует
  queued/in-progress (`conclusion: null`), учитывает cancelled, исключает текущий
  запуск и складывает `run_attempt`; на обычные issue лимит не действует.
- [ ] **Источник токена для push/PR.** Для коммитов, PR и комментариев, которые
  должны запускать новые workflow, используется отдельный токен (fine-grained
  PAT/GitHub App из GitHub Secrets), а не `GITHUB_TOKEN`: события от
  `GITHUB_TOKEN` не запускают новые workflow. Учитывайте, что
  comment-triggered workflow запускается из default branch.
- [ ] **Нет утечки секретов в fork/PR.** Секреты не передаются job'ам для fork-PR
  и недоверенных авторов; jobs ограничены проверкой автора/репозитория. Токены,
  секреты, значения `DATABASE_URL`/`RAILWAY_TOKEN` и приватные ID не попадают в
  логи, артефакты, комментарии и документацию; в доках допустимы только имена
  секретов и названия прав.

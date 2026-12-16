# Test/e2e databases use Alembic migrations, not `metadata.create_all()`

`apps/api` needs real Postgres databases for API tests (`calendar_test`) and browser e2e (`calendar_e2e`), in addition to `calendar_dev`. Schema for all three is applied the same way: `alembic upgrade head`, not `SQLModel.metadata.create_all()`. This keeps one source of truth for the schema (the migration history) and exercises the migrations themselves on every `mise run api:test`/`mise run web:e2e`, instead of only in `calendar_dev`.

Both databases are created on demand (idempotently, via `apps/api/scripts/ensure-database.sh`) rather than being declared upfront in `docker-compose-dev.yaml`, since only one Postgres **service** (`calendar-db`) is provisioned there — `calendar_test`/`calendar_e2e` are separate **databases** on that same server.

Data (not schema) resets to a deterministic fixture set via `apps/api/app/seed.py` — the single source of truth reused by the running app, `tests/conftest.py`'s API-test fixture, and `app/seed_cli.py` (used by Playwright's `webServer` to seed `calendar_e2e`).

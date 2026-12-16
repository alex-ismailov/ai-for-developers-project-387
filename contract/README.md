# contract

Single source of truth for the Calendar API HTTP contract, written in [TypeSpec](https://typespec.io).

- `main.tsp` — models + routes.
- `pnpm run build` (or `mise run contract:build`) compiles the contract to OpenAPI 3.0 JSON at `dist/openapi.json`.
- `apps/web`'s SDK (`mise run web:sdk`) generates its TypeScript client from `dist/openapi.json` — never from `apps/api`'s runtime OpenAPI.
- `apps/api` does not read this contract at runtime; its Pydantic/SQLModel response models are kept in sync with it by hand, verified by API tests (see `apps/api/tests`).

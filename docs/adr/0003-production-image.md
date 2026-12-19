# Production image is a minimal multi-stage build

The Railway production service builds the single root `Dockerfile`, which produces one image running both FastAPI and the Next.js app; the image is not pushed to a registry. The builder stage (`ghcr.io/jdx/mise:2026.10.4-debian@sha256:2fb7fa9a4120333531a8a70296d4ea152ffd3e7658dcf29ac75774a7d78dec24`) uses the pinned `mise` toolchain from `mise.lock` with full project dev dependencies to build the web app and prepare the API production virtualenv. The runtime stage (`debian:trixie-slim@sha256:353279db7fe205451ab3aaf24621c31ce51c344b72fc8a1e9e8003dc03833747`) is a minimal Debian slim image containing only the production API code (`apps/api/app`), migrations and Alembic config, the production API virtualenv, the standalone web server, the entrypoint, runtime Python and Node, and the required system libraries (`bash`, `ca-certificates`, `tini`, and the runtime libraries Python and Node need). Railway keeps its existing `/health` healthcheck and pre-deploy migration command.

## Composition contract

Runtime contains no `mise`, `uv`, `pnpm`, compilers, package-manager caches, tests, e2e scenarios, documentation, agent materials, examples, contract sources, dev configs/scripts, `pyproject.toml`, or `uv.lock`. There is no Trivy, SBOM, dive, Docker Compose, Testcontainers, registry push, or Docker `HEALTHCHECK`. The API directory and virtualenv keep the absolute paths `/app/apps/api` and `/app/apps/api/.venv` that Railway's pre-deploy command expects, so service settings do not change.

`mise`, `uv`, `pnpm`, compilers, and package caches are build-time tooling only: excluding them from runtime shrinks the image and attack surface. The builder still installs the full toolchain and dev dependencies because `next build` needs TypeScript, types, and build tools. The production API virtualenv is built with `uv sync --locked --no-dev` under the runtime Python; FastAPI's standard extra installs `httpx` for `TestClient`, which the server does not use, so the build removes it before copying the virtualenv. The copied Node tree also has its bundled `npm`, `npx`, and `corepack` removed.

## Runtime Python and Node

Python and Node versions come from `mise.lock` (currently Python 3.15.2 and Node 24.22.3). The builder installs them with `mise` and copies them to the neutral paths `/opt/python/3.15.2` and `/opt/node/24.22.3`, which are then copied into the same Debian/glibc-compatible runtime. The API virtualenv is created under `/opt/python/3.15.2/bin/python`, and the build verifies that `.venv/bin/python` resolves to `/opt/python/3.15.2/bin/python3.15` and that `pyvenv.cfg` points at `/opt/python/3.15.2/bin`, so no shebang or config references `mise`. Version numbers in those paths are hard-coded in `Dockerfile` and `scripts/docker-entrypoint.sh`; changing the pinned versions in `mise.lock` requires updating the paths in both files.

## Standalone web layout and environment

Next.js is always built with `output: 'standalone'` in `apps/web/next.config.ts`. `apps/web/scripts/prepare-standalone.mjs` copies `<distDir>/static` to `<standalone>/<distDir>/static`, clears any stale `standalone/public`, and copies `public` only when it exists. For normal builds `distDir` is `.next`; e2e uses `.next-e2e` via `NEXT_DIST_DIR`, so its assets land under `.next-e2e/standalone/.next-e2e/static`. `web:smoke` and Playwright launch `node .../server.js` from that standalone layout instead of `next start`.

`NEXT_PUBLIC_API_BASE_URL` is a build-time value inlined into the client bundle. `API_BASE_URL` (default `http://127.0.0.1:8000`), `NODE_ENV=production`, `HOSTNAME=0.0.0.0`, `PORT` (default `3000`), and `NEXT_TELEMETRY_DISABLED=1` are supplied at runtime. The entrypoint starts uvicorn as `app.main:app` explicitly, with no `[tool.fastapi]` lookup from `pyproject.toml`, and exposes API health at `http://127.0.0.1:8000/health`.

## Non-root runtime and process handling

Runtime runs as non-root user `app` with UID/GID `1000`. Application files are copied with `COPY --chown=app:app`, and the entrypoint is executable. `HOME=/home/app`, `XDG_CACHE_HOME=/home/app/.cache`, and `/home/app/.cache` are writable by `app`; `PYTHONDONTWRITEBYTECODE=1` disables Python bytecode writes and `PYTHONUNBUFFERED=1` keeps API logs unbuffered.

The container runs under `tini -g` as PID 1, and the entrypoint starts the API, records its PID, initializes the web PID as empty, and installs its `EXIT`/`TERM`/`INT` traps immediately so signals or failures during the API readiness wait still clean up. It starts the standalone web server after the API is healthy, uses a `kill -0` health loop to fail fast if the API process dies, terminates both children on exit or signal, and returns a non-zero status if either child exits unexpectedly (even with status 0), so Railway restarts the container.

## Allowlist build context and digest pins

The build context is allowlist-based: `.dockerignore` starts with `*` and re-includes only parents and required build inputs (manifests, lockfiles, API/web sources, migrations, build configs, patches, the standalone preparation script, optional `public`, and `scripts/docker-entrypoint.sh`). It excludes `.env*`, caches, `node_modules`, virtualenvs, test artifacts, `tsconfig.tsbuildinfo`, and similar local files. The `Dockerfile` runtime stage copies explicit artifacts only and has no `COPY . .`.

All base images are pinned by digest. To update one, resolve the new digest for the same image and tag (for example with `docker buildx imagetools inspect <image>:<tag>`, or `docker pull` followed by `docker inspect --format '{{index .RepoDigests 0}}' <image>:<tag>`) and replace the `@sha256:...` value in `Dockerfile`; update the base image references in this ADR in the same change. Do not switch to a mutable tag.

## Image check and CI contract

`scripts/check-production-image.sh` is the single self-contained verification entrypoint. It is used locally through `mise run image:check` (build plus check) and directly by the dedicated `image` GitHub Actions workflow without installing `mise`, Node, or Python in CI. It checks host-side build invariants, runs one container content check, and finishes with a smoke run of the default entrypoint and non-root user that waits for `/health` through Next.js, prints logs on failure, and always stops and removes the container. It intentionally does not replace lint, typecheck, unit/API/e2e tests, or full `alembic upgrade head`; it does not start Postgres, check `/` or business APIs, use Trivy/SBOM/dive/Testcontainers/compose, or push an image. It is not part of local `check`/`check:pre-push` because the devcontainer has no Docker daemon.

The `image` workflow uses native GitHub `paths-ignore` for changes that cannot affect the image (documentation, agent materials, examples, devcontainer, dev configs, dev Docker/Compose files, skill lockfile and release-please config, and markdown). Because native `paths-ignore` skips the workflow entirely for those changes, making `image` a required status check would leave docs-only PRs waiting indefinitely; do not make it required without a separate always-run gate. `.github/workflows/image.yml` and `scripts/check-production-image.sh` are the source of truth for triggers, commands, and check logic; `Dockerfile` and `.dockerignore` are the source of truth for build composition.

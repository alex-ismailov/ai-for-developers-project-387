# syntax=docker/dockerfile:1

FROM ghcr.io/jdx/mise:2026.10.4-debian@sha256:2fb7fa9a4120333531a8a70296d4ea152ffd3e7658dcf29ac75774a7d78dec24 AS builder

WORKDIR /app

ENV MISE_NO_HOOKS=1 \
    MISE_ENABLE_TOOLS=node,python,uv,pnpm \
    MISE_AUTO_INSTALL=0 \
    UV_PYTHON_DOWNLOADS=never \
    PYTHONDONTWRITEBYTECODE=1 \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_API_BASE_URL=same-origin

COPY mise.toml mise.lock ./
RUN mise trust --yes && mise install --locked node python uv pnpm

# Keep the toolchains at neutral paths shared with the runtime instead of
# referencing mise's install directory from the production virtualenv.
RUN set -eux; \
    python_dir="$(mise where python)"; \
    node_dir="$(mise where node)"; \
    test -n "$python_dir"; \
    test -n "$node_dir"; \
    mkdir -p /opt/python /opt/node; \
    cp -a "$python_dir" /opt/python/3.15.2; \
    cp -a "$node_dir" /opt/node/24.22.3; \
    chown -R root:root /opt/python/3.15.2 /opt/node/24.22.3; \
    chmod -R a+rX /opt/python/3.15.2 /opt/node/24.22.3; \
    test -x /opt/python/3.15.2/bin/python; \
    test -x /opt/node/24.22.3/bin/node

ENV PATH="/opt/python/3.15.2/bin:/opt/node/24.22.3/bin:${PATH}" \
    UV_PYTHON=/opt/python/3.15.2/bin/python

COPY apps/api/pyproject.toml apps/api/uv.lock apps/api/
COPY apps/web/package.json apps/web/pnpm-lock.yaml apps/web/pnpm-workspace.yaml apps/web/
COPY apps/web/patches apps/web/patches

# fastapi's standard extra installs httpx for TestClient; the server does not
# use it and the production-image contract forbids it as a dev package.
RUN set -eux; \
    uv_bin="$(mise which uv)"; \
    pnpm_bin="$(mise which pnpm)"; \
    test -x "$uv_bin"; \
    test -x "$pnpm_bin"; \
    "$uv_bin" sync --project apps/api --locked --no-dev \
      --python /opt/python/3.15.2/bin/python; \
    "$uv_bin" pip uninstall --python /app/apps/api/.venv/bin/python httpx; \
    test "$(readlink -f /app/apps/api/.venv/bin/python)" = "/opt/python/3.15.2/bin/python3.15"; \
    grep -q '^home = /opt/python/3.15.2/bin$' /app/apps/api/.venv/pyvenv.cfg; \
    PATH="/opt/node/24.22.3/bin:$PATH" "$pnpm_bin" install --frozen-lockfile --dir apps/web

COPY apps/api/alembic.ini apps/api/
COPY apps/api/app apps/api/app
COPY apps/api/migrations apps/api/migrations

# The allowlist keeps dev-only web files out; copying the directory also
# handles the optional apps/web/public tree without a conditional COPY.
COPY apps/web/ apps/web/

RUN set -eux; \
    pnpm_bin="$(mise which pnpm)"; \
    PATH="/opt/node/24.22.3/bin:$PATH" "$pnpm_bin" --dir apps/web exec next build; \
    /opt/node/24.22.3/bin/node apps/web/scripts/prepare-standalone.mjs

FROM debian:trixie-slim@sha256:353279db7fe205451ab3aaf24621c31ce51c344b72fc8a1e9e8003dc03833747 AS runtime

WORKDIR /app

RUN set -eux; \
    export DEBIAN_FRONTEND=noninteractive; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
        bash \
        ca-certificates \
        libatomic1 \
        libssl3t64 \
        libstdc++6 \
        tini \
        zlib1g; \
    rm -rf /var/lib/apt/lists/*; \
    groupadd --gid 1000 app; \
    useradd --uid 1000 --gid app --create-home --shell /bin/bash app; \
    mkdir -p /app /home/app/.cache; \
    chown -R app:app /app /home/app

COPY --from=builder /opt/python/3.15.2 /opt/python/3.15.2
COPY --from=builder /opt/node/24.22.3 /opt/node/24.22.3

# Node's bundled package managers and corepack shims are build-only tooling.
RUN rm -rf \
        /opt/node/24.22.3/bin/corepack \
        /opt/node/24.22.3/bin/npm \
        /opt/node/24.22.3/bin/npx \
        /opt/node/24.22.3/lib/node_modules/corepack \
        /opt/node/24.22.3/lib/node_modules/npm

COPY --from=builder --chown=app:app /app/apps/api/.venv /app/apps/api/.venv
COPY --from=builder --chown=app:app /app/apps/api/app /app/apps/api/app
COPY --from=builder --chown=app:app /app/apps/api/migrations /app/apps/api/migrations
COPY --from=builder --chown=app:app /app/apps/api/alembic.ini /app/apps/api/alembic.ini
COPY --from=builder --chown=app:app /app/apps/web/.next/standalone/ /app/apps/web/
COPY --chown=app:app scripts/docker-entrypoint.sh /app/scripts/docker-entrypoint.sh
RUN chmod 0755 /app/scripts/docker-entrypoint.sh \
 && chown -R app:app /app

ENV HOME=/home/app \
    PATH="/opt/python/3.15.2/bin:/opt/node/24.22.3/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    API_BASE_URL=http://127.0.0.1:8000 \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    XDG_CACHE_HOME=/home/app/.cache

EXPOSE 3000

USER app

ENTRYPOINT ["/usr/bin/tini", "-g", "--"]
CMD ["/app/scripts/docker-entrypoint.sh"]

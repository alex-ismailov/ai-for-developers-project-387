FROM ghcr.io/jdx/mise:2026.10.4-debian

WORKDIR /app

ENV MISE_NO_HOOKS=1 \
    MISE_ENABLE_TOOLS=node,python,uv,pnpm \
    MISE_AUTO_INSTALL=0

COPY mise.toml mise.lock ./
RUN mise trust --yes && mise install --locked node python uv pnpm

COPY apps/api/pyproject.toml apps/api/uv.lock apps/api/
COPY apps/web/package.json apps/web/pnpm-lock.yaml apps/web/pnpm-workspace.yaml apps/web/
COPY apps/web/patches apps/web/patches
RUN mise exec python uv -- uv sync --project apps/api --locked --no-dev \
 && mise exec node pnpm -- pnpm install --frozen-lockfile --dir apps/web

COPY . .
ENV NEXT_PUBLIC_API_BASE_URL=same-origin \
    API_BASE_URL=http://127.0.0.1:8000 \
    NEXT_TELEMETRY_DISABLED=1
RUN mise exec node pnpm -- pnpm --dir apps/web build \
 && chmod +x scripts/docker-entrypoint.sh

ENV PORT=3000
EXPOSE 3000
CMD ["mise", "exec", "node", "--", "./scripts/docker-entrypoint.sh"]

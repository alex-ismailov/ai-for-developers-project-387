import { defineConfig } from '@playwright/test';

// Separate ports from `web:dev`/`api:dev` (3000/8000) so e2e can run
// alongside them without clashing, and a separate `calendar_e2e` database so
// it never touches dev/test data.
const WEB_PORT = 3010;
const API_PORT = 8010;
const NEXT_DIST_DIR = '.next-e2e';
const API_BASE_URL = `http://127.0.0.1:${API_PORT}`;

const BASE_DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql+psycopg://postgres:postgres@calendar-db:5432/calendar_dev';

const e2eDatabaseUrl = (() => {
  const url = new URL(BASE_DATABASE_URL);
  url.pathname = '/calendar_e2e';
  return url.toString();
})();

// Deterministic time/zone for the slot-selection e2e: the API's clock is pinned
// via NOW_OVERRIDE (spec #12's time seam) and the guest's browser timezone via
// `use.timezoneId`, so local-time rendering can be asserted a priori.
const NOW_OVERRIDE = '2026-03-31T00:00:00Z';
const GUEST_TIME_ZONE = 'Australia/Brisbane'; // UTC+10, no DST

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    timezoneId: GUEST_TIME_ZONE,
    // CI's separated browser job enables traces so every run, including a
    // passing one, produces trace artifacts next to the Playwright results.
    trace: process.env.PLAYWRIGHT_TRACE === 'on' ? 'on' : 'off',
  },
  webServer: [
    {
      command:
        'cd ../api && sh -c "./scripts/ensure-database.sh && uv run alembic upgrade head && uv run python -m app.seed_cli && uv run fastapi run --port ' +
        API_PORT +
        '"',
      url: `${API_BASE_URL}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        DATABASE_URL: e2eDatabaseUrl,
        NOW_OVERRIDE,
      },
    },
    {
      command: `pnpm build && exec node ${NEXT_DIST_DIR}/standalone/server.js`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
      timeout: 120_000,
      env: {
        API_BASE_URL,
        HOSTNAME: '127.0.0.1',
        NODE_ENV: 'production',
        PORT: String(WEB_PORT),
        // The confirm page validates the `[start]` URL server-side; pin its
        // clock to the same instant as the API and the browser clock so the
        // pinned 2026-03-31 slot is not rejected as "past".
        NOW_OVERRIDE,
        // Inline the browser-visible API URL at build time so the client-side
        // availability fetch targets the e2e API (it runs in the guest's
        // browser, not on the Next.js server).
        NEXT_PUBLIC_API_BASE_URL: API_BASE_URL,
        // Separate build output from `web:smoke`'s `.next/`, which can run
        // concurrently as part of `mise run check`.
        NEXT_DIST_DIR,
      },
    },
  ],
});

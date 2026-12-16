import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    // Playwright owns ./e2e (see playwright.config.ts) — keep it out of Vitest's run.
    exclude: ['**/node_modules/**', './e2e/**'],
  },
});

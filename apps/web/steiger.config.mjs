import fsd from '@feature-sliced/steiger-plugin';
import { defineConfig } from 'steiger';

export default defineConfig([
  ...fsd.configs.recommended,
  {
    ignores: ['**/*.stories.tsx', '**/*.test.*', '**/__tests__/**'],
  },
  {
    rules: {
      'fsd/import-locality': 'error',
      // Next.js: FSD layers are intentionally `_app` / `_pages`
      // https://feature-sliced.design/docs/guides/tech/with-nextjs
      'fsd/typo-in-layer-name': 'off',
      'fsd/insignificant-slice': 'off',
    },
  },
]);

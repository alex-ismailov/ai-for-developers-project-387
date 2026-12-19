import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/shared/i18n/request.ts');

const nextConfig: NextConfig = {
  // Production and tests run the emitted standalone server directly; the build
  // script copies static assets into the standalone directory.
  output: 'standalone',
  // `mise run check` runs `web:smoke` and `web:e2e` concurrently; both run
  // `next build`. A separate dist dir keeps their builds from locking the
  // same `.next/` directory.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: 'http://127.0.0.1:8000/api/v1/:path*' },
      { source: '/health', destination: 'http://127.0.0.1:8000/health' },
    ];
  },
};

export default withNextIntl(nextConfig);

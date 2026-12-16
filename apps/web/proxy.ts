import createMiddleware from 'next-intl/middleware';
import { NextRequest } from 'next/server';

import { routing } from './src/shared/i18n/routing';

const handleI18nRouting = createMiddleware(routing);

const proxy = (request: NextRequest) => {
  return handleI18nRouting(request);
};

export default proxy;

export const config = {
  matcher: '/((?!api|health|trpc|_next|_vercel|opengraph-image|.*\\..*).*)',
};

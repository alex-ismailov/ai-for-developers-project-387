import { createNavigation } from 'next-intl/navigation';

import { routing } from './routing';

export const {
  Link: IntlLink,
  redirect: intlRedirect,
  usePathname,
  useRouter,
  getPathname,
} = createNavigation(routing);

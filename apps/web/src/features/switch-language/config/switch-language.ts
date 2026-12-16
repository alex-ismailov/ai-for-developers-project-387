import { ES, US, type FlagComponent } from 'country-flag-icons/react/3x2';

import { routing } from '@/shared/i18n';

export const LANGUAGE_SWITCHER_POPOVER_ID = 'language-switcher-popover';
export const LANGUAGE_SWITCHER_ANCHOR_NAME = '--anchor-language-switcher';

export const FLAG_COMPONENTS = { en: US, es: ES } satisfies Record<(typeof routing.locales)[number], FlagComponent>;

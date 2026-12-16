import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import * as rootParams from 'next/root-params';

import { en } from './en';
import { es } from './es';
import { routing } from './routing';

const catalogs = { en, es } as const;

export default getRequestConfig(async ({ locale }) => {
  let resolvedLocale = locale;

  if (!resolvedLocale) {
    const paramValue = await rootParams.locale();
    resolvedLocale = hasLocale(routing.locales, paramValue) ? paramValue : routing.defaultLocale;
  }

  return {
    locale: resolvedLocale,
    messages: catalogs[resolvedLocale],
  };
});

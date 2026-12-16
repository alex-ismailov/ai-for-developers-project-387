'use client';

import { useLocale, useTranslations } from 'next-intl';

import { formatLocalTime, formatLocalTimeRange, formatTimeZoneOffset } from './format';

/**
 * Shared localized time-range formatting for the guest booking flow:
 * `HH:mm–HH:mm` and `HH:mm–HH:mm (GMT±X)`, with the exact template in the
 * `shared.timeRange` en/es catalog.
 */
export const useTimeRangeFormatter = (timeZone: string) => {
  const locale = useLocale();
  const t = useTranslations('shared.timeRange');

  return {
    formatRange: (start: Date | string, end: Date | string) => formatLocalTimeRange(start, end, locale, timeZone),
    formatRangeWithOffset: (start: Date | string, end: Date | string) =>
      t('withOffset', {
        start: formatLocalTime(start, locale, timeZone),
        end: formatLocalTime(end, locale, timeZone),
        offset: formatTimeZoneOffset(start, timeZone, locale),
      }),
  };
};

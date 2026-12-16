import { describe, expect, it } from 'vitest';

import { bookings as bookingsEn } from '@/shared/i18n/en/pages/admin/bookings';
import { book as bookEn } from '@/shared/i18n/en/pages/book';
import { bookConfirm as bookConfirmEn } from '@/shared/i18n/en/pages/book-confirm';
import { bookSlot as bookSlotEn } from '@/shared/i18n/en/pages/book-slot';
import { bookings as bookingsEs } from '@/shared/i18n/es/pages/admin/bookings';
import { book as bookEs } from '@/shared/i18n/es/pages/book';
import { bookConfirm as bookConfirmEs } from '@/shared/i18n/es/pages/book-confirm';
import { bookSlot as bookSlotEs } from '@/shared/i18n/es/pages/book-slot';

describe('duration badge', () => {
  it('keeps the English abbreviation and translates the Spanish badge', () => {
    expect(bookEn.durationMinutes).toBe('{minutes} min');
    expect(bookSlotEn.durationMinutes).toBe('{minutes} min');
    expect(bookConfirmEn.durationMinutes).toBe('{minutes} min');
    expect(bookingsEn.durationMinutes).toBe('{minutes} min');

    expect(bookEs.durationMinutes).toBe('{minutes} minutos');
    expect(bookSlotEs.durationMinutes).toBe('{minutes} minutos');
    expect(bookConfirmEs.durationMinutes).toBe('{minutes} minutos');
    expect(bookingsEs.durationMinutes).toBe('{minutes} minutos');
  });
});

import { startOfLocalDay } from '../dates';

// Mirrors the API's authoritative rules (spec #12, "Модель слотов и окно
// записи", shifted by #26): a strict UTC `…Z` instant, strictly-future
// semantics, the 14-day UTC booking window and the 13:00-22:00 UTC working
// day (09:00-18:00 America/La_Paz). The frontend check is UX only — the
// server remains the authority — but it keeps the confirm form from opening
// on a bogus `[start]` URL.
export const BOOKING_WINDOW_DAYS = 14;
export const WORKING_HOURS_START_HOUR = 13;
export const WORKING_HOURS_END_HOUR = 22;

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// An ISO 8601 instant with the literal `Z` suffix; `+00:00` and other offsets
// are rejected so only the API's canonical form is accepted.
const STRICT_UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;

export type BookingStartIssue = 'invalid' | 'past' | 'outside-window' | 'outside-hours' | 'off-step' | 'not-offered';

export type BookingStartValidation = { valid: true; start: Date } | { valid: false; reason: BookingStartIssue };

/**
 * Next.js hands route params over percent-encoded (`2026-03-31T09%3A00%3A00Z`),
 * even when the URL used literal colons, so decode once before parsing/using
 * the start. Malformed escapes are rejected instead of throwing.
 */
export const decodeStartParam = (value: string): string | null => {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
};

export const parseStrictUtcInstant = (value: string): Date | null => {
  if (!STRICT_UTC_INSTANT.test(value)) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  // `Date` normalizes impossible days (e.g. Feb 30), so round-trip the date
  // part to reject them instead of silently booking a different day.
  if (date.toISOString().slice(0, 19) !== value.slice(0, 19)) {
    return null;
  }
  return date;
};

export const startOfUtcDay = (date: Date): Date =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

export const bookingWindow = (now: Date): { start: Date; end: Date } => {
  const start = startOfUtcDay(now);
  return { start, end: new Date(start.getTime() + BOOKING_WINDOW_DAYS * DAY_MS) };
};

/**
 * The local calendar days selectable for the UTC booking window: the first
 * local day containing the window start through the last local day containing
 * any part of the window. `DayPicker` only needs inclusive first/last bounds.
 */
export const getCalendarWindow = (now: Date, timeZone: string): { firstDay: Date; lastDay: Date } => {
  const { start, end } = bookingWindow(now);
  return {
    firstDay: startOfLocalDay(start, timeZone),
    lastDay: startOfLocalDay(new Date(end.getTime() - 1), timeZone),
  };
};

export interface ValidateBookingStartInput {
  start: string;
  durationMinutes: number;
  now: Date;
  /**
   * Free starts returned by `GET /availability` for the start's UTC day. When
   * present, membership is the authoritative on-step check (the grid shifts
   * after existing bookings); otherwise the empty-day grid is checked.
   */
  offeredStarts?: readonly string[];
}

export const validateBookingStart = ({
  start,
  durationMinutes,
  now,
  offeredStarts,
}: ValidateBookingStartInput): BookingStartValidation => {
  const parsed = parseStrictUtcInstant(start);
  if (!parsed) {
    return { valid: false, reason: 'invalid' };
  }

  if (parsed.getTime() < now.getTime()) {
    return { valid: false, reason: 'past' };
  }

  const { start: windowStart, end: windowEnd } = bookingWindow(now);
  if (parsed.getTime() < windowStart.getTime() || parsed.getTime() >= windowEnd.getTime()) {
    return { valid: false, reason: 'outside-window' };
  }

  const dayStart = startOfUtcDay(parsed);
  const workStart = new Date(dayStart.getTime() + WORKING_HOURS_START_HOUR * HOUR_MS);
  const workEnd = new Date(dayStart.getTime() + WORKING_HOURS_END_HOUR * HOUR_MS);
  const end = new Date(parsed.getTime() + durationMinutes * MINUTE_MS);
  if (parsed.getTime() < workStart.getTime() || end.getTime() > workEnd.getTime()) {
    return { valid: false, reason: 'outside-hours' };
  }

  if (offeredStarts) {
    const offered = offeredStarts.some(offeredStart => {
      const offeredDate = parseStrictUtcInstant(offeredStart);
      return offeredDate?.getTime() === parsed.getTime();
    });
    if (!offered) {
      return { valid: false, reason: 'not-offered' };
    }
  } else {
    const step = durationMinutes * MINUTE_MS;
    if ((parsed.getTime() - workStart.getTime()) % step !== 0) {
      return { valid: false, reason: 'off-step' };
    }
  }

  return { valid: true, start: parsed };
};

import { describe, expect, it } from 'vitest';

import { decodeStartParam, getCalendarWindow, validateBookingStart } from '../validate-start';

const NOW = new Date('2026-03-31T00:00:00Z');

describe('decodeStartParam', () => {
  it('decodes the percent-encoded route param Next.js provides', () => {
    expect(decodeStartParam('2026-03-31T09%3A00%3A00Z')).toBe('2026-03-31T09:00:00Z');
  });

  it('rejects malformed percent escapes instead of throwing', () => {
    expect(decodeStartParam('%E0%A4%A')).toBeNull();
  });
});

describe('validateBookingStart', () => {
  it('accepts a strict UTC start inside the window, working hours and step', () => {
    expect(validateBookingStart({ start: '2026-03-31T13:00:00Z', durationMinutes: 30, now: NOW })).toEqual({
      valid: true,
      start: new Date('2026-03-31T13:00:00Z'),
    });
  });

  it('rejects a start that is not strict UTC', () => {
    expect(validateBookingStart({ start: '2026-03-31T09:00:00+03:00', durationMinutes: 30, now: NOW })).toEqual({
      valid: false,
      reason: 'invalid',
    });
    expect(validateBookingStart({ start: 'not-a-date', durationMinutes: 30, now: NOW })).toEqual({
      valid: false,
      reason: 'invalid',
    });
  });

  it('rejects an impossible calendar date', () => {
    expect(validateBookingStart({ start: '2026-02-30T09:00:00Z', durationMinutes: 30, now: NOW })).toEqual({
      valid: false,
      reason: 'invalid',
    });
  });

  it('rejects a start in the past', () => {
    expect(
      validateBookingStart({
        start: '2026-03-31T13:00:00Z',
        durationMinutes: 30,
        now: new Date('2026-03-31T13:10:00Z'),
      })
    ).toEqual({ valid: false, reason: 'past' });
  });

  it('rejects a start outside the 14-day UTC booking window', () => {
    expect(validateBookingStart({ start: '2026-04-14T13:00:00Z', durationMinutes: 30, now: NOW })).toEqual({
      valid: false,
      reason: 'outside-window',
    });
    expect(validateBookingStart({ start: '2026-04-13T13:00:00Z', durationMinutes: 30, now: NOW })).toEqual({
      valid: true,
      start: new Date('2026-04-13T13:00:00Z'),
    });
  });

  it('rejects a slot that is not fully inside 13:00-22:00 UTC', () => {
    expect(validateBookingStart({ start: '2026-03-31T12:00:00Z', durationMinutes: 30, now: NOW })).toEqual({
      valid: false,
      reason: 'outside-hours',
    });
    expect(validateBookingStart({ start: '2026-03-31T21:30:00Z', durationMinutes: 30, now: NOW })).toEqual({
      valid: true,
      start: new Date('2026-03-31T21:30:00Z'),
    });
    expect(validateBookingStart({ start: '2026-03-31T21:45:00Z', durationMinutes: 30, now: NOW })).toEqual({
      valid: false,
      reason: 'outside-hours',
    });
  });

  it('rejects an off-step start on an empty grid', () => {
    expect(validateBookingStart({ start: '2026-03-31T13:15:00Z', durationMinutes: 30, now: NOW })).toEqual({
      valid: false,
      reason: 'off-step',
    });
  });

  it('uses the offered starts when provided, so a shifted-but-valid slot passes', () => {
    // After a 13:00-13:15 UTC booking the 30-min grid starts at 13:15, which is
    // off the empty-day grid but is offered by the API.
    expect(
      validateBookingStart({
        start: '2026-03-31T13:15:00Z',
        durationMinutes: 30,
        now: NOW,
        offeredStarts: ['2026-03-31T13:15:00Z'],
      })
    ).toEqual({ valid: true, start: new Date('2026-03-31T13:15:00Z') });
  });

  it('rejects a start the API does not offer', () => {
    expect(
      validateBookingStart({
        start: '2026-03-31T14:00:00Z',
        durationMinutes: 30,
        now: NOW,
        offeredStarts: ['2026-03-31T13:00:00Z'],
      })
    ).toEqual({ valid: false, reason: 'not-offered' });
  });
});

describe('getCalendarWindow', () => {
  it('covers the local days that intersect the UTC 14-day window', () => {
    // UTC+10: the window starts at 10:00 local on Mar 31 and ends at 10:00
    // local on Apr 14, so local days Mar 31 .. Apr 14 are selectable.
    expect(getCalendarWindow(NOW, 'Australia/Brisbane')).toEqual({
      firstDay: new Date('2026-03-30T14:00:00Z'),
      lastDay: new Date('2026-04-13T14:00:00Z'),
    });
  });

  it('does not include the UTC end day when the guest is in UTC', () => {
    expect(getCalendarWindow(NOW, 'UTC')).toEqual({
      firstDay: new Date('2026-03-31T00:00:00Z'),
      lastDay: new Date('2026-04-13T00:00:00Z'),
    });
  });
});

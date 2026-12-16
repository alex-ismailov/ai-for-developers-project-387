import { describe, expect, it } from 'vitest';

import { FALLBACK_ERROR, isApiError, toApiError } from '../index';

describe('API error body runtime validation', () => {
  it('accepts a full string code/message body, including forward-compatible codes', () => {
    const body = { code: 'SLOT_TAKEN', message: 'The requested slot is already taken.' };
    const futureBody = { code: 'FUTURE_CODE', message: 'Not known yet.' };

    expect(isApiError(body)).toBe(true);
    expect(toApiError(body)).toBe(body);
    expect(isApiError(futureBody)).toBe(true);
  });

  it.each([
    null,
    undefined,
    'error',
    {},
    { code: 'SLOT_TAKEN' },
    { message: 'The requested slot is already taken.' },
    { code: 409, message: 'The requested slot is already taken.' },
    { code: 'SLOT_TAKEN', message: null },
    [],
  ])('falls back for malformed body %j', malformed => {
    expect(isApiError(malformed)).toBe(false);
    expect(toApiError(malformed)).toBe(FALLBACK_ERROR);
  });
});

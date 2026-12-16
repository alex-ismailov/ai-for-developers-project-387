import { describe, expect, it } from 'vitest';

import { validation as validationEn } from '../../../i18n/en/shared/validation';
import { isKnownApiErrorCode } from '../index';

const knownCodes = Object.keys(validationEn.api).filter(code => code !== 'unknown');

describe('known API error codes', () => {
  it('derives the runtime set from the contract-backed en catalog', () => {
    expect(knownCodes.length).toBeGreaterThan(0);
    expect(validationEn.api.unknown).toBeTruthy();
  });

  it.each(knownCodes)('recognizes %s', code => {
    expect(isKnownApiErrorCode(code)).toBe(true);
  });

  it.each(['unknown', 'FUTURE_CODE', ''])('rejects %s so the caller falls back to unknown copy', code => {
    expect(isKnownApiErrorCode(code)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';

import { formatLocalDate } from '../format';

// America/La_Paz is UTC−4 year-round. These wall times are the known reading
// of the UTC working-window bounds, not a value recomputed by the formatter.
describe('a guest in America/La_Paz', () => {
  it('sees the 13:00 and 22:00 UTC working-window bounds as 09:00 and 18:00 local time', () => {
    expect(formatLocalDate('2026-03-31T13:00:00Z', 'HH:mm', 'en', 'America/La_Paz')).toBe('09:00');
    expect(formatLocalDate('2026-03-31T22:00:00Z', 'HH:mm', 'en', 'America/La_Paz')).toBe('18:00');
  });
});

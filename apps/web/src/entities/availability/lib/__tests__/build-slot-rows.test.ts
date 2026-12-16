import { describe, expect, it } from 'vitest';

import { buildSlotRows } from '../build-slot-rows';

describe('buildSlotRows', () => {
  it('turns free starts into rows of the type duration, sorted by start', () => {
    const rows = buildSlotRows({
      starts: ['2026-03-31T09:30:00Z', '2026-03-31T09:00:00Z'],
      occupied: [],
      durationMinutes: 30,
    });

    expect(rows).toEqual([
      { start: '2026-03-31T09:00:00Z', end: '2026-03-31T09:30:00Z', status: 'free' },
      { start: '2026-03-31T09:30:00Z', end: '2026-03-31T10:00:00Z', status: 'free' },
    ]);
  });

  it('merges occupied intervals in, each kept as its own length, sorted by start', () => {
    const rows = buildSlotRows({
      starts: ['2026-03-31T09:15:00Z'],
      occupied: [{ start: '2026-03-31T09:00:00Z', end: '2026-03-31T09:15:00Z' }],
      durationMinutes: 15,
    });

    expect(rows).toEqual([
      { start: '2026-03-31T09:00:00Z', end: '2026-03-31T09:15:00Z', status: 'occupied' },
      { start: '2026-03-31T09:15:00Z', end: '2026-03-31T09:30:00Z', status: 'free' },
    ]);
  });

  it('returns an empty list when there are no starts or occupied intervals', () => {
    expect(buildSlotRows({ starts: [], occupied: [], durationMinutes: 15 })).toEqual([]);
  });
});

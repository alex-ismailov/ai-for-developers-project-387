import { describe, expect, it, vi } from 'vitest';

const { getAvailability } = vi.hoisted(() => ({
  getAvailability: vi.fn(),
}));

vi.mock('@/shared/api', () => ({ getAvailability }));

import { fetchAvailability } from '../fetch-availability';

describe('fetchAvailability', () => {
  it('forwards the UTC range and event type id and returns the payload', async () => {
    const payload = { starts: ['2026-03-31T09:00:00Z'], occupied: [] };
    getAvailability.mockResolvedValueOnce({ data: payload, error: null });

    await expect(
      fetchAvailability({ eventTypeId: '1', from: '2026-03-30T00:00:00Z', to: '2026-03-31T00:00:00Z' })
    ).resolves.toEqual(payload);

    expect(getAvailability).toHaveBeenCalledWith(
      expect.objectContaining({
        query: { eventTypeId: '1', from: '2026-03-30T00:00:00Z', to: '2026-03-31T00:00:00Z' },
      })
    );
  });

  it('throws when the API call fails', async () => {
    getAvailability.mockResolvedValueOnce({ data: null, error: new Error('boom') });

    await expect(fetchAvailability({ eventTypeId: '1', from: 'a', to: 'b' })).rejects.toThrow(
      'Failed to fetch availability'
    );
  });
});

import { getAvailability } from '@/shared/api';
import type { Availability } from '@/shared/api';
import { getApiBaseUrl } from '@/shared/lib/api-client';

export interface FetchAvailabilityParams {
  eventTypeId: string;
  from: string;
  to: string;
}

export const fetchAvailability = async ({ eventTypeId, from, to }: FetchAvailabilityParams): Promise<Availability> => {
  const { data, error } = await getAvailability({
    baseUrl: getApiBaseUrl(),
    query: { eventTypeId, from, to },
  });

  if (error || !data) {
    throw new Error('Failed to fetch availability');
  }

  return data;
};

import 'server-only';
import { listEventTypes } from '@/shared/api';
import type { EventType } from '@/shared/api';
import { getServerApiBaseUrl } from '@/shared/lib/api-client';

export const fetchEventTypes = async (): Promise<EventType[]> => {
  const { data, error } = await listEventTypes({ baseUrl: getServerApiBaseUrl() });

  if (error || !data) {
    throw new Error('Failed to fetch event types');
  }

  return data;
};

import 'server-only';
import { listBookings } from '@/shared/api';
import type { BookingWithEventType } from '@/shared/api';
import { getServerApiBaseUrl } from '@/shared/lib/api-client';

export const fetchUpcomingBookings = async (): Promise<BookingWithEventType[]> => {
  const { data, error } = await listBookings({ baseUrl: getServerApiBaseUrl() });

  if (error || !data) {
    throw new Error('Failed to fetch upcoming bookings');
  }

  return data;
};

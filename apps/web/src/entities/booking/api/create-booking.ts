import { createBooking as createBookingSdk } from '@/shared/api';
import type { Booking, BookingWritable } from '@/shared/api';
import {
  FALLBACK_ERROR,
  getClientApiBaseUrl,
  toApiError,
  type ApiError,
  type ApiResult,
} from '@/shared/lib/api-client';

export type CreateBookingError = ApiError;

export type CreateBookingResult = ApiResult<Booking>;

export const createBooking = async (input: BookingWritable): Promise<CreateBookingResult> => {
  const { data, error } = await createBookingSdk({ baseUrl: getClientApiBaseUrl(), body: input });

  if (error) {
    return { error: toApiError(error) };
  }

  if (!data) {
    return { error: FALLBACK_ERROR };
  }

  return { data };
};

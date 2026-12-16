'use server';

import { revalidatePath } from 'next/cache';

import { createEventType as createEventTypeSdk } from '@/shared/api';
import type { EventType, EventTypeWritable } from '@/shared/api';
import {
  FALLBACK_ERROR,
  getServerApiBaseUrl,
  toApiError,
  type ApiError,
  type ApiResult,
} from '@/shared/lib/api-client';

export type CreateEventTypeError = ApiError;

export type CreateEventTypeResult = ApiResult<EventType>;

export const createEventType = async (input: EventTypeWritable): Promise<CreateEventTypeResult> => {
  const { data, error } = await createEventTypeSdk({ baseUrl: getServerApiBaseUrl(), body: input });

  if (error) {
    return { error: toApiError(error) };
  }

  if (!data) {
    return { error: FALLBACK_ERROR };
  }

  // The catalog (`/book`) reads event types server-side on every request; this
  // just makes sure Next's caches don't serve a stale list after creation.
  // `'layout'` (rather than a locale-specific path) invalidates `/en/book`
  // and `/es/book` alike.
  revalidatePath('/', 'layout');

  return { data };
};

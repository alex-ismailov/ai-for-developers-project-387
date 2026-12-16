import { z } from 'zod';

// Mirrors the backend's authoritative rule (`apps/api/app/models/event_type.py`):
// a title is at most 100 characters, a description at most 500, and a duration
// fits a working day (13:00-22:00 UTC, 09:00-18:00 America/La_Paz) stepped by
// 15 minutes. Invalid input is caught client-side before the request is sent.
export const MAX_DURATION_MINUTES = 540;
export const DURATION_STEP_MINUTES = 15;
export const MAX_TITLE_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 500;

export const DURATION_MINUTE_OPTIONS = Array.from(
  { length: MAX_DURATION_MINUTES / DURATION_STEP_MINUTES },
  (_, index) => DURATION_STEP_MINUTES * (index + 1)
);

export type ValidationMessages = {
  titleRequired: string;
  titleMax: string;
  descriptionMax: string;
  durationStep: string;
  durationRange: string;
};

export const createEventTypeSchema = (messages: ValidationMessages) =>
  z.object({
    title: z.string().max(MAX_TITLE_LENGTH, messages.titleMax).trim().min(1, messages.titleRequired),
    description: z.string().max(MAX_DESCRIPTION_LENGTH, messages.descriptionMax),
    durationMinutes: z.coerce
      .number<number>()
      .int()
      .refine(value => value > 0 && value <= MAX_DURATION_MINUTES, messages.durationRange)
      .refine(value => value % DURATION_STEP_MINUTES === 0, messages.durationStep),
  });

export type CreateEventTypeFormValues = z.infer<ReturnType<typeof createEventTypeSchema>>;

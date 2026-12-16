import type { ErrorCode } from '../../../api';

export const validation = {
  api: {
    // Keyed by the generated `ErrorCode` union (spec #12, "Ошибки": `{code,
    // message}`, "фронт маппит code → текст en/es"). The `unknown` key is the
    // fallback for codes not yet in the contract.
    INVALID_FIELD: 'One of the fields is invalid.',
    INVALID_JSON: 'The request could not be processed.',
    SLOT_TAKEN: 'This time has already been booked. Please choose another slot.',
    EVENT_TYPE_NOT_FOUND: 'This meeting type no longer exists.',
    START_IN_PAST: 'This time is in the past. Please choose a future slot.',
    START_OUTSIDE_WINDOW: 'This date is outside the booking window.',
    START_OUTSIDE_HOURS: 'This time is outside working hours.',
    START_OFF_STEP: 'This time is not available for this meeting type.',
    INTERNAL_ERROR: 'Something went wrong. Please try again.',
    unknown: 'Something went wrong. Please try again.',
  } satisfies Record<ErrorCode | 'unknown', string>,
};

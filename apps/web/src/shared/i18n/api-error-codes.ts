import type { ErrorCode } from '../api';
import { validation as enValidation } from './en/shared/validation';

// The en `shared.validation.api` catalog is type-checked against the generated
// `ErrorCode` union (`satisfies Record<ErrorCode | 'unknown', string>`), so its
// non-fallback keys are the runtime set of known codes. The bridge lives with
// the catalog it derives from; callers fall back to `unknown` for future codes.
const KNOWN_API_ERROR_CODES: ReadonlySet<string> = new Set(
  (Object.keys(enValidation.api) as Array<ErrorCode | 'unknown'>).filter(code => code !== 'unknown')
);

export const isKnownApiErrorCode = (code: string): code is ErrorCode => KNOWN_API_ERROR_CODES.has(code);

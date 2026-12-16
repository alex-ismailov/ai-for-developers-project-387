'use client';

import { useTranslations } from 'next-intl';

import type { ErrorCode } from '../../api';
import { isKnownApiErrorCode } from '../../i18n/api-error-codes';

export type KnownApiErrorCode = ErrorCode;

export { isKnownApiErrorCode };

export const useApiErrorMessage = (): ((code: string) => string) => {
  const t = useTranslations('shared.validation.api');
  return (code: string) => (isKnownApiErrorCode(code) ? t(code) : t('unknown'));
};

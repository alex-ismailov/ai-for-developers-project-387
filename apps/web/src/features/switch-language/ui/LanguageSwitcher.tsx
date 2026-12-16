'use client';

import { Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { routing, usePathname, useRouter } from '@/shared/i18n';
import { Dropdown } from '@/shared/ui/Dropdown';

import {
  FLAG_COMPONENTS,
  LANGUAGE_SWITCHER_ANCHOR_NAME,
  LANGUAGE_SWITCHER_POPOVER_ID,
} from '../config/switch-language';
import { LanguageOption } from './LanguageOption';

export const LanguageSwitcher = () => {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentLang = useLocale();
  const t = useTranslations('features.switchLanguage.ui');

  const CurrentFlag = FLAG_COMPONENTS[currentLang];

  const handleLanguageChange = (locale: (typeof routing.locales)[number]) => () => {
    const query = searchParams.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { locale });
  };

  return (
    <Dropdown
      id={LANGUAGE_SWITCHER_POPOVER_ID}
      label={
        <>
          <span className='sr-only'>{t('changeLanguage')}</span>
          <Globe aria-hidden className='size-4 md:hidden' />
          <CurrentFlag className='hidden size-auto h-4 md:block' />
        </>
      }
      name={LANGUAGE_SWITCHER_ANCHOR_NAME}
      disabled={!pathname}
      className='btn-ghost md:btn-soft'
      menuClassName='w-46'
      size='sm'
      triggerIconClassName='hidden md:inline-flex'
      options={routing.locales.map(locale => ({
        id: locale,
        node: (
          <LanguageOption
            name={t(`locales.${locale}`)}
            isSelected={currentLang === locale}
            locale={locale}
            onClick={handleLanguageChange(locale)}
          />
        ),
      }))}
    />
  );
};

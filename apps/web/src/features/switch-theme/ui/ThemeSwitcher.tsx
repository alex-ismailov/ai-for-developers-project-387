'use client';

import { Check, Palette } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/shared/lib/classnames';
import { useTheme } from '@/shared/theme';
import type { AppThemeSelection } from '@/shared/theme';
import { Dropdown } from '@/shared/ui/Dropdown';
import { Loading } from '@/shared/ui/Loading';

import { THEME_SWITCHER_ANCHOR_NAME, THEME_SWITCHER_POPOVER_ID } from '../config/switch-theme';

export const ThemeSwitcher = () => {
  const { setTheme, theme, themes } = useTheme();
  const t = useTranslations('features.switchTheme.ui');

  const options: AppThemeSelection[] = ['system', ...themes];

  return (
    <Dropdown
      id={THEME_SWITCHER_POPOVER_ID}
      label={
        <>
          {theme ? (
            <>
              <Palette aria-hidden className='size-4 md:hidden' />
              <span className='sr-only md:not-sr-only'>{t(`themes.${theme}`)}</span>
            </>
          ) : (
            <Loading size='xs' />
          )}
        </>
      }
      name={THEME_SWITCHER_ANCHOR_NAME}
      className='btn-ghost md:btn-soft'
      menuClassName='w-40'
      size='sm'
      triggerIconClassName='hidden md:inline-flex'
      options={options.map(option => ({
        id: option,
        node: (
          <button
            type='button'
            className={cn(
              'flex-x h-auto min-h-0 w-full justify-between gap-4 border-none font-normal',
              option === theme && 'menu-active'
            )}
            popoverTarget={THEME_SWITCHER_POPOVER_ID}
            popoverTargetAction='hide'
            onClick={() => setTheme(option)}
          >
            <span>{t(`themes.${option}`)}</span>
            {option === theme && <Check className='h-4 w-4' />}
          </button>
        ),
      }))}
    />
  );
};

import { Check } from 'lucide-react';

import { routing } from '@/shared/i18n';
import { cn } from '@/shared/lib/classnames';

import { FLAG_COMPONENTS, LANGUAGE_SWITCHER_POPOVER_ID } from '../config/switch-language';

type LanguageOptionProps = {
  locale: (typeof routing.locales)[number];
  name: string;
  isSelected: boolean;
  onClick: () => void;
};

export const LanguageOption = (props: LanguageOptionProps) => {
  const { name, isSelected, locale, onClick } = props;

  const FlagIcon = FLAG_COMPONENTS[locale];

  return (
    <button
      type='button'
      className={cn(
        'flex-x h-auto min-h-0 w-full justify-between gap-4 border-none font-normal',
        isSelected && 'menu-active'
      )}
      popoverTarget={LANGUAGE_SWITCHER_POPOVER_ID}
      popoverTargetAction='hide'
      onClick={onClick}
    >
      <span className='flex-x items-center gap-6'>
        <FlagIcon className='h-4 w-auto' />
        <span>{name}</span>
      </span>
      {isSelected && <Check className='h-4 w-4' />}
    </button>
  );
};

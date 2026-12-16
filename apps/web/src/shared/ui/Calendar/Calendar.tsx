'use client';

import { DayPicker, type DayPickerProps } from '@daypicker/react';
import { enUS, es } from '@daypicker/react/locale';

import './styles.css';
import { cva, type VariantProps } from 'class-variance-authority';
import { useLocale } from 'next-intl';

import { cn } from '../../lib/classnames';

const calendarVariants = cva('react-day-picker border border-base-content/60 dark:border-base-content/40', {
  variants: {
    size: {
      xs: 'rdp-calendar-size-xs',
      sm: 'rdp-calendar-size-sm',
      md: 'rdp-calendar-size-md',
      lg: 'rdp-calendar-size-lg',
      xl: 'rdp-calendar-size-xl',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

type CalendarProps = DayPickerProps & VariantProps<typeof calendarVariants>;

export const Calendar = (props: CalendarProps) => {
  const { className, size, ...dayPickerProps } = props;
  const appLocale = useLocale();

  return (
    <DayPicker
      {...dayPickerProps}
      className={cn(calendarVariants({ size }), className)}
      locale={appLocale === 'es' ? es : enUS}
      weekStartsOn={1}
    />
  );
};

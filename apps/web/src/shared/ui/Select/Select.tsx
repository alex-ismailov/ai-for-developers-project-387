'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

const selectVariants = cva('select', {
  variants: {
    color: {
      neutral: 'select-neutral',
      primary: 'select-primary',
      secondary: 'select-secondary',
      accent: 'select-accent',
      info: 'select-info',
      success: 'select-success',
      warning: 'select-warning',
      error: 'select-error',
    },
    variant: {
      default: '',
      ghost: 'select-ghost',
    },
    size: {
      xs: 'select-xs',
      sm: 'select-sm',
      md: 'select-md',
      lg: 'select-lg',
      xl: 'select-xl',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
  },
});

export interface SelectProps
  extends Omit<ComponentPropsWithoutRef<'select'>, 'color' | 'size'>, VariantProps<typeof selectVariants> {}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, color, size, variant, ...props }, ref) => {
    return <select ref={ref} className={selectVariants({ color, variant, size, className })} {...props} />;
  }
);

Select.displayName = 'Select';

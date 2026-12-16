'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, InputHTMLAttributes, ReactNode } from 'react';

const inputVariants = cva('input', {
  variants: {
    color: {
      neutral: 'input-neutral',
      primary: 'input-primary',
      secondary: 'input-secondary',
      accent: 'input-accent',
      info: 'input-info',
      success: 'input-success',
      warning: 'input-warning',
      error: 'input-error',
      ghost: 'input-ghost',
    },
    size: {
      xs: 'input-xs',
      sm: 'input-sm',
      md: 'input-md',
      lg: 'input-lg',
      xl: 'input-xl',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'color' | 'size'>, VariantProps<typeof inputVariants> {
  endSlot?: ReactNode;
  startSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>((props, ref) => {
  const { className, color, endSlot, size, startSlot, ...rest } = props;

  return (
    <label className={inputVariants({ color, size, className })}>
      {startSlot && startSlot}
      <input ref={ref} {...rest} />
      {endSlot && endSlot}
    </label>
  );
});

Input.displayName = 'Input';

'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

import { cn } from '../../lib/classnames';

const buttonVariants = cva('btn', {
  variants: {
    color: {
      neutral: 'btn-neutral',
      primary: 'btn-primary',
      secondary: 'btn-secondary',
      accent: 'btn-accent',
      info: 'btn-info',
      success: 'btn-success',
      warning: 'btn-warning',
      error: 'btn-error',
    },
    variant: {
      default: '',
      outline: 'btn-outline',
      dash: 'btn-dash',
      soft: 'btn-soft',
      ghost: 'btn-ghost',
      link: 'btn-link',
    },
    state: {
      default: '',
      active: 'btn-active',
      disabled: 'btn-disabled',
    },
    size: {
      xs: 'btn-xs',
      sm: 'btn-sm',
      md: 'btn-md',
      lg: 'btn-lg',
      xl: 'btn-xl',
    },
    shape: {
      default: '',
      wide: 'btn-wide',
      block: 'btn-block',
      square: 'btn-square',
      circle: 'btn-circle',
    },
  },
  defaultVariants: {
    variant: 'default',
    state: 'default',
    size: 'md',
    shape: 'default',
  },
});

export interface ButtonProps
  extends Omit<ComponentPropsWithoutRef<'button'>, 'color'>, VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, color, shape, size, state, variant, ...props }, ref) => {
    return (
      <button ref={ref} className={cn(buttonVariants({ color, variant, state, size, shape }), className)} {...props} />
    );
  }
);

Button.displayName = 'Button';

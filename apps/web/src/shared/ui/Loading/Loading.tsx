'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

const loadingVariants = cva('loading', {
  variants: {
    variant: {
      spinner: 'loading-spinner',
      dots: 'loading-dots',
      ring: 'loading-ring',
      ball: 'loading-ball',
      bars: 'loading-bars',
      infinity: 'loading-infinity',
    },
    size: {
      xs: 'loading-xs',
      sm: 'loading-sm',
      md: 'loading-md',
      lg: 'loading-lg',
      xl: 'loading-xl',
    },
    color: {
      neutral: 'text-neutral',
      primary: 'text-primary',
      secondary: 'text-secondary',
      accent: 'text-accent',
      info: 'text-info',
      success: 'text-success',
      warning: 'text-warning',
      error: 'text-error',
    },
  },
  defaultVariants: {
    variant: 'spinner',
    size: 'md',
  },
});

export interface LoadingProps
  extends Omit<ComponentPropsWithoutRef<'span'>, 'color'>, VariantProps<typeof loadingVariants> {}

export const Loading = forwardRef<HTMLSpanElement, LoadingProps>(
  ({ className, 'aria-label': ariaLabel = 'Loading', color, size, variant, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={loadingVariants({ variant, size, color, className })}
        aria-label={ariaLabel}
        {...props}
      />
    );
  }
);

Loading.displayName = 'Loading';

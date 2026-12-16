'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

import { cn } from '../../lib/classnames';

const fieldsetLegendVariants = cva('fieldset-legend mb-0 pt-0 pb-2 leading-3', {
  variants: {
    variant: {
      default: '',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

export interface FieldsetLegendProps
  extends ComponentPropsWithoutRef<'legend'>, VariantProps<typeof fieldsetLegendVariants> {}

export const FieldsetLegend = forwardRef<HTMLLegendElement, FieldsetLegendProps>(
  ({ className, variant, ...props }, ref) => {
    return <legend ref={ref} className={cn(fieldsetLegendVariants({ variant }), className)} {...props} />;
  }
);

FieldsetLegend.displayName = 'FieldsetLegend';

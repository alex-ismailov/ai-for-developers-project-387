'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

import { cn } from '../../lib/classnames';

const fieldsetVariants = cva('fieldset w-full', {
  variants: {
    variant: {
      default: '',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

export interface FieldsetProps extends ComponentPropsWithoutRef<'fieldset'>, VariantProps<typeof fieldsetVariants> {}

export const Fieldset = forwardRef<HTMLFieldSetElement, FieldsetProps>(({ className, variant, ...props }, ref) => {
  return <fieldset ref={ref} className={cn(fieldsetVariants({ variant }), className)} {...props} />;
});

Fieldset.displayName = 'Fieldset';

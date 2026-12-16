'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

const labelVariants = cva('label', {
  variants: {
    variant: {
      default: '',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

export interface LabelProps extends ComponentPropsWithoutRef<'label'>, VariantProps<typeof labelVariants> {}

export const Label = forwardRef<HTMLLabelElement, LabelProps>(({ className, htmlFor = '', variant, ...props }, ref) => {
  return <label ref={ref} className={labelVariants({ variant, className })} htmlFor={htmlFor} {...props} />;
});

Label.displayName = 'Label';

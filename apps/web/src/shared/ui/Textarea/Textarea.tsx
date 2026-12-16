'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

const textareaVariants = cva('textarea', {
  variants: {
    variant: {
      default: '',
      ghost: 'textarea-ghost',
    },
    color: {
      neutral: 'textarea-neutral',
      primary: 'textarea-primary',
      secondary: 'textarea-secondary',
      accent: 'textarea-accent',
      info: 'textarea-info',
      success: 'textarea-success',
      warning: 'textarea-warning',
      error: 'textarea-error',
    },
    size: {
      xs: 'textarea-xs',
      sm: 'textarea-sm',
      md: 'textarea-md',
      lg: 'textarea-lg',
      xl: 'textarea-xl',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
  },
});

export interface TextareaProps
  extends Omit<ComponentPropsWithoutRef<'textarea'>, 'color'>, VariantProps<typeof textareaVariants> {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, color, size, variant, ...props }, ref) => {
    return <textarea ref={ref} className={textareaVariants({ color, size, variant, className })} {...props} />;
  }
);

Textarea.displayName = 'Textarea';

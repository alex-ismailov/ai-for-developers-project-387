import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef, type ReactNode } from 'react';

import { cn } from '../../lib/classnames';

const alertVariants = cva('alert', {
  variants: {
    variant: {
      default: '',
      outline: 'alert-outline',
      dash: 'alert-dash',
      soft: 'alert-soft',
    },
    color: {
      default: '',
      info: 'alert-info',
      success: 'alert-success',
      warning: 'alert-warning',
      error: 'alert-error',
    },
    direction: {
      default: '',
      vertical: 'alert-vertical',
      horizontal: 'alert-horizontal',
    },
  },
  defaultVariants: {
    variant: 'default',
    color: 'default',
    direction: 'default',
  },
});

interface AlertProps extends Omit<ComponentPropsWithoutRef<'div'>, 'color'>, VariantProps<typeof alertVariants> {
  leftIconSlot?: ReactNode;
}

export const Alert = forwardRef<HTMLDivElement, AlertProps>(
  ({ children, className, color, direction, leftIconSlot, variant, ...props }, ref) => {
    return (
      <div ref={ref} className={cn(alertVariants({ color, direction, variant }), className)} role='alert' {...props}>
        {leftIconSlot}
        {children}
      </div>
    );
  }
);

Alert.displayName = 'Alert';

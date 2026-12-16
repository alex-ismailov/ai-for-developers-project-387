import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

const badgeVariants = cva('badge', {
  variants: {
    variant: {
      default: '',
      outline: 'badge-outline',
      dash: 'badge-dash',
      soft: 'badge-soft',
      ghost: 'badge-ghost',
    },
    color: {
      neutral: 'badge-neutral',
      primary: 'badge-primary',
      secondary: 'badge-secondary',
      accent: 'badge-accent',
      info: 'badge-info',
      success: 'badge-success',
      warning: 'badge-warning',
      error: 'badge-error',
    },
    size: {
      xs: 'badge-xs',
      sm: 'badge-sm',
      md: 'badge-md',
      lg: 'badge-lg',
      xl: 'badge-xl',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
  },
});

export interface BadgeProps
  extends Omit<ComponentPropsWithoutRef<'span'>, 'color'>, VariantProps<typeof badgeVariants> {}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(({ className, color, size, variant, ...props }, ref) => {
  return <span ref={ref} className={badgeVariants({ variant, color, size, className })} {...props} />;
});

Badge.displayName = 'Badge';

import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

import { cn } from '../../lib/classnames';

const cardVariants = cva('card', {
  variants: {
    size: {
      xs: 'card-xs',
      sm: 'card-sm',
      md: 'card-md',
      lg: 'card-lg',
      xl: 'card-xl',
    },
    variant: {
      default: '',
      border: 'border border-base-content/60 dark:border-base-content/40',
      dash: 'card-dash',
    },
    layout: {
      default: '',
      side: 'card-side',
    },
    image: {
      default: '',
      full: 'image-full',
    },
  },
  defaultVariants: {
    size: 'md',
    variant: 'default',
    layout: 'default',
    image: 'default',
  },
});

export interface CardProps extends Omit<ComponentPropsWithoutRef<'div'>, 'color'>, VariantProps<typeof cardVariants> {}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, image, layout, size, variant, ...props }, ref) => {
    return <div ref={ref} className={cardVariants({ size, variant, layout, image, className })} {...props} />;
  }
);

Card.displayName = 'Card';

export type CardBodyProps = ComponentPropsWithoutRef<'div'>;

export const CardBody = forwardRef<HTMLDivElement, CardBodyProps>(({ className, ...props }, ref) => {
  return <div ref={ref} className={cn('card-body', className)} {...props} />;
});

CardBody.displayName = 'CardBody';

export type CardTitleProps = ComponentPropsWithoutRef<'h2'>;

export const CardTitle = forwardRef<HTMLHeadingElement, CardTitleProps>(({ children, className, ...props }, ref) => {
  return (
    <h2 ref={ref} className={cn('card-title', className)} {...props}>
      {children}
    </h2>
  );
});

CardTitle.displayName = 'CardTitle';

export type CardActionsProps = ComponentPropsWithoutRef<'div'>;

export const CardActions = forwardRef<HTMLDivElement, CardActionsProps>(({ className, ...props }, ref) => {
  return <div ref={ref} className={cn('card-actions', className)} {...props} />;
});

CardActions.displayName = 'CardActions';

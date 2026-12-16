'use client';

import { cva } from 'class-variance-authority';
import { ChevronDown } from 'lucide-react';
import { forwardRef, type ReactNode } from 'react';

import { cn } from '../../lib/classnames';
import { Button, type ButtonProps } from '../Button';

const DEFAULT_SIZE = 'md';

const triggerIconVariants = cva('transition-transform', {
  variants: {
    size: {
      xs: 'size-2',
      sm: 'size-4',
      md: 'size-6',
      lg: 'size-8',
      xl: 'size-10',
    },
  },
  defaultVariants: { size: DEFAULT_SIZE },
});

export type DropdownTriggerProps = {
  id: string;
  name: string;
  label?: ReactNode;
  withTriggerIcon?: boolean;
  triggerIcon?: ReactNode;
  triggerIconClassName?: string;
} & ButtonProps;

export const DropdownTrigger = forwardRef<HTMLButtonElement, DropdownTriggerProps>((props, ref) => {
  const {
    id,
    label,
    name,
    disabled,
    className,
    color,
    size,
    triggerIcon,
    triggerIconClassName,
    variant,
    withTriggerIcon = true,
    ...rest
  } = props;

  return (
    <Button
      ref={ref}
      type='button'
      disabled={disabled}
      className={cn(
        'flex justify-between gap-3',
        '[&[aria-expanded=true]_.dropdown-trigger-chevron]:rotate-180',
        className
      )}
      style={{ anchorName: name }}
      color={color}
      popoverTarget={id}
      size={size}
      variant={variant}
      {...rest}
    >
      {label && label}
      {withTriggerIcon &&
        (triggerIcon ?? (
          <ChevronDown
            aria-hidden
            className={cn(
              triggerIconVariants({ size }),
              'dropdown-trigger-chevron inline-flex shrink-0 opacity-60',
              triggerIconClassName
            )}
            strokeWidth={2}
          />
        ))}
    </Button>
  );
});

DropdownTrigger.displayName = 'DropdownTrigger';

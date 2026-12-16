'use client';

import { cva, VariantProps } from 'class-variance-authority';
import { forwardRef, useState, type ReactNode, type ToggleEvent } from 'react';

import { cn } from '../../lib/classnames';
import { type TooltipProps } from '../Tooltip';
import { ConditionalTooltip } from './ConditionalTooltip';
import { DropdownTrigger, type DropdownTriggerProps } from './DropdownTrigger';

const DEFAULT_SIZE = 'md';

const menuVariants = cva(
  'menu dropdown w-52 rounded-box border border-base-content/5 bg-base-100 shadow-sm [&:popover-open]:z-10 [&:popover-open]:shadow-lg [&:popover-open]:ring-1 [&:popover-open]:ring-base-content/10',
  {
    variants: {
      menuSize: {
        xs: 'menu-xs',
        sm: 'menu-sm',
        md: 'menu-md',
        lg: 'menu-lg',
        xl: 'menu-xl',
      },
    },
    defaultVariants: {
      menuSize: DEFAULT_SIZE,
    },
  }
);

export type DropdownProps = DropdownTriggerProps & {
  tip?: TooltipProps['tip'];
  tipAlign?: TooltipProps['align'];
  options: { id: string; node: ReactNode }[];
  menuClassName?: string;
} & VariantProps<typeof menuVariants>;

export const Dropdown = forwardRef<HTMLUListElement, DropdownProps>((props, ref) => {
  const {
    id,
    label,
    name,
    disabled,
    className,
    color,
    menuClassName,
    menuSize,
    options,
    size,
    tip,
    tipAlign,
    triggerIcon,
    triggerIconClassName,
    variant,
    withTriggerIcon,
    ...rest
  } = props;

  const [open, setOpen] = useState(false);

  const handleToggle = (event: ToggleEvent<HTMLUListElement>) => {
    setOpen(event.newState === 'open');
  };

  return (
    <>
      <ConditionalTooltip align={tipAlign} tip={tip}>
        <DropdownTrigger
          id={id}
          label={label}
          name={name}
          disabled={disabled}
          className={className}
          aria-expanded={open}
          color={color}
          size={size}
          triggerIcon={triggerIcon}
          triggerIconClassName={triggerIconClassName}
          variant={variant}
          withTriggerIcon={withTriggerIcon}
          {...rest}
        />
      </ConditionalTooltip>
      <ul
        ref={ref}
        id={id}
        className={cn(menuVariants({ menuSize }), menuClassName)}
        style={{ positionAnchor: name }}
        popover='auto'
        onToggle={handleToggle}
      >
        {options.map(option => (
          <li key={option.id}>{option.node}</li>
        ))}
      </ul>
    </>
  );
});

Dropdown.displayName = 'Dropdown';

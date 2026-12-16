import { cva, type VariantProps } from 'class-variance-authority';
import { ComponentPropsWithoutRef, forwardRef, type ReactNode } from 'react';

const tooltipVariants = cva('tooltip after:hidden! lg:after:block!', {
  variants: {
    placement: {
      top: '',
      bottom: 'tooltip-bottom',
      left: 'tooltip-left',
      right: 'tooltip-right',
    },
    align: {
      default: '',
      start: 'tooltip-start',
      center: 'tooltip-center',
      end: 'tooltip-end',
    },
    color: {
      default: '',
      primary: 'tooltip-primary',
      secondary: 'tooltip-secondary',
      accent: 'tooltip-accent',
      info: 'tooltip-info',
      success: 'tooltip-success',
      warning: 'tooltip-warning',
      error: 'tooltip-error',
    },
    open: {
      true: 'tooltip-open',
    },
  },
  defaultVariants: {
    placement: 'top',
    align: 'default',
    color: 'default',
  },
});

export interface TooltipProps
  extends Omit<ComponentPropsWithoutRef<'div'>, 'color'>, VariantProps<typeof tooltipVariants> {
  tip: ReactNode;
}

export const Tooltip = forwardRef<HTMLDivElement, TooltipProps>((props, ref) => {
  const { children, className, align, color, open, placement, tip, ...rest } = props;

  return (
    <div ref={ref} className={tooltipVariants({ placement, align, color, open, className })} {...rest}>
      <div className='tooltip-content hidden lg:block!'>{tip}</div>
      {children}
    </div>
  );
});

Tooltip.displayName = 'Tooltip';

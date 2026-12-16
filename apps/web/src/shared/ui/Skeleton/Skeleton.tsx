import type { ComponentPropsWithoutRef, CSSProperties } from 'react';

import { cn } from '../../lib/classnames';
import { isNil, isNotNil } from '../../lib/guards';

import './styles.css';

const DEFAULT_FROM = '150%';
const DEFAULT_TO = '-50%';

export interface SkeletonProps extends ComponentPropsWithoutRef<'div'> {
  to?: string;
  duration?: string;
  from?: string;
  text?: boolean;
}

export const Skeleton = (props: SkeletonProps) => {
  const { to, className, style, duration, from, text, ...rest } = props;

  const hasCustomKeyframes = isNotNil(from) || isNotNil(to);

  const customStyle = {
    ...style,
    ...(hasCustomKeyframes && {
      '--skeleton-from': isNil(from) ? DEFAULT_FROM : from,
      '--skeleton-to': isNil(to) ? DEFAULT_TO : to,
    }),
    ...(isNotNil(duration) && { animationDuration: duration }),
  } as CSSProperties;

  return (
    <div
      className={cn('skeleton', text && 'skeleton-text', hasCustomKeyframes && 'skeleton-custom', className)}
      style={customStyle}
      {...rest}
    />
  );
};

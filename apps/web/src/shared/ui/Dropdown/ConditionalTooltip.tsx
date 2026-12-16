import { type ReactNode } from 'react';

import { Tooltip, type TooltipProps } from '../Tooltip';

type ConditionalTooltipProps = Pick<Partial<TooltipProps>, 'tip' | 'align'> & {
  children: ReactNode;
};

export const ConditionalTooltip = (props: ConditionalTooltipProps) => {
  const { children, align, tip } = props;

  if (tip) {
    return (
      <Tooltip align={align} tip={tip}>
        {children}
      </Tooltip>
    );
  }

  return children;
};

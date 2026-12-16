import { ReactNode } from 'react';

import { cn } from '../../lib/classnames';

interface PageContainerProps {
  children: ReactNode;
  className?: string;
}

export const PageContainer = (props: PageContainerProps) => {
  const { children, className } = props;

  return <div className={cn('flex-y-grow page-pb items-center px-6 pt-8', className)}>{children}</div>;
};

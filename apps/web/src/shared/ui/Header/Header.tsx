import { ReactNode } from 'react';

import { cn } from '../../lib/classnames';
import { PAGE_TITLE_ROOT_ID } from './config';

interface HeaderProps {
  className?: string;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
}

export const Header = (props: HeaderProps) => {
  const { className, leftSlot, rightSlot } = props;

  return (
    <div className={cn('header-h bg-base-100 flex w-full items-center justify-between px-4 lg:px-6', className)}>
      <div className='flex items-center gap-2 md:gap-4'>
        <div>{leftSlot}</div>
        <div id={PAGE_TITLE_ROOT_ID} />
      </div>
      {/* center portal slot */}
      <div>{rightSlot}</div>
    </div>
  );
};

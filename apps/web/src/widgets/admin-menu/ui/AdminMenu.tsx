'use client';

import { useTranslations } from 'next-intl';
import type { MouseEvent } from 'react';

import { usePathname } from '@/shared/i18n';
import { cn } from '@/shared/lib/classnames';
import { Dropdown } from '@/shared/ui/Dropdown';
import { Link } from '@/shared/ui/Link';

const ADMIN_MENU_ANCHOR_NAME = '--admin-menu';
const ADMIN_MENU_POPOVER_ID = 'admin-menu';

// `popoverTarget` on an anchor is ignored, so a menu link closes the popover
// the same way the language and theme switches do: `hidePopover` from the click.
const closeMenuOnClick = (event: MouseEvent<HTMLAnchorElement>) => {
  const popover = event.currentTarget.closest('[popover]');
  if (popover && 'hidePopover' in popover && typeof popover.hidePopover === 'function') {
    popover.hidePopover();
  }
};

// Header "Admin" collapsible submenu (spec #12, "Шапка «Админка»"): links to
// the upcoming-bookings list and the event-type creation form. The current
// section is highlighted via daisyUI's `menu-active` + `aria-current`.
export const AdminMenu = () => {
  const tShell = useTranslations('app.appShell');
  const tMenu = useTranslations('pages.admin.menu');
  const pathname = usePathname();

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const upcomingBookingsHref = '/admin/bookings';
  const createEventTypeHref = '/admin/event-types/new';

  return (
    <Dropdown
      id={ADMIN_MENU_POPOVER_ID}
      name={ADMIN_MENU_ANCHOR_NAME}
      label={tShell('navigation.admin')}
      className='btn-ghost btn-sm'
      options={[
        {
          id: 'upcoming-bookings',
          node: (
            <Link
              href={upcomingBookingsHref}
              className={cn(isActive(upcomingBookingsHref) && 'menu-active')}
              aria-current={isActive(upcomingBookingsHref) ? 'page' : undefined}
              onClick={closeMenuOnClick}
            >
              {tMenu('upcomingBookings')}
            </Link>
          ),
        },
        {
          id: 'create-event-type',
          node: (
            <Link
              href={createEventTypeHref}
              className={cn(isActive(createEventTypeHref) && 'menu-active')}
              aria-current={isActive(createEventTypeHref) ? 'page' : undefined}
              onClick={closeMenuOnClick}
            >
              {tMenu('createEventType')}
            </Link>
          ),
        },
      ]}
    />
  );
};

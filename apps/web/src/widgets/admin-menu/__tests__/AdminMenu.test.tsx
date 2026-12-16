/**
 * @vitest-environment happy-dom
 */
import type { MouseEvent, ReactNode } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string) => {
    if (namespace === 'app.appShell' && key === 'navigation.admin') return 'Admin';
    if (namespace === 'pages.admin.menu' && key === 'upcomingBookings') return 'Upcoming bookings';
    if (namespace === 'pages.admin.menu' && key === 'createEventType') return 'Create event type';
    return key;
  },
}));

vi.mock('@/shared/i18n', () => ({
  usePathname: () => '/',
}));

type AdminMenuLinkProps = {
  href: string;
  className?: string;
  children?: ReactNode;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  popoverTarget?: string;
  popoverTargetAction?: 'toggle' | 'show' | 'hide';
  'aria-current'?: 'page';
};

// The locale-aware Link needs a Next router. This stand-in is a plain anchor
// that still forwards the click the menu uses to close its popover.
vi.mock('@/shared/ui/Link', () => ({
  Link: (props: AdminMenuLinkProps) => (
    <a
      href={props.href}
      className={props.className}
      aria-current={props['aria-current']}
      popoverTarget={props.popoverTarget}
      popoverTargetAction={props.popoverTargetAction}
      onClick={props.onClick}
    >
      {props.children}
    </a>
  ),
}));

const { AdminMenu } = await import('@/widgets/admin-menu');

let root: Root | undefined;

const renderAdminMenu = async () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<AdminMenu />);
  });
};

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = undefined;
  document.body.replaceChildren();
});

describe('admin menu', () => {
  it('stays open when the owner opens it', async () => {
    await renderAdminMenu();

    const trigger = document.querySelector('button');
    const menu = document.getElementById('admin-menu');
    expect(trigger).not.toBeNull();
    expect(menu).not.toBeNull();
    // No popoverTargetAction means the browser toggles the menu open and leaves it open.
    // A "hide" action would close it on the same click that tries to open it.
    expect(trigger?.getAttribute('popovertarget')).toBe('admin-menu');
    expect(trigger?.hasAttribute('popovertargetaction')).toBe(false);

    const hidePopover = vi.fn();
    menu!.hidePopover = hidePopover;
    trigger?.click();

    expect(hidePopover).not.toHaveBeenCalled();
  });

  it('closes on an outside click the same way as the other dropdown menus', async () => {
    await renderAdminMenu();

    const menu = document.getElementById('admin-menu');
    expect(menu?.getAttribute('popover')).toBe('auto');
  });

  it('closes the admin menu via hidePopover when a menu link is clicked', async () => {
    await renderAdminMenu();

    const menu = document.getElementById('admin-menu');
    expect(menu).not.toBeNull();
    const hidePopover = vi.fn();
    menu!.hidePopover = hidePopover;

    for (const href of ['/admin/bookings', '/admin/event-types/new']) {
      const link = document.querySelector<HTMLAnchorElement>(`a[href="${href}"]`);
      expect(link).not.toBeNull();
      // popoverTarget on an anchor is ignored by the browser, so it cannot close the menu.
      expect(link?.hasAttribute('popovertarget')).toBe(false);
      expect(link?.hasAttribute('popovertargetaction')).toBe(false);
      link?.click();
    }

    expect(hidePopover).toHaveBeenCalledTimes(2);
  });
});

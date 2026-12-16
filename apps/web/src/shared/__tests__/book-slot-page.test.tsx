/**
 * @vitest-environment happy-dom
 */
import type { ReactNode } from 'react';
import { act } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { bookSlot as bookSlotEn } from '@/shared/i18n/en/pages/book-slot';
import { timeRange as timeRangeEn } from '@/shared/i18n/en/shared/time-range';
import { bookSlot as bookSlotEs } from '@/shared/i18n/es/pages/book-slot';
import { timeRange as timeRangeEs } from '@/shared/i18n/es/shared/time-range';

import { createNextIntlMock } from './next-intl-mock';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const EVENT_TYPE_ID = '00000000-0000-4000-8000-000000000027';

const eventType = {
  id: EVENT_TYPE_ID,
  title: 'Intro call',
  description: 'A short introductory call.',
  durationMinutes: 15,
  createdAt: '2026-01-01T00:00:00Z',
};

const { fetchEventType, fetchAvailability, mockState } = vi.hoisted(() => ({
  fetchEventType: vi.fn(),
  fetchAvailability: vi.fn(),
  mockState: {
    locale: 'en' as 'en' | 'es',
    timeZone: 'Australia/Brisbane',
    now: new Date('2026-03-31T00:00:00.000Z'),
  },
}));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
}));

const mockCatalogs = {
  en: {
    'pages.bookSlot': bookSlotEn,
    'shared.timeRange': timeRangeEn,
  },
  es: {
    'pages.bookSlot': bookSlotEs,
    'shared.timeRange': timeRangeEs,
  },
};

vi.mock('next-intl', () =>
  createNextIntlMock({
    getLocale: () => mockState.locale,
    catalogs: mockCatalogs,
  })
);

vi.mock('@/shared/ui/Link', () => ({
  Link: (props: { href: string; className?: string; children?: ReactNode }) => (
    <a className={props.className} href={props.href}>
      {props.children}
    </a>
  ),
}));

vi.mock('@/shared/lib/now', () => ({
  getNow: () => mockState.now,
}));

vi.mock('@/shared/lib/dates/timezone', async importOriginal => {
  const actual = await importOriginal<typeof import('@/shared/lib/dates/timezone')>();
  return {
    ...actual,
    getTimeZone: () => mockState.timeZone,
  };
});

vi.mock('@/entities/event-type', () => ({
  fetchEventType: (...args: unknown[]) => fetchEventType(...args),
}));

vi.mock('@/entities/availability', async importOriginal => {
  const actual = await importOriginal<typeof import('@/entities/availability')>();
  return {
    ...actual,
    fetchAvailability: (...args: unknown[]) => fetchAvailability(...args),
  };
});

const { BookSlotPage } = await import('@/_pages/book-slot');

describe('slot page', () => {
  let container: HTMLDivElement;
  let root: Root | undefined;

  beforeEach(() => {
    mockState.locale = 'en';
    mockState.timeZone = 'Australia/Brisbane';
    mockState.now = new Date('2026-03-31T00:00:00.000Z');
    fetchEventType.mockReset();
    fetchAvailability.mockReset();
    fetchEventType.mockResolvedValue(eventType);
    fetchAvailability.mockResolvedValue({
      starts: ['2026-03-31T09:00:00Z'],
      occupied: [{ start: '2026-03-31T09:15:00Z', end: '2026-03-31T09:30:00Z' }],
    });
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    root?.unmount();
    container.remove();
  });

  it("shows today's local slots on first open without choosing that day again", async () => {
    const page = await BookSlotPage({
      params: Promise.resolve({ locale: 'en', eventTypeId: EVENT_TYPE_ID }),
      searchParams: Promise.resolve({}),
    });

    container.innerHTML = renderToString(page);
    expect(fetchAvailability).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain('19:00');

    await act(async () => {
      root = hydrateRoot(container, page);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(fetchAvailability).toHaveBeenCalledTimes(1);
      });
    });

    // 2026-03-31 00:00Z is 10:00 in Australia/Brisbane, so the local day is
    // 31 Mar and its UTC bounds are [30 Mar 14:00Z, 31 Mar 14:00Z).
    expect(fetchAvailability).toHaveBeenCalledWith({
      eventTypeId: EVENT_TYPE_ID,
      from: '2026-03-30T14:00:00.000Z',
      to: '2026-03-31T14:00:00.000Z',
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(container.textContent).toContain('19:00');
      });
    });

    expect(container.textContent).toContain('19:15');
    expect(container.textContent).toContain('Booked');
  });

  it('offers Back to the catalog and Continue in one action panel', async () => {
    const page = await BookSlotPage({
      params: Promise.resolve({ locale: 'en', eventTypeId: EVENT_TYPE_ID }),
      searchParams: Promise.resolve({}),
    });

    container.innerHTML = renderToString(page);
    expect(container.querySelector('a[href="/book"]')?.textContent).toBe(bookSlotEn.back);

    await act(async () => {
      root = hydrateRoot(container, page);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(container.textContent).toContain('19:00');
      });
    });

    const row = container.querySelector<HTMLElement>('.lg\\:flex-x');
    const slots = [...(row?.children ?? [])][2] as HTMLElement | undefined;
    const panel = slots?.querySelector<HTMLElement>('.card-actions');
    expect(panel).not.toBeNull();

    const back = panel?.querySelector<HTMLAnchorElement>('a[href="/book"]');
    expect(back?.textContent).toBe(bookSlotEn.back);
    expect(panel?.firstElementChild).toBe(back);

    const continueAction = [...(panel?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
      element => element.textContent === bookSlotEn.continue
    );
    expect(continueAction).toBeDefined();
    expect(panel?.lastElementChild).toBe(continueAction);

    // Below lg the panel is fixed above the viewport bottom with a gap. At lg
    // it returns to the column flow instead of floating over the page.
    const classTokens = panel?.className.split(/\s+/) ?? [];
    expect(classTokens).toContain('fixed');
    expect(classTokens).toContain('inset-x-6');
    expect(classTokens).toContain('bottom-(--page-pb)');
    expect(classTokens).toContain('z-20');
    expect(classTokens).toContain('bg-base-100');
    expect(classTokens).toContain('flex-nowrap');
    expect(classTokens).toContain('lg:static');
    expect(classTokens).toContain('lg:z-auto');
    expect(classTokens).not.toContain('sticky');
    expect(classTokens).not.toContain('bottom-0');
    expect(classTokens.some(token => token.startsWith('bg-base-100/'))).toBe(false);

    const slotsScroll = slots?.querySelector<HTMLElement>('.lg\\:overflow-y-auto');
    expect(slotsScroll).not.toBeNull();
    expect(slotsScroll?.contains(panel ?? null)).toBe(false);
    expect(slotsScroll?.contains(back ?? null)).toBe(false);
  });

  it('shows the event type, chosen date and time, calendar, and slots with continue', async () => {
    const page = await BookSlotPage({
      params: Promise.resolve({ locale: 'en', eventTypeId: EVENT_TYPE_ID }),
      searchParams: Promise.resolve({}),
    });

    container.innerHTML = renderToString(page);

    await act(async () => {
      root = hydrateRoot(container, page);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(container.textContent).toContain('19:00');
      });
    });

    expect(container.querySelector('h1')?.textContent).toBe(eventType.title);

    const pageContainer = container.firstElementChild as HTMLElement;
    const shell = container.querySelector<HTMLElement>('.mx-auto');
    const row = container.querySelector<HTMLElement>('.lg\\:flex-x');
    expect(pageContainer).not.toBeNull();
    expect(shell).not.toBeNull();
    expect(row).not.toBeNull();
    expect(container.innerHTML).not.toContain('lg:grid-cols-3');
    expect(row?.className).not.toContain('grid');

    // The page itself gets the height cap at lg so the grow-only ancestors
    // cannot be stretched by a long slot list.
    expect(pageContainer?.className).toContain('lg:slot-page-h');
    expect(pageContainer?.className).toContain('lg:min-h-0');
    expect(pageContainer?.className).toContain('lg:overflow-hidden');
    expect(pageContainer?.className).toContain('max-lg:pb-24');
    expect(shell?.className).toContain('lg:flex-y-grow');
    expect(shell?.className).toContain('lg:overflow-hidden');
    expect(row?.className).toContain('flex-y');
    expect(row?.className).toContain('lg:flex-x');
    expect(row?.className).toContain('lg:flex-1');

    const columns = [...(row?.children ?? [])] as HTMLElement[];
    expect(columns).toHaveLength(3);

    for (const column of columns) {
      expect(column.className).toContain('lg:flex-y-grow');
      expect(column.className).toContain('lg:overflow-hidden');
    }

    // The height lock and inner scrolling exist only from `lg`; below it the
    // sections stay in the page flow and the whole page scrolls.
    for (const element of [pageContainer, shell, row, ...columns]) {
      const tokens = element?.className.split(/\s+/) ?? [];
      expect(
        tokens.filter(token => /^(?:min-h-dvh|max-h-full|h-dvh|h-screen|overflow-(?:hidden|auto|y-auto))$/.test(token))
      ).toEqual([]);
    }

    const scrollRegions = [...(row?.querySelectorAll<HTMLElement>('.lg\\:overflow-y-auto') ?? [])];
    expect(scrollRegions).toHaveLength(3);
    for (const region of scrollRegions) {
      expect(region.className).toContain('lg:flex-y-grow');
      const tokens = region.className.split(/\s+/);
      expect(tokens).not.toContain('overflow-hidden');
      expect(tokens).not.toContain('overflow-auto');
      expect(tokens).not.toContain('overflow-y-auto');
    }

    const details = columns[0];
    const calendar = columns[1];
    const slots = columns[2];

    expect(details?.textContent).toContain(eventType.title);
    expect(details?.textContent).toContain(eventType.description);
    expect(details?.textContent).toContain('15 min');
    expect(details?.textContent).toContain(bookSlotEn.selectedDate);
    expect(details?.textContent).toContain('Tue, 31 Mar 2026');
    expect(details?.textContent).toContain(bookSlotEn.selectedTime);
    expect(details?.textContent).toContain(bookSlotEn.noTime);

    expect(calendar?.textContent).toContain(bookSlotEn.pickDay);
    expect(calendar?.querySelector('.react-day-picker')).not.toBeNull();

    expect(slots?.textContent).toContain(bookSlotEn.slots);
    expect(slots?.textContent).toContain('Your time zone: GMT+10');
    expect(slots?.textContent).toContain(bookSlotEn.free);
    expect(slots?.textContent).toContain(bookSlotEn.occupied);
    expect(slots?.textContent).toContain(bookSlotEn.continue);
    expect(slots?.querySelector('a[href="/book"]')).not.toBeNull();
    expect(slots?.querySelector(`a[href^="/book/${EVENT_TYPE_ID}/"]`)).toBeNull();

    const occupied = [...(slots?.querySelectorAll('button') ?? [])].find(button =>
      button.textContent?.includes(bookSlotEn.occupied)
    );
    expect(occupied?.hasAttribute('disabled')).toBe(true);

    const free = [...(slots?.querySelectorAll('button') ?? [])].find(button =>
      button.textContent?.includes(bookSlotEn.free)
    );
    await act(async () => {
      free?.click();
    });

    expect(details?.textContent).toContain('19:00–19:15 (GMT+10)');
    expect(details?.textContent).not.toContain(bookSlotEn.noTime);

    const continueLink = slots?.querySelector(`a[href^="/book/${EVENT_TYPE_ID}/"]`);
    expect(continueLink?.textContent).toContain(bookSlotEn.continue);
    expect(continueLink?.getAttribute('href')).toBe(
      `/book/${EVENT_TYPE_ID}/${encodeURIComponent('2026-03-31T09:00:00Z')}`
    );
    // The card heading, time-zone label, and action panel sit outside the scrolling slot list.
    const slotsScroll = slots?.querySelector<HTMLElement>('.lg\\:overflow-y-auto');
    expect(slotsScroll).not.toBeNull();
    expect(slotsScroll?.contains(slots?.querySelector('h2') ?? null)).toBe(false);
    const timeZoneLabel = [...(slots?.querySelectorAll('p') ?? [])].find(
      paragraph => paragraph.textContent === 'Your time zone: GMT+10'
    );
    expect(timeZoneLabel).toBeDefined();
    expect(slotsScroll?.contains(timeZoneLabel ?? null)).toBe(false);
    expect(slotsScroll?.contains(continueLink ?? null)).toBe(false);
    expect(slotsScroll?.contains(continueLink?.closest('.card-actions') ?? null)).toBe(false);
    // The shared card border, once per column, plus the calendar frame.
    const borderColors = container.innerHTML.match(/border-base-content\/\d+/g) ?? [];
    expect(borderColors).toEqual([
      'border-base-content/60',
      'border-base-content/40',
      'border-base-content/60',
      'border-base-content/40',
      'border-base-content/60',
      'border-base-content/40',
      'border-base-content/60',
      'border-base-content/40',
    ]);

    const spacingTokens = container.innerHTML.match(/\b(?:[mp][trblxy]?|gap|space-[xy])-(?:px|\d+(?:\.\d+)?)\b/g) ?? [];
    const offGrid = spacingTokens.filter(token => !isEightPxSpacing(token));
    expect(offGrid).toEqual([]);
  });

  it('keeps the description from growing and pushing the chosen date and time down', async () => {
    const page = await BookSlotPage({
      params: Promise.resolve({ locale: 'en', eventTypeId: EVENT_TYPE_ID }),
      searchParams: Promise.resolve({}),
    });

    container.innerHTML = renderToString(page);

    const details = container.querySelector<HTMLElement>('.lg\\:flex-x')?.children[0] as HTMLElement | undefined;
    const detailsScroll = details?.querySelector<HTMLElement>('.lg\\:overflow-y-auto');
    expect(detailsScroll).not.toBeNull();
    expect(detailsScroll?.className).toContain('lg:flex-y-grow');

    // daisyUI styles every `.card-body p` with `flex-grow: 1`. A paragraph that
    // is a direct flex item of the growing column therefore becomes a spacer
    // that pushes the chosen date and time to the bottom. The description must
    // live inside a wrapper instead of being that flex item.
    const growingParagraphs = [...(detailsScroll?.children ?? [])].filter(child => child.tagName === 'P');
    expect(growingParagraphs).toEqual([]);

    const description = [...(detailsScroll?.querySelectorAll('p') ?? [])].find(
      paragraph => paragraph.textContent === eventType.description
    );
    expect(description).toBeDefined();
    expect(description?.parentElement).not.toBe(detailsScroll);
  });

  it('requests slots for another local day the guest chooses', async () => {
    const page = await BookSlotPage({
      params: Promise.resolve({ locale: 'en', eventTypeId: EVENT_TYPE_ID }),
      searchParams: Promise.resolve({}),
    });

    container.innerHTML = renderToString(page);

    await act(async () => {
      root = hydrateRoot(container, page);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(fetchAvailability).toHaveBeenCalledTimes(1);
      });
    });

    fetchAvailability.mockClear();

    const nextMonth = [...container.querySelectorAll('button')].find(
      button => button.getAttribute('aria-label') === 'Go to the Next Month'
    );
    await act(async () => {
      nextMonth?.click();
    });

    const aprilFirst = [...container.querySelectorAll('button')].find(
      button => button.getAttribute('aria-label') === 'Wednesday, April 1st, 2026'
    );
    expect(aprilFirst).toBeTruthy();

    await act(async () => {
      aprilFirst?.click();
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(fetchAvailability).toHaveBeenCalledTimes(1);
      });
    });

    // Local 2026-04-01 in Australia/Brisbane is [2026-03-31T14:00Z, 2026-04-01T14:00Z).
    expect(fetchAvailability).toHaveBeenCalledWith({
      eventTypeId: EVENT_TYPE_ID,
      from: '2026-03-31T14:00:00.000Z',
      to: '2026-04-01T14:00:00.000Z',
    });
    expect(container.textContent).toContain('Wed, 1 Apr 2026');
  });

  it('localizes the guest time-zone label and chosen time offset in Spanish', async () => {
    mockState.locale = 'es';

    const page = await BookSlotPage({
      params: Promise.resolve({ locale: 'es', eventTypeId: EVENT_TYPE_ID }),
      searchParams: Promise.resolve({}),
    });

    container.innerHTML = renderToString(page);

    await act(async () => {
      root = hydrateRoot(container, page);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(container.textContent).toContain('19:00');
      });
    });

    const slots = container.querySelector<HTMLElement>('.lg\\:flex-x')?.children[2] as HTMLElement | undefined;
    expect(slots?.textContent).toContain('Tu zona horaria: GMT+10');

    const free = [...(slots?.querySelectorAll('button') ?? [])].find(button =>
      button.textContent?.includes(bookSlotEs.free)
    );
    await act(async () => {
      free?.click();
    });

    const details = container.querySelector<HTMLElement>('.lg\\:flex-x')?.children[0] as HTMLElement | undefined;
    expect(details?.textContent).toContain('19:00–19:15 (GMT+10)');
  });

  it('shows each slot row offset on a DST transition day instead of one wrong day label', async () => {
    // Europe/Berlin jumps from CET (GMT+1) to CEST (GMT+2) at 2026-03-29 01:00Z.
    mockState.timeZone = 'Europe/Berlin';
    mockState.now = new Date('2026-03-29T00:30:00.000Z');
    fetchAvailability.mockResolvedValue({
      starts: ['2026-03-29T00:30:00Z', '2026-03-29T01:30:00Z'],
      occupied: [],
    });

    const page = await BookSlotPage({
      params: Promise.resolve({ locale: 'en', eventTypeId: EVENT_TYPE_ID }),
      searchParams: Promise.resolve({}),
    });

    container.innerHTML = renderToString(page);

    await act(async () => {
      root = hydrateRoot(container, page);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(container.textContent).toContain('01:30');
      });
    });

    // Local 2026-03-29 in Europe/Berlin starts at 2026-03-28T23:00Z (CET).
    expect(fetchAvailability).toHaveBeenCalledWith(
      expect.objectContaining({
        eventTypeId: EVENT_TYPE_ID,
        from: '2026-03-28T23:00:00.000Z',
      })
    );

    expect(container.textContent).toContain('01:30–01:45 (GMT+1)');
    expect(container.textContent).toContain('03:30–03:45 (GMT+2)');
    expect(container.textContent).not.toContain('Your time zone:');

    const details = container.querySelector<HTMLElement>('.lg\\:flex-x')?.children[0] as HTMLElement | undefined;
    const beforeJump = [...container.querySelectorAll('button')].find(button =>
      button.textContent?.includes('01:30–01:45 (GMT+1)')
    );
    await act(async () => {
      beforeJump?.click();
    });
    expect(details?.textContent).toContain('01:30–01:45 (GMT+1)');

    const afterJump = [...container.querySelectorAll('button')].find(button =>
      button.textContent?.includes('03:30–03:45 (GMT+2)')
    );
    await act(async () => {
      afterJump?.click();
    });
    expect(details?.textContent).toContain('03:30–03:45 (GMT+2)');
  });
});

const SPACING_PX: Record<string, number> = {
  0: 0,
  px: 1,
  '0.5': 2,
  1: 4,
  '1.5': 6,
  2: 8,
  '2.5': 10,
  3: 12,
  '3.5': 14,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  9: 36,
  10: 40,
  11: 44,
  12: 48,
  14: 56,
  16: 64,
  20: 80,
  24: 96,
  28: 112,
  32: 128,
  36: 144,
  40: 160,
  44: 176,
  48: 192,
  52: 208,
  56: 224,
  60: 240,
  64: 256,
  72: 288,
  80: 320,
  96: 384,
};

const isEightPxSpacing = (token: string) => {
  const size = token.slice(token.lastIndexOf('-') + 1);
  const px = SPACING_PX[size];
  return px !== undefined && px % 8 === 0;
};

describe('slot page catalogs', () => {
  it('names the chosen date, chosen time, and actions in English and Spanish', () => {
    expect(bookSlotEn.selectedDate).toBe('Chosen date');
    expect(bookSlotEn.selectedTime).toBe('Chosen time');
    expect(bookSlotEn.noTime).toBe('Choose a time');
    expect(bookSlotEn.back).toBe('Back');
    expect(bookSlotEn.continue).toBe('Continue');
    expect(bookSlotEn.timeZone).toBe('Your time zone: {offset}');
    expect(timeRangeEn.withOffset).toBe('{start}–{end} ({offset})');

    expect(bookSlotEs.selectedDate).toBe('Fecha elegida');
    expect(bookSlotEs.selectedTime).toBe('Hora elegida');
    expect(bookSlotEs.noTime).toBe('Elige una hora');
    expect(bookSlotEs.back).toBe('Volver');
    expect(bookSlotEs.continue).toBe('Continuar');
    expect(bookSlotEs.timeZone).toBe('Tu zona horaria: {offset}');
    expect(timeRangeEs.withOffset).toBe('{start}–{end} ({offset})');

    expect(JSON.stringify(bookSlotEn)).not.toMatch(/Продолжить|Назад|Занято|Свободно/);
    expect(JSON.stringify(bookSlotEs)).not.toMatch(/Продолжить|Назад|Занято|Свободно/);
  });
});

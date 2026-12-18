// @vitest-environment happy-dom

import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { EventType } from '@/shared/api';
import { bookConfirm as bookConfirmEn } from '@/shared/i18n/en/pages/book-confirm';
import { timeRange as timeRangeEn } from '@/shared/i18n/en/shared/time-range';
import { validation as validationEn } from '@/shared/i18n/en/shared/validation';
import { bookConfirm as bookConfirmEs } from '@/shared/i18n/es/pages/book-confirm';
import { timeRange as timeRangeEs } from '@/shared/i18n/es/shared/time-range';
import { validation as validationEs } from '@/shared/i18n/es/shared/validation';
import { ToastProvider } from '@/shared/ui/Toast';

import { createNextIntlMock } from './next-intl-mock';

vi.mock('@/shared/ui/Link', () => ({
  Link: (props: { href: string; className?: string; children?: ReactNode }) => (
    <a className={props.className} href={props.href}>
      {props.children}
    </a>
  ),
}));

const mockState = vi.hoisted(() => ({
  locale: 'en' as 'en' | 'es',
}));

const mockCatalogs = {
  en: {
    'shared.validation.api': validationEn.api,
    'shared.timeRange': timeRangeEn,
    'pages.bookConfirm': bookConfirmEn,
  },
  es: {
    'shared.validation.api': validationEs.api,
    'shared.timeRange': timeRangeEs,
    'pages.bookConfirm': bookConfirmEs,
  },
};

vi.mock('next-intl', () =>
  createNextIntlMock({
    getLocale: () => mockState.locale,
    catalogs: mockCatalogs,
  })
);

const { createBooking } = vi.hoisted(() => ({ createBooking: vi.fn() }));

vi.mock('@/entities/booking', () => ({
  createBooking: (input: unknown) => createBooking(input),
}));

// Pin the guest's zone so the slot summary is a known local time, not the machine zone.
vi.mock('@/shared/lib/dates', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/lib/dates')>()),
  useLocalTimeZone: () => 'Australia/Brisbane',
}));

const { BookingForm } = await import('@/_pages/book-confirm/ui/BookingForm');

const eventType: EventType = {
  id: 'evt-intro',
  title: 'Intro call',
  description: 'A short introduction.',
  durationMinutes: 30,
  createdAt: '2026-01-01T00:00:00Z',
};

// 09:00 UTC is 19:00 in the guest's UTC+10 zone; the slot ends 30 minutes later.
const start = '2026-03-31T09:00:00Z';

const renderConfirm = () =>
  renderToString(
    <ToastProvider>
      <BookingForm eventType={eventType} start={start} />
    </ToastProvider>
  );

const renderConfirmDom = () => {
  const container = document.createElement('div');
  container.innerHTML = renderConfirm();
  return container;
};

const fillField = (field: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
  setter?.call(field, value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
};

const mountBookingForm = async () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root: Root = createRoot(container);

  await act(async () => {
    root.render(
      <ToastProvider>
        <BookingForm eventType={eventType} start={start} />
      </ToastProvider>
    );
  });

  return {
    container,
    root,
    fill: async (name: string, email: string, topic?: string) => {
      await act(async () => {
        fillField(container.querySelector('#name') as HTMLInputElement, name);
        fillField(container.querySelector('#email') as HTMLInputElement, email);
        if (topic !== undefined) {
          fillField(container.querySelector('#topic') as HTMLTextAreaElement, topic);
        }
      });
    },
    submit: async () => {
      await act(async () => {
        (container.querySelector('button[type="submit"]') as HTMLButtonElement).click();
      });
    },
    cleanup: () => {
      root.unmount();
      container.remove();
    },
  };
};

// Tailwind's default spacing step is 4px, so an 8px multiple is an even step.
const SPACING_UTILITY = /(?:^|[\s"'])((?:[mp][trblxy]?|gap(?:-[xy])?)-(\d+))/g;

const spacingOffGrid = (html: string) => {
  const offenders: string[] = [];
  for (const match of html.matchAll(SPACING_UTILITY)) {
    const utility = match[1];
    const step = Number(match[2]);
    if (utility !== undefined && step % 2 !== 0) {
      offenders.push(utility);
    }
  }
  return offenders;
};

const bookingResponse = (topic?: string) => ({
  data: {
    id: 'booking-1',
    eventTypeId: eventType.id,
    start,
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    topic: topic ?? null,
  },
});

describe('confirm page', () => {
  beforeEach(() => {
    mockState.locale = 'en';
    createBooking.mockReset();
  });

  it('shows the optional conversation topic field in English and Spanish', () => {
    const englishDom = renderConfirmDom();
    expect(englishDom.querySelector('#topic')).not.toBeNull();
    expect(englishDom.textContent).toContain('Conversation topic');

    mockState.locale = 'es';
    const spanishDom = renderConfirmDom();
    expect(spanishDom.textContent).toContain('Tema de la conversación');
  });

  it('trims the conversation topic before creating the booking', async () => {
    createBooking.mockResolvedValue(bookingResponse('Preparation'));
    const view = await mountBookingForm();
    try {
      await view.fill('Ada Lovelace', 'ada@example.com', '  Preparation  ');
      await view.submit();

      expect(createBooking).toHaveBeenCalledWith({
        eventTypeId: eventType.id,
        start,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        topic: 'Preparation',
      });
    } finally {
      view.cleanup();
    }
  });

  it('omits an empty or whitespace-only conversation topic from the payload', async () => {
    for (const topic of ['', '   ']) {
      createBooking.mockReset();
      createBooking.mockResolvedValue(bookingResponse());
      const view = await mountBookingForm();
      try {
        await view.fill('Ada Lovelace', 'ada@example.com', topic);
        await view.submit();

        expect(createBooking).toHaveBeenCalledWith({
          eventTypeId: eventType.id,
          start,
          name: 'Ada Lovelace',
          email: 'ada@example.com',
        });
      } finally {
        view.cleanup();
      }
    }
  });

  it('accepts a conversation topic of exactly 200 characters after trimming', async () => {
    const topic = 'a'.repeat(200);
    createBooking.mockResolvedValue(bookingResponse(topic));
    const view = await mountBookingForm();
    try {
      await view.fill('Ada Lovelace', 'ada@example.com', `  ${topic}  `);
      await view.submit();

      expect(createBooking).toHaveBeenCalledWith({
        eventTypeId: eventType.id,
        start,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        topic,
      });
    } finally {
      view.cleanup();
    }
  });

  it('counts astral characters as one code point: accepts 200 emoji', async () => {
    const topic = '😀'.repeat(200);
    createBooking.mockResolvedValue(bookingResponse(topic));
    const view = await mountBookingForm();
    try {
      await view.fill('Ada Lovelace', 'ada@example.com', topic);
      await view.submit();

      expect(createBooking).toHaveBeenCalledWith({
        eventTypeId: eventType.id,
        start,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        topic,
      });
    } finally {
      view.cleanup();
    }
  });

  it('rejects 201 emoji as exceeding the 200 code point limit', async () => {
    const view = await mountBookingForm();
    try {
      await view.fill('Ada Lovelace', 'ada@example.com', '😀'.repeat(201));
      await view.submit();

      expect(createBooking).not.toHaveBeenCalled();
      const panel = view.container.querySelector('[data-testid="booking-form-panel"]');
      expect(panel?.textContent).toContain('Topic must be at most 200 characters.');
    } finally {
      view.cleanup();
    }
  });

  it('shows an inline error and does not create a booking for a 201-character topic', async () => {
    const view = await mountBookingForm();
    try {
      await view.fill('Ada Lovelace', 'ada@example.com', 'a'.repeat(201));
      await view.submit();

      expect(createBooking).not.toHaveBeenCalled();
      const panel = view.container.querySelector('[data-testid="booking-form-panel"]');
      expect(panel?.textContent).toContain('Topic must be at most 200 characters.');
      expect((view.container.querySelector('#topic') as HTMLTextAreaElement).getAttribute('aria-invalid')).toBe('true');
    } finally {
      view.cleanup();
    }
  });

  it('shows the localized Spanish validation error for a too-long topic', async () => {
    mockState.locale = 'es';
    const view = await mountBookingForm();
    try {
      await view.fill('Ada Lovelace', 'ada@example.com', 'a'.repeat(201));
      await view.submit();

      expect(createBooking).not.toHaveBeenCalled();
      const panel = view.container.querySelector('[data-testid="booking-form-panel"]');
      expect(panel?.textContent).toContain('El tema debe tener como máximo 200 caracteres.');
    } finally {
      view.cleanup();
    }
  });

  it('does not offer a Back action', () => {
    const html = renderConfirm();

    expect(html).not.toContain('>Back<');
  });

  it('shows the guest time-zone offset next to the time summary without the IANA name', () => {
    const dom = renderConfirmDom();

    expect(dom.textContent).toContain('19:00–19:30 (GMT+10)');
    expect(dom.textContent).not.toContain('Australia/Brisbane');
  });

  it('shows the guest time-zone offset next to the Spanish time summary', () => {
    mockState.locale = 'es';

    const dom = renderConfirmDom();

    expect(dom.textContent).toContain('19:00–19:30 (GMT+10)');
    expect(dom.textContent).not.toContain('Australia/Brisbane');
  });

  it('places the booking form in the page container', () => {
    const html = renderConfirm();

    const paddingTopAt = html.indexOf('pt-8');
    const paddingBottomAt = html.indexOf('page-pb');
    const headingAt = html.indexOf('Confirm your booking');
    const nameAt = html.indexOf('id="name"');

    expect(paddingTopAt).toBeGreaterThanOrEqual(0);
    expect(paddingBottomAt).toBeGreaterThanOrEqual(0);
    expect(headingAt).toBeGreaterThan(paddingTopAt);
    expect(nameAt).toBeGreaterThan(headingAt);
  });

  it('keeps confirm-page spacing on an 8px grid', () => {
    expect(spacingOffGrid(renderConfirm())).toEqual([]);
  });

  it('keeps both cards at the booking-form height before booking', () => {
    const dom = renderConfirmDom();

    const grid = dom.querySelector('[data-testid="confirm-cards"]');
    expect(grid).not.toBeNull();
    expect(grid?.className).toContain('auto-rows-fr');

    const formPanel = dom.querySelector('[data-testid="booking-form-panel"]');
    expect(formPanel).not.toBeNull();
    expect(formPanel?.className).toContain('col-start-1');
    expect(formPanel?.className).toContain('row-start-1');
    expect(formPanel?.className).toContain('self-start');
    expect(formPanel?.getAttribute('aria-hidden')).toBeNull();
  });

  it('keeps the guest on the confirm page after a successful booking', async () => {
    createBooking.mockResolvedValue({
      data: {
        id: 'booking-1',
        eventTypeId: eventType.id,
        start,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
      },
    });

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      root.render(
        <ToastProvider>
          <BookingForm eventType={eventType} start={start} />
        </ToastProvider>
      );
    });

    await act(async () => {
      fillField(container.querySelector('#name') as HTMLInputElement, 'Ada Lovelace');
      fillField(container.querySelector('#email') as HTMLInputElement, 'ada@example.com');
    });

    await act(async () => {
      (container.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    });

    const grid = container.querySelector('[data-testid="confirm-cards"]');
    const columns = grid?.querySelectorAll(':scope > .card') ?? [];
    const formPanel = grid?.querySelector('[data-testid="booking-form-panel"]');
    const confirmedPanel = grid?.querySelector('[data-testid="booking-confirmed-panel"]');

    expect(container.textContent).toContain('Confirm your booking');
    expect(columns).toHaveLength(2);
    expect(columns[0]?.textContent).toContain('Your booking');
    expect(columns[0]?.textContent).toContain('Intro call');
    expect(columns[0]?.textContent).toContain('Tuesday, 31 March 2026');
    expect(columns[0]?.textContent).toContain('19:00–19:30 (GMT+10)');
    expect(columns[0]?.textContent).toContain('30 min');
    expect(columns[1]?.textContent).toContain("You're booked");
    expect(columns[1]?.textContent).toContain('Your booking is confirmed.');
    expect(confirmedPanel?.querySelector('a')?.textContent).toBe('Book another call');
    expect(confirmedPanel?.querySelector('a')?.getAttribute('href')).toBe('/book');
    expect(grid?.className).toContain('auto-rows-fr');
    // The form keeps its layout box so the row cannot shrink, but it is hidden from users.
    expect(formPanel).not.toBeNull();
    expect(formPanel?.className).toContain('invisible');
    expect(formPanel?.getAttribute('aria-hidden')).toBe('true');
    expect(formPanel?.hasAttribute('inert')).toBe(true);
    expect(confirmedPanel).not.toBeNull();
    expect(confirmedPanel?.className).toContain('col-start-1');
    expect(confirmedPanel?.className).toContain('row-start-1');
    expect(confirmedPanel?.className).toContain('self-start');
    expect(container.textContent).not.toContain('Back');
    expect(spacingOffGrid(container.innerHTML)).toEqual([]);

    root.unmount();
    container.remove();
  });

  it('keeps SLOT_TAKEN inline without a toast, across time and field edits', async () => {
    vi.useFakeTimers();
    const view = await mountBookingForm();
    try {
      createBooking.mockResolvedValue({
        error: { code: 'SLOT_TAKEN', message: 'Slot is taken' },
      });

      await view.fill('Ada Lovelace', 'ada@example.com');
      await view.submit();

      const panel = view.container.querySelector('[data-testid="booking-form-panel"]');
      expect(panel).not.toBeNull();
      expect(panel?.querySelectorAll('[role="alert"]')).toHaveLength(1);
      expect(panel?.querySelector('[role="alert"]')?.textContent).toBe(
        'This time has already been booked. Please choose another slot.'
      );
      expect(view.container.querySelector('.toast [role="alert"]')).toBeNull();

      const html = panel?.innerHTML ?? '';
      expect(html.indexOf('Your details')).toBeLessThan(html.indexOf('role="alert"'));
      expect(html.indexOf('role="alert"')).toBeLessThan(html.indexOf('id="name"'));

      await act(async () => {
        vi.advanceTimersByTime(5000);
      });
      expect(panel?.querySelectorAll('[role="alert"]')).toHaveLength(1);
      expect(view.container.querySelector('.toast [role="alert"]')).toBeNull();

      await view.fill('Grace Hopper', 'grace@example.com');
      expect(panel?.querySelectorAll('[role="alert"]')).toHaveLength(1);

      expect((view.container.querySelector('#name') as HTMLInputElement).value).toBe('Grace Hopper');
      expect((view.container.querySelector('#email') as HTMLInputElement).value).toBe('grace@example.com');
      const submit = view.container.querySelector('button[type="submit"]') as HTMLButtonElement;
      expect(submit.disabled).toBe(false);

      await view.submit();
      expect(panel?.querySelectorAll('[role="alert"]')).toHaveLength(1);
      expect(view.container.querySelector('.toast [role="alert"]')).toBeNull();
    } finally {
      view.cleanup();
      vi.useRealTimers();
    }
  });

  it('still shows other confirmation errors as a toast', async () => {
    vi.useFakeTimers();
    const view = await mountBookingForm();
    try {
      createBooking.mockResolvedValue({
        error: { code: 'START_IN_PAST', message: 'Start is in the past' },
      });

      await view.fill('Ada Lovelace', 'ada@example.com');
      await view.submit();

      expect(view.container.querySelector('[data-testid="booking-form-panel"] [role="alert"]')).toBeNull();
      expect(view.container.querySelector('.toast [role="alert"]')?.textContent).toBe(
        'This time is in the past. Please choose a future slot.'
      );
    } finally {
      view.cleanup();
      vi.useRealTimers();
    }
  });

  it('uses the agreed Spanish copy for the slot summary and the booking status', () => {
    expect(bookConfirmEs.summaryTitle).toBe('Tu reserva');
    expect(bookConfirmEs.confirmedTitle).toBe('Reserva confirmada');
    expect(bookConfirmEs.confirmedMessage).toBe('Tu reserva está confirmada.');
    expect(bookConfirmEs.bookAnother).toBe('Reservar otra llamada');
    expect(timeRangeEs.withOffset).toBe('{start}–{end} ({offset})');
  });
});

import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { bookings as bookingsEs } from '@/shared/i18n/es/pages/admin/bookings';

const messages = {
  heading: 'Upcoming bookings',
  hint: 'Every future meeting across all event types, soonest first.',
  empty: 'No upcoming bookings yet.',
  error: 'Could not load upcoming bookings. Please try again later.',
  durationMinutes: '{minutes} min',
} as const;

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: keyof typeof messages, values?: { minutes: number }) =>
    key === 'durationMinutes' ? `${values?.minutes} min` : messages[key],
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: keyof typeof messages, values?: { minutes: number }) =>
    key === 'durationMinutes' ? `${values?.minutes} min` : messages[key],
}));

// Pin the owner's browser time zone to UTC+10 (no DST), matching the e2e setup.
vi.mock('@/shared/lib/dates', async importOriginal => ({
  ...(await importOriginal<typeof import('@/shared/lib/dates')>()),
  useLocalTimeZone: () => 'Australia/Brisbane',
}));

const fetchUpcomingBookings = vi.fn();
vi.mock('@/entities/upcoming-booking', () => ({ fetchUpcomingBookings: () => fetchUpcomingBookings() }));

const { AdminBookingsPage } = await import('@/_pages/admin-bookings');

const booking = {
  id: 'b1',
  eventTypeId: '6f1e0c2a-7b3d-4e5f-8a9b-0c1d2e3f4a5b',
  start: '2026-04-02T11:00:00Z',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  topic: null as string | null,
  eventType: {
    id: '6f1e0c2a-7b3d-4e5f-8a9b-0c1d2e3f4a5b',
    title: 'Intro call',
    durationMinutes: 15,
  },
};

describe('admin upcoming bookings page', () => {
  it("renders each guest's name, email, event type and local start time", async () => {
    fetchUpcomingBookings.mockResolvedValueOnce([booking]);

    const html = renderToString(await AdminBookingsPage());

    expect(html).toContain('Upcoming bookings');
    expect(html).toContain('Ada Lovelace');
    expect(html).toContain('ada@example.com');
    expect(html).toContain('Intro call');
    expect(html).toContain('15 min');
    // 11:00 UTC is 21:00 in the owner's UTC+10 browser zone.
    expect(html).toContain('21:00');
  });

  it('shows the conversation topic when present', async () => {
    fetchUpcomingBookings.mockResolvedValueOnce([{ ...booking, topic: 'Подготовка к демо' }]);

    const html = renderToString(await AdminBookingsPage());

    expect(html).toContain('data-testid="booking-topic"');
    expect(html).toContain('Подготовка к демо');
  });

  it('renders no topic element or placeholder when the topic is null', async () => {
    fetchUpcomingBookings.mockResolvedValueOnce([booking]);

    const html = renderToString(await AdminBookingsPage());

    expect(html).not.toContain('data-testid="booking-topic"');
    expect(html).not.toContain('Conversation topic');
  });

  it('renders the empty state when there are no future bookings', async () => {
    fetchUpcomingBookings.mockResolvedValueOnce([]);

    const html = renderToString(await AdminBookingsPage());

    expect(html).toContain('No upcoming bookings yet.');
  });

  it('renders an error state when the API call fails', async () => {
    fetchUpcomingBookings.mockRejectedValueOnce(new Error('boom'));

    const html = renderToString(await AdminBookingsPage());

    expect(html).toContain('Could not load upcoming bookings.');
  });

  it('renders each booking in its own bordered card in a gapped column', async () => {
    const secondBooking = {
      ...booking,
      id: 'b2',
      name: 'Grace Hopper',
      email: 'grace@example.com',
      start: '2026-04-03T11:00:00Z',
    };
    fetchUpcomingBookings.mockResolvedValueOnce([booking, secondBooking]);

    const html = renderToString(await AdminBookingsPage());
    const classAttributes = [...html.matchAll(/class="([^"]*)"/g)].map(match => match[1] ?? '');
    const cards = classAttributes.filter(value => value.split(/\s+/).includes('card'));

    // One Card per booking: no outer card wrapping the whole list.
    expect(cards).toHaveLength(2);
    expect(cards.every(value => value.includes('border-base-content/60'))).toBe(true);

    // The cards sit in a flex column with a gap; no shared frame or dividers.
    expect(classAttributes.some(value => /\bflex-y\b/.test(value) && /\bgap-4\b/.test(value))).toBe(true);
    expect(html).not.toContain('divide-y');

    // The page scrolls; the list never gets its own scroll box or height cap.
    expect(html).not.toMatch(/max-h-/);
    expect(html).not.toContain('overflow-auto');
    expect(html).not.toContain('overflow-y-auto');
  });

  it('keeps upcoming bookings spacing on an 8px grid', async () => {
    fetchUpcomingBookings.mockResolvedValueOnce([booking]);

    const html = renderToString(await AdminBookingsPage());
    const tokens = [...html.matchAll(/class="([^"]*)"/g)].flatMap(match => (match[1] ?? '').split(/\s+/));

    expect(tokens).not.toContain('gap-3');
    expect(tokens).not.toContain('py-5');
    expect(tokens).not.toContain('gap-1');
    expect(tokens).toContain('gap-4');
    expect(tokens).toContain('py-4');
    expect(tokens).toContain('gap-2');
  });

  it('uses the agreed Spanish copy', () => {
    expect(bookingsEs.heading).toBe('Próximas reuniones');
    expect(bookingsEs.empty).toBe('Todavía no hay próximas reuniones.');
  });
});

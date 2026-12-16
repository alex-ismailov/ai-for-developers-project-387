import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { book as bookEs } from '@/shared/i18n/es/pages/book';

const en = {
  heading: 'Choose an event type',
  hint: "Pick the type of call you'd like to book.",
  empty: 'No event types are available yet.',
  error: 'Could not load event types. Please try again later.',
} as const;

vi.mock('@/shared/ui/Link', () => ({
  Link: (props: { href: string; className?: string; children?: ReactNode }) => (
    <a className={props.className} href={props.href}>
      {props.children}
    </a>
  ),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: keyof typeof en | 'durationMinutes', values?: { minutes: number }) =>
    key === 'durationMinutes' ? `${values?.minutes} min` : en[key],
}));

const fetchEventTypes = vi.fn();
vi.mock('@/entities/event-type', () => ({ fetchEventTypes: () => fetchEventTypes() }));

const { BookPage } = await import('@/_pages/book');

describe('booking catalog page', () => {
  it('renders the seeded event types with their duration', async () => {
    fetchEventTypes.mockResolvedValueOnce([
      {
        id: '6f1e0c2a-7b3d-4e5f-8a9b-0c1d2e3f4a5b',
        title: 'Intro call',
        description: 'Say hi.',
        durationMinutes: 15,
        createdAt: '2026-01-01T09:00:00Z',
      },
    ]);

    const html = renderToString(await BookPage());

    expect(html).toContain('Intro call');
    expect(html).toContain('Say hi.');
    expect(html).toContain('15 min');
    expect(html).toContain('href="/book/6f1e0c2a-7b3d-4e5f-8a9b-0c1d2e3f4a5b"');
    expect(html).not.toContain('href="/book/intro-call"');
    expect(html).not.toContain('href="/book/Intro call"');
  });

  it('renders the empty state when there are no event types', async () => {
    fetchEventTypes.mockResolvedValueOnce([]);

    const html = renderToString(await BookPage());

    expect(html).toContain('No event types are available yet.');
  });

  it('renders an error state when the API call fails', async () => {
    fetchEventTypes.mockRejectedValueOnce(new Error('boom'));

    const html = renderToString(await BookPage());

    expect(html).toContain('Could not load event types.');
  });

  it('uses the agreed Spanish copy', () => {
    expect(bookEs.heading).toBe('Elige un tipo de reunión');
    expect(bookEs.empty).toBe('Todavía no hay tipos de reunión disponibles.');
  });
});

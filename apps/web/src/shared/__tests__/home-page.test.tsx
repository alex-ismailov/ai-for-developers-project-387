import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { home as homeEs } from '@/shared/i18n/es/pages/home';

vi.mock('@/shared/ui/Link', () => ({
  Link: (props: { href: string; className?: string; children?: ReactNode }) => (
    <a className={props.className} href={props.href}>
      {props.children}
    </a>
  ),
}));

const { messages } = vi.hoisted(() => ({
  messages: {
    badge: 'Quick call booking',
    heroTitle: 'Calendar',
    heroDescription: 'Book a meeting in a minute: choose a meeting type and a convenient time.',
    cta: 'Book',
    featuresTitle: 'Features',
    featureChoose: 'Choose a meeting type and a time.',
    featureBooking: 'Fast booking with confirmation.',
    featureAdmin: 'Manage meeting types and see upcoming bookings in the admin area.',
  },
}));

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: keyof typeof messages) => messages[key],
}));

const { HomePage } = await import('@/_pages/home');

const classNames = (html: string) => [...html.matchAll(/class="([^"]*)"/g)].map(match => match[1] ?? '');

describe('home page', () => {
  it('renders the service pitch and navigates to the booking page', async () => {
    const html = renderToString(await HomePage());

    expect(html).toContain('Quick call booking');
    expect(html).toContain('Calendar');
    expect(html).toContain('Book a meeting in a minute');
    expect(html).toContain('Book');
    expect(html).toContain('Features');
    expect(html).toContain('Choose a meeting type and a time.');
    expect(html).toContain('Fast booking with confirmation.');
    expect(html).toContain('Manage meeting types and see upcoming bookings in the admin area.');
    expect(html).toContain('href="/book"');
  });

  it('puts 40px of vertical padding on the page container', async () => {
    const html = renderToString(await HomePage());
    const [container, hero] = classNames(html);

    expect(container?.split(/\s+/)).toContain('py-10');
    expect(hero?.split(/\s+/)).not.toContain('py-10');
    expect(hero?.split(/\s+/)).not.toContain('lg:py-20');
  });

  it('keeps home spacing on an 8px grid', async () => {
    const html = renderToString(await HomePage());

    expect(html).toContain('pl-4');
    expect(html).not.toContain('pl-5');
  });

  it('uses the agreed Spanish copy', () => {
    expect(homeEs.badge).toBe('Reserva rápida de una llamada');
    expect(homeEs.heroTitle).toBe('Calendar');
    expect(homeEs.heroDescription).toBe(
      'Reserva una reunión en un minuto: elige el tipo de reunión y una hora conveniente.'
    );
    expect(homeEs.cta).toBe('Reservar');
    expect(homeEs.featuresTitle).toBe('Funciones');
    expect(homeEs.featureChoose).toBe('Elige el tipo de reunión y la hora.');
    expect(homeEs.featureBooking).toBe('Reserva rápida con confirmación.');
    expect(homeEs.featureAdmin).toBe(
      'Gestiona los tipos de reunión y consulta las próximas reservas en el área de administración.'
    );
  });
});

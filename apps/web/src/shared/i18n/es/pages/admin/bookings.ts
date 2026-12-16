import type { bookings as bookingsEn } from '../../../en/pages/admin/bookings';

export const bookings = {
  heading: 'Próximas reuniones',
  hint: 'Todas las reuniones futuras de todos los tipos, de la más próxima a la más lejana.',
  empty: 'Todavía no hay próximas reuniones.',
  error: 'No se pudieron cargar las próximas reuniones. Inténtalo de nuevo más tarde.',
  durationMinutes: '{minutes} minutos',
} satisfies typeof bookingsEn;

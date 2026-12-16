import type { book as bookEn } from '../../en/pages/book';

export const book = {
  heading: 'Elige un tipo de reunión',
  hint: 'Elige el tipo de llamada que quieras reservar.',
  durationMinutes: '{minutes} minutos',
  empty: 'Todavía no hay tipos de reunión disponibles.',
  error: 'No se pudieron cargar los tipos de reunión. Inténtalo de nuevo más tarde.',
} satisfies typeof bookEn;

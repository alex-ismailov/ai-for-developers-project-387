import type { bookSlot as bookSlotEn } from '../../en/pages/book-slot';

export const bookSlot = {
  durationMinutes: '{minutes} minutos',
  pickDay: 'Elige un día',
  slots: 'Horas disponibles',
  timeZone: 'Tu zona horaria: {offset}',
  free: 'Libre',
  occupied: 'Ocupado',
  empty: 'No hay huecos libres este día.',
  error: 'No se pudieron cargar los huecos disponibles. Inténtalo de nuevo más tarde.',
  selectedDate: 'Fecha elegida',
  selectedTime: 'Hora elegida',
  noTime: 'Elige una hora',
  back: 'Volver',
  continue: 'Continuar',
} satisfies typeof bookSlotEn;

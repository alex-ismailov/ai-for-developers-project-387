import type { bookConfirm as bookConfirmEn } from '../../en/pages/book-confirm';

export const bookConfirm = {
  heading: 'Confirma tu reserva',
  summaryTitle: 'Tu reserva',
  yourDetails: 'Tus datos',
  durationMinutes: '{minutes} minutos',
  fields: {
    name: 'Nombre',
    email: 'Correo electrónico',
    topic: 'Tema de la conversación',
  },
  confirm: 'Confirmar reserva',
  change: 'Cambiar hora',
  confirmedTitle: 'Reserva confirmada',
  confirmedMessage: 'Tu reserva está confirmada.',
  bookAnother: 'Reservar otra llamada',
  validation: {
    nameRequired: 'Por favor, introduce tu nombre.',
    emailRequired: 'Por favor, introduce tu correo.',
    emailInvalid: 'Por favor, introduce un correo válido.',
    topicMax: 'El tema debe tener como máximo {max} caracteres.',
  },
} satisfies typeof bookConfirmEn;

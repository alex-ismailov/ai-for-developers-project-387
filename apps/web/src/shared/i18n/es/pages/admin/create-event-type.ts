import type { createEventType as createEventTypeEn } from '../../../en/pages/admin/create-event-type';

export const createEventType = {
  heading: 'Crear un tipo de reunión',
  hint: 'Ofrece a los invitados un nuevo tipo de llamada.',
  fields: {
    title: 'Título',
    description: 'Descripción',
    durationMinutes: 'Duración (minutos)',
  },
  submit: 'Crear tipo de reunión',
  success: '"{title}" se ha creado.',
  validation: {
    titleRequired: 'El título es obligatorio.',
    titleMax: 'El título debe tener como máximo {max} caracteres.',
    descriptionMax: 'La descripción debe tener como máximo {max} caracteres.',
    durationStep: 'La duración debe ser múltiplo de {step} minutos.',
    durationRange: 'La duración debe ser mayor que 0 y de como máximo {max} minutos.',
  },
} satisfies typeof createEventTypeEn;

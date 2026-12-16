import type { ErrorCode } from '../../../api';

export const validation = {
  api: {
    INVALID_FIELD: 'Uno de los campos no es válido.',
    INVALID_JSON: 'La solicitud no se pudo procesar.',
    SLOT_TAKEN: 'Esta hora ya está reservada. Elige otro hueco.',
    EVENT_TYPE_NOT_FOUND: 'Este tipo de reunión ya no existe.',
    START_IN_PAST: 'Esta hora ya pasó. Elige un hueco futuro.',
    START_OUTSIDE_WINDOW: 'Esta fecha está fuera de la ventana de reserva.',
    START_OUTSIDE_HOURS: 'Esta hora está fuera del horario laboral.',
    START_OFF_STEP: 'Esta hora no está disponible para este tipo de reunión.',
    INTERNAL_ERROR: 'Algo salió mal. Inténtalo de nuevo.',
    unknown: 'Algo salió mal. Inténtalo de nuevo.',
  } satisfies Record<ErrorCode | 'unknown', string>,
};

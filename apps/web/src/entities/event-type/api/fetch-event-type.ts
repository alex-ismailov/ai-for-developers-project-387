import type { EventType } from '@/shared/api';

import { fetchEventTypes } from './fetch-event-types';

/** One event type by id, or `null` when the catalog fetch fails or the id is
 * unknown. Pages turn `null` into `notFound()` themselves (the entity layer
 * stays free of Next routing). */
export const fetchEventType = async (eventTypeId: string): Promise<EventType | null> => {
  const eventTypes = await fetchEventTypes().catch(() => null);
  return eventTypes?.find(type => type.id === eventTypeId) ?? null;
};

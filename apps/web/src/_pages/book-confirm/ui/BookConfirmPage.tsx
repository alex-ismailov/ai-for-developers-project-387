import { getLocale } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';

import { fetchAvailability } from '@/entities/availability';
import { fetchEventType } from '@/entities/event-type';
import { decodeStartParam, parseStrictUtcInstant, startOfUtcDay, validateBookingStart } from '@/shared/lib/booking';
import { getNow } from '@/shared/lib/now';

import { BookingForm } from './BookingForm';

type BookConfirmPageProps = PageProps<'/[locale]/book/[eventTypeId]/[start]'>;

const DAY_MS = 24 * 60 * 60 * 1000;

export const BookConfirmPage = async ({ params }: BookConfirmPageProps) => {
  const { eventTypeId, start } = await params;

  const eventType = await fetchEventType(eventTypeId);

  if (!eventType) {
    notFound();
  }

  const redirectToSlots = async (): Promise<never> => {
    const locale = await getLocale();
    return redirect(`/${locale}/book/${eventTypeId}`);
  };

  // Reject an arbitrary `[start]` before the form is reachable: strict UTC,
  // in-window, working hours, on-step and not in the past (spec #12, US #21).
  // Next hands params over percent-encoded, so decode before parsing.
  const startParam = decodeStartParam(start);
  const parsedStart = startParam ? parseStrictUtcInstant(startParam) : null;
  if (!startParam || !parsedStart) {
    return redirectToSlots();
  }

  // The API is the authority for the day's actual free starts; membership also
  // covers bookings that shifted the step grid. If availability is unavailable
  // we still let the structural checks above and the server-side POST decide.
  const dayStart = startOfUtcDay(parsedStart);
  const availability = await fetchAvailability({
    eventTypeId,
    from: dayStart.toISOString(),
    to: new Date(dayStart.getTime() + DAY_MS).toISOString(),
  }).catch(() => null);

  const validation = validateBookingStart({
    start: startParam,
    durationMinutes: eventType.durationMinutes,
    now: getNow(),
    offeredStarts: availability?.starts,
  });

  if (!validation.valid) {
    return redirectToSlots();
  }

  return <BookingForm eventType={eventType} start={startParam} />;
};

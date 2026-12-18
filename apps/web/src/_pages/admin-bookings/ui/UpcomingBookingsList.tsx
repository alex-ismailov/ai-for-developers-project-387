'use client';

import { useLocale, useTranslations } from 'next-intl';

import type { BookingWithEventType } from '@/shared/api';
import { formatLocalDate, useLocalTimeZone } from '@/shared/lib/dates';
import { Badge } from '@/shared/ui/Badge';
import { Card, CardBody } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Skeleton';

const START_FORMAT = 'ddd, D MMM YYYY, HH:mm';

interface UpcomingBookingsListProps {
  bookings: BookingWithEventType[];
}

// One row per upcoming meeting, in the owner's browser time zone (the API only
// ever returns UTC instants; dayjs converts for display, like the guest
// slot-selection page). `start` order already comes from the API.
export const UpcomingBookingsList = ({ bookings }: UpcomingBookingsListProps) => {
  const t = useTranslations('pages.admin.bookings');
  const locale = useLocale();
  const timeZone = useLocalTimeZone();

  return (
    <ul className='flex-y mt-8 gap-4'>
      {bookings.map(booking => (
        <li key={booking.id}>
          <Card variant='border'>
            <CardBody className='flex-y sm:flex-x items-start justify-between gap-4 px-6 py-4 sm:items-center'>
              <div className='min-w-0'>
                <p className='text-base-content truncate font-semibold'>{booking.name}</p>
                <p className='text-base-content/70 truncate text-sm'>{booking.email}</p>
                {booking.topic ? (
                  <p
                    data-testid='booking-topic'
                    className='text-base-content mt-2 text-sm break-words whitespace-pre-wrap'
                  >
                    {booking.topic}
                  </p>
                ) : null}
              </div>

              <div className='flex-y gap-2 sm:items-end'>
                <div className='flex-x flex-wrap items-center gap-2'>
                  <span className='text-base-content font-medium'>{booking.eventType.title}</span>
                  <Badge size='sm' variant='soft'>
                    {t('durationMinutes', { minutes: booking.eventType.durationMinutes })}
                  </Badge>
                </div>
                {timeZone ? (
                  <p className='text-base-content/70 text-sm tabular-nums'>
                    {formatLocalDate(booking.start, START_FORMAT, locale, timeZone)}
                  </p>
                ) : (
                  <Skeleton className='h-4 w-40' />
                )}
              </div>
            </CardBody>
          </Card>
        </li>
      ))}
    </ul>
  );
};

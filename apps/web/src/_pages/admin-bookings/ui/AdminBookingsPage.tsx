import { getTranslations } from 'next-intl/server';

import { fetchUpcomingBookings } from '@/entities/upcoming-booking';
import { PageContainer } from '@/shared/ui/PageContainer';

import { UpcomingBookingsList } from './UpcomingBookingsList';

// The owner's "upcoming meetings" page (issue #18, screen
// docs/screens/06-owner-upcoming.png): every future booking across event types,
// soonest first, with the guest's name/email, the type title + duration, and the
// local start time.
export const AdminBookingsPage = async () => {
  const t = await getTranslations('pages.admin.bookings');

  const bookings = await fetchUpcomingBookings().catch(() => null);

  return (
    <PageContainer className='items-stretch'>
      <div className='mx-auto w-full max-w-4xl'>
        <h1 className='text-base-content text-3xl font-bold tracking-tight'>{t('heading')}</h1>
        <p className='text-base-content/70 mt-2'>{t('hint')}</p>

        {bookings === null && <p className='text-error mt-8'>{t('error')}</p>}

        {bookings !== null && bookings.length === 0 && <p className='text-base-content/70 mt-8'>{t('empty')}</p>}

        {bookings !== null && bookings.length > 0 && <UpcomingBookingsList bookings={bookings} />}
      </div>
    </PageContainer>
  );
};

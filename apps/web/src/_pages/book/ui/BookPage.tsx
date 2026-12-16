import { getTranslations } from 'next-intl/server';

import { fetchEventTypes } from '@/entities/event-type';
import { Badge } from '@/shared/ui/Badge';
import { Card, CardBody, CardTitle } from '@/shared/ui/Card';
import { Link } from '@/shared/ui/Link';
import { PageContainer } from '@/shared/ui/PageContainer';

export const BookPage = async () => {
  const t = await getTranslations('pages.book');

  const eventTypes = await fetchEventTypes().catch(() => null);

  return (
    <PageContainer className='items-stretch'>
      <div className='mx-auto w-full max-w-4xl'>
        <h1 className='text-base-content text-3xl font-bold tracking-tight'>{t('heading')}</h1>
        <p className='text-base-content/70 mt-2'>{t('hint')}</p>

        {eventTypes === null && <p className='text-error mt-8'>{t('error')}</p>}

        {eventTypes !== null && eventTypes.length === 0 && <p className='text-base-content/70 mt-8'>{t('empty')}</p>}

        {eventTypes !== null && eventTypes.length > 0 && (
          <ul className='mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2'>
            {eventTypes.map(eventType => (
              <li key={eventType.id}>
                <Link href={`/book/${eventType.id}`} className='block'>
                  <Card variant='border' className='hover:border-primary h-full transition-colors'>
                    <CardBody>
                      <CardTitle>{eventType.title}</CardTitle>
                      <p className='text-base-content/70'>{eventType.description}</p>
                      <Badge size='sm' variant='soft'>
                        {t('durationMinutes', { minutes: eventType.durationMinutes })}
                      </Badge>
                    </CardBody>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageContainer>
  );
};

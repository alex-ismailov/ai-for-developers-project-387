import { getTranslations } from 'next-intl/server';

import { CreateEventTypeForm } from '@/features/create-event-type';
import { Card, CardBody } from '@/shared/ui/Card';
import { PageContainer } from '@/shared/ui/PageContainer';

export const CreateEventTypePage = async () => {
  const t = await getTranslations('pages.admin.createEventType');

  return (
    <PageContainer className='items-stretch'>
      <div className='mx-auto w-full max-w-xl'>
        <h1 className='text-base-content text-3xl font-bold tracking-tight'>{t('heading')}</h1>
        <p className='text-base-content/70 mt-2'>{t('hint')}</p>

        <Card variant='border' className='mt-8'>
          <CardBody>
            <CreateEventTypeForm />
          </CardBody>
        </Card>
      </div>
    </PageContainer>
  );
};

import { getTranslations } from 'next-intl/server';

import { Badge } from '@/shared/ui/Badge';
import { Card, CardBody, CardTitle } from '@/shared/ui/Card';
import { Link } from '@/shared/ui/Link';
import { PageContainer } from '@/shared/ui/PageContainer';

export const HomePage = async () => {
  const t = await getTranslations('pages.home');

  return (
    <PageContainer className='from-secondary/20 via-base-100 to-primary/15 bg-linear-to-br py-10 lg:px-12'>
      <div className='flex-y lg:flex-x mx-auto my-auto w-full max-w-6xl items-center gap-10 text-center lg:my-0 lg:items-start lg:justify-between lg:gap-16 lg:text-left'>
        <div className='flex-y w-full max-w-xl items-center lg:items-start'>
          <Badge size='sm' variant='soft'>
            {t('badge')}
          </Badge>
          <h1 className='text-base-content mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl'>
            {t('heroTitle')}
          </h1>
          <p className='text-base-content/60 mt-4 max-w-md text-lg'>{t('heroDescription')}</p>
          <Link className='btn btn-primary mt-8' href='/book'>
            {t('cta')}
            <span aria-hidden='true'> →</span>
          </Link>
        </div>
        <Card className='bg-base-100 w-full max-w-md text-left' variant='border'>
          <CardBody>
            <CardTitle>{t('featuresTitle')}</CardTitle>
            <ul className='text-base-content/70 list-disc space-y-2 pl-4'>
              <li>{t('featureChoose')}</li>
              <li>{t('featureBooking')}</li>
              <li>{t('featureAdmin')}</li>
            </ul>
          </CardBody>
        </Card>
      </div>
    </PageContainer>
  );
};

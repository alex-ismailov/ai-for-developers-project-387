'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { createBooking } from '@/entities/booking';
import type { ErrorCode, EventType } from '@/shared/api';
import { useApiErrorMessage } from '@/shared/lib/api-errors';
import { cn } from '@/shared/lib/classnames';
import { formatLocalDate, getTimeZone, useLocalTimeZone, useTimeRangeFormatter } from '@/shared/lib/dates';
import { Alert } from '@/shared/ui/Alert';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Card, CardBody, CardTitle } from '@/shared/ui/Card';
import { Form } from '@/shared/ui/Form';
import { FormInputField } from '@/shared/ui/FormInputField';
import { FormTextareaField } from '@/shared/ui/FormTextareaField';
import { Link } from '@/shared/ui/Link';
import { PageContainer } from '@/shared/ui/PageContainer';
import { Skeleton } from '@/shared/ui/Skeleton';
import { useToast } from '@/shared/ui/Toast';

interface BookingFormProps {
  eventType: EventType;
  start: string;
}

interface BookingFormValues {
  name: string;
  email: string;
  topic: string;
}

export const MAX_TOPIC_LENGTH = 200;

const buildSchema = (messages: {
  nameRequired: string;
  emailRequired: string;
  emailInvalid: string;
  topicMax: string;
}) =>
  z.object({
    name: z.string().trim().min(1, messages.nameRequired),
    email: z.string().trim().min(1, messages.emailRequired).pipe(z.email(messages.emailInvalid)),
    topic: z
      .string()
      .trim()
      .refine(value => [...value].length <= MAX_TOPIC_LENGTH, messages.topicMax),
  });

export const BookingForm = ({ eventType, start }: BookingFormProps) => {
  const t = useTranslations('pages.bookConfirm');
  const apiErrorMessage = useApiErrorMessage();
  const locale = useLocale();
  const timeZone = useLocalTimeZone();
  const { formatRangeWithOffset } = useTimeRangeFormatter(timeZone ?? getTimeZone());
  const { showToast } = useToast();
  const [confirmed, setConfirmed] = useState(false);
  const [inlineErrorCode, setInlineErrorCode] = useState<ErrorCode>();

  const schema = buildSchema({
    nameRequired: t('validation.nameRequired'),
    emailRequired: t('validation.emailRequired'),
    emailInvalid: t('validation.emailInvalid'),
    topicMax: t('validation.topicMax', { max: MAX_TOPIC_LENGTH }),
  });

  const methods = useForm<BookingFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', topic: '' },
  });

  const onSubmit = async (values: BookingFormValues) => {
    const topic = values.topic.trim();
    const result = await createBooking({
      eventTypeId: eventType.id,
      start,
      name: values.name,
      email: values.email,
      ...(topic ? { topic } : {}),
    });

    if (result.error) {
      const { code } = result.error;
      if (code === 'SLOT_TAKEN') {
        setInlineErrorCode(code);
        return;
      }
      showToast('error', apiErrorMessage(code));
      return;
    }

    setConfirmed(true);
  };

  const changeHref = `/book/${eventType.id}`;
  const end = new Date(new Date(start).getTime() + eventType.durationMinutes * 60_000);

  const summary = timeZone ? (
    <div className='flex-y mt-4 gap-2'>
      <p className='text-base-content font-medium'>{formatLocalDate(start, 'dddd, D MMMM YYYY', locale, timeZone)}</p>
      <p className='text-base-content/70 tabular-nums'>{formatRangeWithOffset(start, end)}</p>
    </div>
  ) : (
    <Skeleton className='mt-4 h-12 w-56' />
  );

  return (
    <PageContainer className='items-stretch'>
      <div className='mx-auto w-full max-w-5xl'>
        <h1 className='text-base-content text-3xl font-bold tracking-tight'>{t('heading')}</h1>

        <div data-testid='confirm-cards' className='mt-8 grid auto-rows-fr grid-cols-1 gap-6 lg:grid-cols-2'>
          <Card variant='border'>
            <CardBody className='[&>p]:grow-0'>
              <CardTitle>{t('summaryTitle')}</CardTitle>
              <p className='text-base-content mt-4 font-semibold'>{eventType.title}</p>
              <p className='text-base-content/70 mt-2'>{eventType.description}</p>
              {summary}
              <Badge size='sm' variant='soft' className='mt-4'>
                {t('durationMinutes', { minutes: eventType.durationMinutes })}
              </Badge>
            </CardBody>
          </Card>

          <Card variant='border'>
            <CardBody className='grid'>
              <div
                data-testid='booking-form-panel'
                className={cn('col-start-1 row-start-1 flex-y gap-2 self-start', confirmed && 'invisible')}
                aria-hidden={confirmed || undefined}
                inert={confirmed || undefined}
              >
                <CardTitle>{t('yourDetails')}</CardTitle>
                {inlineErrorCode ? <Alert color='error'>{apiErrorMessage(inlineErrorCode)}</Alert> : null}
                <Form methods={methods} onSubmit={onSubmit}>
                  <FormInputField<BookingFormValues> name='name' label={t('fields.name')} />
                  <FormInputField<BookingFormValues> name='email' type='email' label={t('fields.email')} />
                  <FormTextareaField<BookingFormValues> name='topic' label={t('fields.topic')} rows={2} />
                  <div className='flex-x gap-4'>
                    <Button type='submit' color='primary' disabled={methods.formState.isSubmitting}>
                      {t('confirm')}
                    </Button>
                    <Link href={changeHref} className='btn btn-ghost'>
                      {t('change')}
                    </Link>
                  </div>
                </Form>
              </div>

              {confirmed ? (
                <div data-testid='booking-confirmed-panel' className='flex-y col-start-1 row-start-1 gap-2 self-start'>
                  <CardTitle>{t('confirmedTitle')}</CardTitle>
                  <p className='text-base-content/70 mt-2'>{t('confirmedMessage')}</p>
                  <div className='mt-8'>
                    <Link href='/book' className='btn btn-primary'>
                      {t('bookAnother')}
                    </Link>
                  </div>
                </div>
              ) : null}
            </CardBody>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
};

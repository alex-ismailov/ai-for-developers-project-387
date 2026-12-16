'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { useApiErrorMessage } from '@/shared/lib/api-errors';
import { Button } from '@/shared/ui/Button';
import { Form } from '@/shared/ui/Form';
import { FormInputField } from '@/shared/ui/FormInputField';
import { FormSelectField } from '@/shared/ui/FormSelectField';
import { FormTextareaField } from '@/shared/ui/FormTextareaField';
import { useToast } from '@/shared/ui/Toast';

import { createEventType } from '../api/create-event-type';
import {
  DURATION_MINUTE_OPTIONS,
  DURATION_STEP_MINUTES,
  MAX_DESCRIPTION_LENGTH,
  MAX_DURATION_MINUTES,
  MAX_TITLE_LENGTH,
  createEventTypeSchema,
  type CreateEventTypeFormValues,
} from '../model/schema';

const DEFAULT_VALUES: CreateEventTypeFormValues = {
  title: '',
  description: '',
  durationMinutes: DURATION_STEP_MINUTES,
};

// The admin form the "Create event type" header item opens (spec #12,
// "Владелец без входа создаёт тип встречи через админ-форму"). Client-side
// zod validation mirrors the backend's rule; a server rejection (422/400)
// surfaces as a toast rather than a silent failure.
export const CreateEventTypeForm = () => {
  const t = useTranslations('pages.admin.createEventType');
  const apiErrorMessage = useApiErrorMessage();
  const { showToast } = useToast();

  const schema = createEventTypeSchema({
    titleRequired: t('validation.titleRequired'),
    titleMax: t('validation.titleMax', { max: MAX_TITLE_LENGTH }),
    descriptionMax: t('validation.descriptionMax', { max: MAX_DESCRIPTION_LENGTH }),
    durationStep: t('validation.durationStep', { step: DURATION_STEP_MINUTES }),
    durationRange: t('validation.durationRange', { max: MAX_DURATION_MINUTES }),
  });

  const methods = useForm<CreateEventTypeFormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  const onSubmit = async (values: CreateEventTypeFormValues) => {
    const result = await createEventType(values);

    if (result.error) {
      showToast('error', apiErrorMessage(result.error.code));
      return;
    }

    methods.reset(DEFAULT_VALUES);
    showToast('success', t('success', { title: result.data.title }));
  };

  return (
    <Form methods={methods} onSubmit={onSubmit}>
      <FormInputField<CreateEventTypeFormValues> name='title' label={t('fields.title')} maxLength={MAX_TITLE_LENGTH} />
      <FormTextareaField<CreateEventTypeFormValues>
        name='description'
        label={t('fields.description')}
        rows={3}
        maxLength={MAX_DESCRIPTION_LENGTH}
        // Grow with the text from the current 3-row field up to 9, then scroll.
        // The extra 1rem is the textarea's vertical padding, so the 9th line still fits.
        style={{ fieldSizing: 'content', maxHeight: 'calc(9lh + 1rem)', resize: 'none' }}
      />
      <FormSelectField<CreateEventTypeFormValues> name='durationMinutes' label={t('fields.durationMinutes')}>
        {DURATION_MINUTE_OPTIONS.map(minutes => (
          <option key={minutes} value={minutes}>
            {minutes}
          </option>
        ))}
      </FormSelectField>
      <Button type='submit' color='primary' disabled={methods.formState.isSubmitting}>
        {t('submit')}
      </Button>
    </Form>
  );
};

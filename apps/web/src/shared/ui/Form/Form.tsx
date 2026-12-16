'use client';

import { ReactNode } from 'react';
import { type FieldValues, FormProvider, type SubmitHandler, type UseFormReturn } from 'react-hook-form';

import { cn } from '../../lib/classnames';

interface FormProps<TFormValues extends FieldValues> {
  children: ReactNode;
  className?: string;
  formId?: string;
  methods: UseFormReturn<TFormValues>;
  onSubmit: SubmitHandler<TFormValues>;
}

export const Form = <TFormValues extends FieldValues>(props: FormProps<TFormValues>) => {
  const { children, className, formId, methods, onSubmit } = props;

  return (
    <FormProvider {...methods}>
      <form id={formId} className={cn('flex-y gap-6', className)} onSubmit={methods.handleSubmit(onSubmit)}>
        {children}
      </form>
    </FormProvider>
  );
};

'use client';

import type { ReactNode } from 'react';

import { cn } from '../../lib/classnames';
import { Fieldset, FieldsetLegend } from '../Fieldset';
import { Label } from '../Label';

type FormFieldContainerProps = {
  inputId: string;
  legend?: ReactNode;
  label: ReactNode;
  children: ReactNode;
  errorLabel?: ReactNode;
  className?: string;
};

export const FormFieldContainer = (props: FormFieldContainerProps) => {
  const { children, label, className, errorLabel, inputId, legend } = props;

  return (
    <Fieldset className={cn('flex-y gap-2 p-0', className)}>
      {legend && <FieldsetLegend className={cn(errorLabel && 'text-error')}>{legend}</FieldsetLegend>}
      {children}
      {errorLabel && (
        <Label className='text-error leading-3 break-words whitespace-normal' htmlFor={inputId}>
          {errorLabel}
        </Label>
      )}
      {label && (
        <Label className='leading-3 break-words whitespace-normal' htmlFor={inputId}>
          {label}
        </Label>
      )}
    </Fieldset>
  );
};

'use client';

import { cva } from 'class-variance-authority';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { type FieldValues, useFormContext, type UseControllerProps } from 'react-hook-form';

import { cn } from '../../lib/classnames';
import { FormFieldContainer } from '../FormFieldContainer';
import { Input, type InputProps } from '../Input';

const iconVariants = cva('shrink-0 opacity-50', {
  variants: {
    size: {
      xs: 'size-2',
      sm: 'size-3',
      md: 'size-4',
      lg: 'size-5',
      xl: 'size-6',
    },
  },
  defaultVariants: { size: 'md' },
});

const toggleButtonVariants = cva('btn btn-ghost btn-circle', {
  variants: {
    size: {
      xs: 'size-4',
      sm: 'size-5',
      md: 'size-6',
      lg: 'size-7',
      xl: 'size-8',
    },
  },
  defaultVariants: { size: 'md' },
});

export type FormInputFieldProps<T extends FieldValues> = Pick<UseControllerProps<T>, 'name'> & {
  legend?: ReactNode;
  label?: ReactNode;
  description?: ReactNode;
  fieldClassName?: string;
} & Omit<InputProps, 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'>;

export const FormInputField = <T extends FieldValues>(props: FormInputFieldProps<T>) => {
  const { id, label, name, type, disabled, endSlot, fieldClassName, legend, size, ...rest } = props;

  const { formState, getFieldState, register } = useFormContext<T>();
  const t = useTranslations('shared.formInputField.ui');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const inputId = id ?? name;
  const fieldState = getFieldState(name, formState);
  const isInvalid = fieldState.invalid;
  const isPassword = type === 'password';

  const passwordToggle = isPassword ? (
    <button
      type='button'
      disabled={disabled}
      className={toggleButtonVariants({ size })}
      aria-label={isPasswordVisible ? t('hidePassword') : t('showPassword')}
      onClick={() => setIsPasswordVisible(v => !v)}
    >
      {isPasswordVisible ? (
        <EyeOff aria-hidden className={iconVariants({ size })} />
      ) : (
        <Eye aria-hidden className={iconVariants({ size })} />
      )}
    </button>
  ) : undefined;

  return (
    <FormFieldContainer
      label={label}
      className={fieldClassName}
      errorLabel={fieldState.error?.message}
      inputId={inputId}
      legend={legend}
    >
      <Input
        {...rest}
        {...register(name)}
        id={inputId}
        type={isPassword ? (isPasswordVisible ? 'text' : 'password') : type}
        disabled={disabled}
        className={cn('w-full', rest.className)}
        aria-invalid={isInvalid}
        color={isInvalid ? 'error' : rest.color}
        endSlot={passwordToggle ?? endSlot}
        size={size}
      />
    </FormFieldContainer>
  );
};

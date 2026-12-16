'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

import { Alert } from '../Alert';

// Minimal toast primitive (no `shared/ui/Toast` existed before this
// ticket): a daisyUI `.toast` stack of `.alert`s, shown on server rejection
// (spec #12, "при отказе сервера показывался тостер").
type ToastVariant = 'success' | 'error';

interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
}

interface ToastContextValue {
  showToast: (variant: ToastVariant, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_DURATION_MS = 5000;

export const ToastProvider = (props: { children: ReactNode }) => {
  const { children } = props;
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts(current => current.filter(toast => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (variant: ToastVariant, message: string) => {
      const id = crypto.randomUUID();
      setToasts(current => [...current, { id, variant, message }]);
      setTimeout(() => dismissToast(id), TOAST_DURATION_MS);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className='toast toast-end toast-bottom z-50'>
        {toasts.map(toast => (
          <Alert key={toast.id} color={toast.variant}>
            <span>{toast.message}</span>
          </Alert>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
};

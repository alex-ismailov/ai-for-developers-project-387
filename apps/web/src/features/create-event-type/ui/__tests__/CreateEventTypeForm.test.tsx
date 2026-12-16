/**
 * @vitest-environment happy-dom
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/shared/ui/Toast';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    const labels: Record<string, string> = {
      'fields.title': 'Title',
      'fields.description': 'Description',
      'fields.durationMinutes': 'Duration (minutes)',
      submit: 'Create event type',
    };
    const template = labels[key] ?? key;
    if (!values) return template;
    return Object.entries(values).reduce(
      (message, [name, value]) => message.replace(`{${name}}`, String(value)),
      template
    );
  },
}));

vi.mock('../../api/create-event-type', () => ({
  createEventType: vi.fn(),
}));

const { CreateEventTypeForm } = await import('../CreateEventTypeForm');

// Spec: 15, 30, … 540. A known list, not the form's own option builder.
const DURATION_OPTIONS = [
  '15',
  '30',
  '45',
  '60',
  '75',
  '90',
  '105',
  '120',
  '135',
  '150',
  '165',
  '180',
  '195',
  '210',
  '225',
  '240',
  '255',
  '270',
  '285',
  '300',
  '315',
  '330',
  '345',
  '360',
  '375',
  '390',
  '405',
  '420',
  '435',
  '450',
  '465',
  '480',
  '495',
  '510',
  '525',
  '540',
];

let root: Root | undefined;

const renderForm = async () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <ToastProvider>
        <CreateEventTypeForm />
      </ToastProvider>
    );
  });
};

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = undefined;
  document.body.replaceChildren();
});

describe('create event type form', () => {
  it('offers durations of 15 through 540 minutes, stepping by 15, and defaults to 15', async () => {
    await renderForm();

    const select = document.querySelector<HTMLSelectElement>('select[name="durationMinutes"]');
    expect(select).not.toBeNull();

    const label = document.querySelector(`label[for="${select?.id}"]`);
    expect(label?.textContent).toBe('Duration (minutes)');
    expect(Array.from(select?.options ?? [], option => option.value)).toEqual(DURATION_OPTIONS);
    expect(select?.value).toBe('15');
  });

  it('caps title and description at their limits in the form itself', async () => {
    await renderForm();

    const title = document.querySelector<HTMLInputElement>('input[name="title"]');
    const description = document.querySelector<HTMLTextAreaElement>('textarea[name="description"]');
    expect(title?.getAttribute('maxlength')).toBe('100');
    expect(description?.getAttribute('maxlength')).toBe('500');
  });

  it('lets the description grow from 3 rows to 9 and then stops', async () => {
    await renderForm();

    const description = document.querySelector<HTMLTextAreaElement>('textarea[name="description"]');
    expect(description).not.toBeNull();
    expect(description?.getAttribute('rows')).toBe('3');
    expect(description?.style.getPropertyValue('field-sizing')).toBe('content');
    expect(description?.style.maxHeight).toBe('calc(9lh + 1rem)');
  });
});

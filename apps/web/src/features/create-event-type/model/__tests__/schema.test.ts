import { describe, expect, it } from 'vitest';

import { createEventTypeSchema } from '../schema';

const messages = {
  titleRequired: 'Title is required.',
  titleMax: 'Title must be at most 100 characters.',
  descriptionMax: 'Description must be at most 500 characters.',
  durationStep: 'Duration must be a multiple of 15 minutes.',
  durationRange: 'Duration must be greater than 0 and at most 540 minutes.',
};

const validEventType = {
  title: 'Pair programming',
  description: '',
  durationMinutes: 15,
};

describe('create event type schema', () => {
  it('rejects a title longer than 100 characters', () => {
    const result = createEventTypeSchema(messages).safeParse({
      ...validEventType,
      title: 'a'.repeat(101),
    });

    expect(result.success).toBe(false);
  });

  it('rejects a 101-character title even when the extra character is whitespace', () => {
    const result = createEventTypeSchema(messages).safeParse({
      ...validEventType,
      title: `${'a'.repeat(100)} `,
    });

    expect(result.success).toBe(false);
  });

  it('rejects a description longer than 500 characters', () => {
    const result = createEventTypeSchema(messages).safeParse({
      ...validEventType,
      description: 'a'.repeat(501),
    });

    expect(result.success).toBe(false);
  });

  it('accepts a description of 500 characters', () => {
    const result = createEventTypeSchema(messages).safeParse({
      ...validEventType,
      description: 'a'.repeat(500),
    });

    expect(result.success).toBe(true);
  });

  it('accepts a title of 100 characters', () => {
    const result = createEventTypeSchema(messages).safeParse({
      ...validEventType,
      title: 'a'.repeat(100),
    });

    expect(result.success).toBe(true);
  });
});

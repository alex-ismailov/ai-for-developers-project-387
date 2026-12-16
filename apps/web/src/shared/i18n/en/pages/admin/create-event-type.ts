export const createEventType = {
  heading: 'Create an event type',
  hint: 'Offer guests a new kind of call.',
  fields: {
    title: 'Title',
    description: 'Description',
    durationMinutes: 'Duration (minutes)',
  },
  submit: 'Create event type',
  success: '"{title}" was created.',
  validation: {
    titleRequired: 'Title is required.',
    titleMax: 'Title must be at most {max} characters.',
    descriptionMax: 'Description must be at most {max} characters.',
    durationStep: 'Duration must be a multiple of {step} minutes.',
    durationRange: 'Duration must be greater than 0 and at most {max} minutes.',
  },
};

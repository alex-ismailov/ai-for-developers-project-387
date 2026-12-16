import { app } from './app';
import { features } from './features';
import { pages } from './pages';
import { formInputField } from './shared/form-input-field';
import { timeRange } from './shared/time-range';
import { validation } from './shared/validation';

export const es = {
  app,
  features,
  pages,
  shared: {
    formInputField,
    timeRange,
    validation,
  },
};

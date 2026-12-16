import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
}));

const { Calendar } = await import('@/shared/ui/Calendar');

const classList = () => {
  const html = renderToString(<Calendar />);
  const className = html.match(/class="([^"]*)"/)?.[1] ?? '';

  return className.split(/\s+/).filter(Boolean);
};

describe('calendar frame', () => {
  it('draws the frame from the text color in light and dark', () => {
    const classes = classList();

    expect(classes).toContain('border');
    expect(classes).toContain('border-base-content/60');
    expect(classes).toContain('dark:border-base-content/40');
  });
});

import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Card } from '@/shared/ui/Card';

const classList = (variant: 'default' | 'border') => {
  const html = renderToString(<Card variant={variant} />);
  const className = html.match(/class="([^"]*)"/)?.[1] ?? '';

  return className.split(/\s+/).filter(Boolean);
};

describe('bordered card', () => {
  it('draws the border from the text color in light and dark', () => {
    const classes = classList('border');

    expect(classes).toContain('border');
    expect(classes).toContain('border-base-content/60');
    expect(classes).toContain('dark:border-base-content/40');
    expect(classes).not.toContain('card-border');
  });

  it('keeps the card focus outline', () => {
    const plain = classList('default');
    const bordered = classList('border');
    const focusClasses = (classes: string[]) => classes.filter(name => /focus|outline|ring/.test(name));

    expect(focusClasses(bordered)).toEqual(focusClasses(plain));
    expect(bordered).toContain('card');

    const added = bordered.filter(name => !plain.includes(name));
    expect(added).toEqual(['border', 'border-base-content/60', 'dark:border-base-content/40']);
  });
});

import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { PageContainer } from '@/shared/ui/PageContainer';

const classList = (html: string) => html.match(/class="([^"]*)"/)?.[1]?.split(/\s+/) ?? [];

// Tailwind spacing steps whose pixel size is not a multiple of 8 (1 step = 4px).
const OFF_GRID_STEPS = new Set(['px', '0.5', '1', '1.5', '2.5', '3', '3.5', '5', '7', '9', '11']);

const spacingStep = (token: string) =>
  token.match(
    /^(?:[a-z0-9-]+:)*(?:-)?(?:px|py|pt|pr|pb|pl|mx|my|mt|mr|mb|ml|gap-x|gap-y|space-x|space-y|gap|p|m)-(\d+(?:\.\d+)?|px)$/
  )?.[1];

describe('page container', () => {
  it('leaves 32px under the header', () => {
    const html = renderToString(
      <PageContainer>
        <p>Body</p>
      </PageContainer>
    );

    expect(classList(html)).toContain('pt-8');
  });

  it('pads the page on an 8px grid', () => {
    const html = renderToString(
      <PageContainer>
        <p>Body</p>
      </PageContainer>
    );

    expect(classList(html)).toContain('page-pb');
    expect(classList(html).filter(token => OFF_GRID_STEPS.has(spacingStep(token) ?? ''))).toEqual([]);
  });

  it('lets a page override the default bottom padding', () => {
    const html = renderToString(
      <PageContainer className='py-10'>
        <p>Body</p>
      </PageContainer>
    );

    expect(classList(html)).toContain('py-10');
    expect(classList(html)).not.toContain('page-pb');
  });
});

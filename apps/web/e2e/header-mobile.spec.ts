import { expect, test } from '@playwright/test';

test('header does not overflow horizontally on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/en');

  await expect(page.getByRole('link', { name: 'Calendar' })).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  expect(overflow).toBeLessThanOrEqual(0);
});

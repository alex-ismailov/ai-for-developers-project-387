import { expect, test } from '@playwright/test';

// First browser E2E (issue #14): a guest opens the catalog and sees the
// seeded event types (title, description, duration) served by the live API.
test('guest sees the seeded event type catalog', async ({ page }) => {
  await page.goto('/book');

  await expect(page).toHaveURL(/\/en\/book$/);
  await expect(page.getByRole('heading', { name: 'Choose an event type' })).toBeVisible();

  await expect(page.getByText('Intro call')).toBeVisible();
  await expect(page.getByText('A short introductory call to get to know each other.')).toBeVisible();
  await expect(page.getByText('15 min')).toBeVisible();

  await expect(page.getByText('Project review')).toBeVisible();
  await expect(page.getByText('Strategy session')).toBeVisible();
});

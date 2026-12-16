import { expect, test } from '@playwright/test';

// Browser E2E (issue #15): an owner creates an event type from the header's
// collapsible Admin submenu, and a guest then sees it first in the catalog.
test('owner creates an event type and a guest sees it first in the catalog', async ({ page }) => {
  // Owner: open the Admin submenu in the header and pick "Create event type".
  await page.goto('/');
  await page.getByRole('button', { name: 'Admin' }).click();
  await page.getByRole('link', { name: 'Create event type' }).click();

  await expect(page).toHaveURL(/\/en\/admin\/event-types\/new$/);
  await expect(page.getByRole('heading', { name: 'Create an event type' })).toBeVisible();

  await page.getByLabel('Title').fill('Pair programming');
  await page.getByLabel('Description').fill('A focused session to write code together.');
  await page.getByLabel('Duration (minutes)').selectOption('45');
  await page.getByRole('button', { name: 'Create event type' }).click();

  await expect(page.getByText('"Pair programming" was created.')).toBeVisible();

  // Guest: the freshly created type is the first entry in the catalog.
  await page.goto('/book');
  await expect(page).toHaveURL(/\/en\/book$/);

  const firstCard = page.locator('main ul li').first();
  await expect(firstCard).toContainText('Pair programming');
  await expect(firstCard).toContainText('45 min');
});

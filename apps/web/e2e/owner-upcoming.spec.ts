import { expect, test } from '@playwright/test';

import { eventTypeIdByTitle } from './event-type-id';

// Owner upcoming-bookings e2e (issue #18): a guest booking created through the
// public API appears on the owner's /admin/bookings list with the guest's
// name/email, the event type + duration, and the local start time. The API is
// pinned to the same NOW_OVERRIDE as the other specs and the browser timezone
// to UTC+10 (see playwright.config.ts), so 15:00 UTC renders as 01:00 local.
const API_BASE_URL = 'http://127.0.0.1:8010';

test('owner sees a guest booking with name and email in upcoming bookings', async ({ page, request }) => {
  const introCallId = await eventTypeIdByTitle(request, 'Intro call');
  // A slot and a guest name no other spec uses, far enough into the pinned
  // 14-day window. A reused local DB may already contain the slot from a
  // previous run; either way the booking below belongs to this guest, so accept
  // a repeated-slot 409.
  const response = await request.post(`${API_BASE_URL}/api/v1/bookings`, {
    data: {
      eventTypeId: introCallId,
      start: '2026-04-02T15:00:00Z',
      name: 'Katherine Johnson',
      email: 'katherine@example.com',
    },
  });
  expect([201, 409]).toContain(response.status());

  await page.goto('/admin/bookings');

  await expect(page).toHaveURL(/\/en\/admin\/bookings$/);
  await expect(page.getByRole('heading', { name: 'Upcoming bookings' })).toBeVisible();

  // The "upcoming bookings" admin-menu item is the active one on this page.
  await expect(page.locator('a[aria-current="page"]')).toHaveClass(/menu-active/);

  const row = page.getByRole('listitem').filter({ hasText: 'Katherine Johnson' });
  await expect(row).toContainText('katherine@example.com');
  await expect(row).toContainText('Intro call');
  await expect(row).toContainText('15 min');
  await expect(row).toContainText('01:00');
});

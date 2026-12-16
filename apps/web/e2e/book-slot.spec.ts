import { expect, test } from '@playwright/test';

import { eventTypeIdByTitle } from './event-type-id';

// Slot-selection e2e (issue #16). The API's clock is pinned to NOW_OVERRIDE and
// the guest's browser timezone to UTC+10 (see playwright.config.ts). The browser
// clock is fixed to the same instant so the calendar's "today" is deterministic.
//
// With `NOW_OVERRIDE = 2026-03-31T00:00:00Z`, the guest's local day 2026-03-31
// spans UTC [2026-03-30T14:00:00Z, 2026-03-31T14:00:00Z). Working hours are
// 13:00–22:00 UTC, so the evening fragment of that local day starts at 13:00
// UTC = 23:00 in the guest's timezone — which is what we assert to prove slots
// render in the guest's local time.
const NOW = new Date('2026-03-31T00:00:00Z');
const API_BASE_URL = 'http://127.0.0.1:8010';
const GUEST_TIME_ZONE = 'Australia/Brisbane';

const localTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: GUEST_TIME_ZONE,
  }).format(new Date(iso));

test("guest selects a type and sees that day's slots in their local timezone", async ({ page }) => {
  const introCallId = await eventTypeIdByTitle(page.request, 'Intro call');
  await page.clock.install({ time: NOW });

  await page.goto('/book');
  await expect(page).toHaveURL(/\/en\/book$/);

  // Opening the slot page requests today's local day (2026-03-31 in UTC+10)
  // without a second click on that day. The id in the URL is the database
  // uuid, not a slug of the title.
  const availabilityRequest = page.waitForRequest(
    request =>
      request.url().includes('/api/v1/availability') &&
      new URL(request.url()).searchParams.get('from') === '2026-03-30T14:00:00.000Z'
  );

  await page.getByRole('link', { name: /Intro call/ }).click();
  await expect(page).toHaveURL(new RegExp(`/en/book/${introCallId}$`));
  expect(page.url()).not.toContain('intro-call');
  await expect(page.getByRole('heading', { level: 1, name: 'Intro call' })).toBeVisible();

  const request = await availabilityRequest;
  expect(new URL(request.url()).searchParams.get('to')).toBe('2026-03-31T14:00:00.000Z');

  // The UTC working day starts at 13:00 UTC, i.e. 23:00 in UTC+10.
  await expect(page.getByText('23:00')).toBeVisible();
  await expect(page.getByText('Free').first()).toBeVisible();

  // The guest's browser zone is labelled next to the available times and stays
  // fixed with the section heading rather than scrolling with the slot list.
  await expect(page.getByText('Your time zone: GMT+10')).toBeVisible();
  await expect(page.locator('.lg\\:overflow-y-auto').getByText('Your time zone: GMT+10')).toHaveCount(0);
});

test('a UTC+10 local day renders both of its fragments (00:00-08:00 and 23:00-24:00)', async ({ page }) => {
  await page.clock.install({ time: NOW });

  await page.goto('/book');
  await page.getByRole('link', { name: /Intro call/ }).click();

  const availabilityRequest = page.waitForRequest(
    request =>
      request.url().includes('/api/v1/availability') &&
      new URL(request.url()).searchParams.get('from') === '2026-03-31T14:00:00.000Z'
  );

  // Local 2026-04-01 spans UTC [2026-03-31T14:00Z, 2026-04-01T14:00Z): the
  // 13:00–22:00 UTC working window crosses local midnight, so the day has two
  // disjoint fragments: local 00:00-08:00 (14:00–22:00 UTC on Mar 31) and
  // 23:00-24:00 (13:00–14:00 UTC on Apr 1).
  await page.getByRole('button', { name: 'Go to the Next Month' }).click();
  await page.locator('button', { hasText: /^1$/ }).click();

  const request = await availabilityRequest;
  expect(new URL(request.url()).searchParams.get('to')).toBe('2026-04-01T14:00:00.000Z');

  await expect(page.getByText('00:00').first()).toBeVisible();
  await expect(page.getByText('23:00').first()).toBeVisible();
});

test('re-entering a day shows a slot booked after the first availability response', async ({ page, request }) => {
  const introCallId = await eventTypeIdByTitle(request, 'Intro call');
  await page.clock.install({ time: NOW });

  await page.goto('/book');
  await page.getByRole('link', { name: /Intro call/ }).click();
  await expect(page.getByText('23:00')).toBeVisible();

  // Pick a currently-free slot for this local day (avoiding the 23:00 slot the
  // booking spec uses) directly from the API, then book it as "another guest"
  // after the page's first availability snapshot.
  const availabilityResponse = await request.get(`${API_BASE_URL}/api/v1/availability`, {
    params: {
      eventTypeId: introCallId,
      from: '2026-03-30T14:00:00Z',
      to: '2026-03-31T14:00:00Z',
    },
  });
  expect(availabilityResponse.ok()).toBe(true);
  const { starts } = (await availabilityResponse.json()) as { starts: string[] };
  const freeStart = starts.find(start => start !== '2026-03-31T13:00:00Z');
  expect(freeStart).toBeDefined();
  if (!freeStart) {
    return;
  }

  const slotTime = localTime(freeStart);
  // Match the start time, not the end of the previous slot: a plain hasText
  // filter makes `23:15` also match the `23:00–23:15` row.
  const slot = page.getByRole('button', { name: new RegExp(`^${slotTime}–`) });
  await expect(slot).toContainText('Free');

  const bookingResponse = await request.post(`${API_BASE_URL}/api/v1/bookings`, {
    data: {
      eventTypeId: introCallId,
      start: freeStart,
      name: 'Grace Hopper',
      email: 'grace@example.com',
    },
  });
  // Another parallel spec may have taken the slot first; either way it is now
  // occupied and the refreshed day must not show the stale "Free" snapshot.
  expect([201, 409]).toContain(bookingResponse.status());

  // Re-opening the slot page loads today again and must not keep the stale "Free" snapshot.
  await page.goto(`/book/${introCallId}`);

  await expect(slot).toContainText('Booked');
});

test('slot action panel is fixed above the bottom edge on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: NOW });

  await page.goto('/book');
  await page.getByRole('link', { name: /Intro call/ }).click();

  const panel = page.locator('.card-actions');
  await expect(panel).toHaveCSS('position', 'fixed');

  const box = await panel.boundingBox();
  expect(box).not.toBeNull();
  expect(844 - (box!.y + box!.height)).toBeGreaterThanOrEqual(12);
});

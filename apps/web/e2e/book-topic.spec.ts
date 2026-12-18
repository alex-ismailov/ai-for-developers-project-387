import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

import { eventTypeIdByTitle } from './event-type-id';

const NOW = new Date('2026-03-31T00:00:00Z');
const API_BASE_URL = 'http://127.0.0.1:8010';
const GUEST_TIME_ZONE = 'Australia/Brisbane';

// Dedicated local days (UTC+10) so the three scenarios never race each other
// and do not collide with the existing booking/SLOT_TAKEN specs.
const DAY_7_FROM = '2026-04-06T14:00:00Z';
const DAY_7_TO = '2026-04-07T14:00:00Z';
const DAY_8_FROM = '2026-04-07T14:00:00Z';
const DAY_8_TO = '2026-04-08T14:00:00Z';
const DAY_9_FROM = '2026-04-08T14:00:00Z';
const DAY_9_TO = '2026-04-09T14:00:00Z';

const localTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: GUEST_TIME_ZONE,
  }).format(new Date(iso));

const freeStarts = async (request: APIRequestContext, eventTypeId: string, from: string, to: string) => {
  const response = await request.get(`${API_BASE_URL}/api/v1/availability`, {
    params: { eventTypeId, from, to },
  });
  expect(response.ok()).toBe(true);
  const { starts } = (await response.json()) as { starts: string[] };
  return starts;
};

const pickDayInSlotPage = async (page: Page, day: number) => {
  await page.getByRole('button', { name: 'Go to the Next Month' }).click();
  await page.locator('button', { hasText: new RegExp(`^${day}$`) }).click();
};

const openConfirmForStart = async (page: Page, eventTypeId: string, day: number, start: string) => {
  await page.goto(`/en/book/${eventTypeId}`);
  await pickDayInSlotPage(page, day);
  const slot = page.getByRole('button', { name: new RegExp(`^${localTime(start)}–`) });
  await expect(slot).toContainText('Free');
  await slot.click();
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Confirm your booking' })).toBeVisible();
};

test('guest books with a trimmed topic and owner sees it next to the booking', async ({ page, request }) => {
  const introCallId = await eventTypeIdByTitle(request, 'Intro call');
  await page.clock.install({ time: NOW });

  const starts = await freeStarts(request, introCallId, DAY_7_FROM, DAY_7_TO);
  const start = starts[0];
  expect(start).toBeDefined();
  if (!start) {
    return;
  }

  await openConfirmForStart(page, introCallId, 7, start);

  const topic = 'Подготовка к демо';
  const email = `topic-main-${Date.now()}@example.com`;
  await page.getByLabel('Name').fill('Ada Topic');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Conversation topic').fill(`  ${topic}  `);
  await page.getByRole('button', { name: 'Confirm booking' }).click();

  await expect(page.getByRole('heading', { name: "You're booked" })).toBeVisible();
  await expect(page.getByText('Your booking is confirmed.')).toBeVisible();

  await page.goto('/admin/bookings');
  const row = page.getByRole('listitem').filter({ hasText: email });
  await expect(row).toContainText('Ada Topic');
  await expect(row.getByTestId('booking-topic')).toHaveText(topic);
});

test('guest books with only spaces as topic and owner sees no topic or placeholder', async ({ page, request }) => {
  const introCallId = await eventTypeIdByTitle(request, 'Intro call');
  await page.clock.install({ time: NOW });

  const starts = await freeStarts(request, introCallId, DAY_8_FROM, DAY_8_TO);
  const start = starts[0];
  expect(start).toBeDefined();
  if (!start) {
    return;
  }

  await openConfirmForStart(page, introCallId, 8, start);

  const email = `topic-empty-${Date.now()}@example.com`;
  await page.getByLabel('Name').fill('Grace Topicless');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Conversation topic').fill('   ');
  await page.getByRole('button', { name: 'Confirm booking' }).click();

  await expect(page.getByRole('heading', { name: "You're booked" })).toBeVisible();

  const listResponse = await request.get(`${API_BASE_URL}/api/v1/bookings`);
  expect(listResponse.ok()).toBe(true);
  const bookings = (await listResponse.json()) as Array<{ email: string; topic: string | null }>;
  expect(bookings.find(booking => booking.email === email)?.topic).toBeNull();

  await page.goto('/admin/bookings');
  const row = page.getByRole('listitem').filter({ hasText: email });
  await expect(row).toContainText('Grace Topicless');
  await expect(row.getByTestId('booking-topic')).toHaveCount(0);
});

test('overlapping booking with or without a topic is 409 SLOT_TAKEN and creates no duplicate', async ({ request }) => {
  const introCallId = await eventTypeIdByTitle(request, 'Intro call');
  const starts = await freeStarts(request, introCallId, DAY_9_FROM, DAY_9_TO);
  const start = starts[0];
  expect(start).toBeDefined();
  if (!start) {
    return;
  }

  const first = await request.post(`${API_BASE_URL}/api/v1/bookings`, {
    data: {
      eventTypeId: introCallId,
      start,
      name: 'Ada Topic',
      email: `topic-negative-${Date.now()}@example.com`,
      topic: 'Initial topic',
    },
  });
  expect(first.status()).toBe(201);

  const duplicateWithTopic = await request.post(`${API_BASE_URL}/api/v1/bookings`, {
    data: {
      eventTypeId: introCallId,
      start,
      name: 'Grace Duplicate',
      email: 'grace.duplicate@example.com',
      topic: 'Another topic',
    },
  });
  expect(duplicateWithTopic.status()).toBe(409);
  expect((await duplicateWithTopic.json()).code).toBe('SLOT_TAKEN');

  const duplicateWithoutTopic = await request.post(`${API_BASE_URL}/api/v1/bookings`, {
    data: {
      eventTypeId: introCallId,
      start,
      name: 'Grace Duplicate',
      email: 'grace.duplicate@example.com',
    },
  });
  expect(duplicateWithoutTopic.status()).toBe(409);
  expect((await duplicateWithoutTopic.json()).code).toBe('SLOT_TAKEN');

  const listResponse = await request.get(`${API_BASE_URL}/api/v1/bookings`);
  expect(listResponse.ok()).toBe(true);
  const bookings = (await listResponse.json()) as Array<{ start: string; topic: string | null }>;
  const matching = bookings.filter(booking => booking.start === start);
  expect(matching).toHaveLength(1);
  expect(matching[0]?.topic).toBe('Initial topic');
});

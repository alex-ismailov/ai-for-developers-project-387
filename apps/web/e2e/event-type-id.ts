import { expect, type APIRequestContext } from '@playwright/test';

const API_BASE_URL = 'http://127.0.0.1:8010';

type EventTypeSummary = {
  id: string;
  title: string;
};

export const eventTypeIdByTitle = async (request: APIRequestContext, title: string): Promise<string> => {
  const response = await request.get(`${API_BASE_URL}/api/v1/event-types`);
  expect(response.ok()).toBe(true);
  const eventTypes = (await response.json()) as EventTypeSummary[];
  const match = eventTypes.find(eventType => eventType.title === title);
  if (!match) {
    throw new Error(`no event type titled ${title}`);
  }
  return match.id;
};

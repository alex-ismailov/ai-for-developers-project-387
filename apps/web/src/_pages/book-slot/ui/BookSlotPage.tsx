import { notFound } from 'next/navigation';

import { fetchEventType } from '@/entities/event-type';

import { SlotSelection } from './SlotSelection';

type BookSlotPageProps = PageProps<'/[locale]/book/[eventTypeId]'>;

export const BookSlotPage = async ({ params }: BookSlotPageProps) => {
  const { eventTypeId } = await params;

  const eventType = await fetchEventType(eventTypeId);

  if (!eventType) {
    notFound();
  }

  return <SlotSelection eventType={eventType} />;
};

'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { buildSlotRows, fetchAvailability, type SlotRow } from '@/entities/availability';
import type { EventType } from '@/shared/api';
import { getCalendarWindow } from '@/shared/lib/booking';
import {
  formatLocalDate,
  formatTimeZoneOffset,
  getTimeZone,
  localDayUtcRange,
  startOfLocalDay,
  useLocalTimeZone,
  useTimeRangeFormatter,
} from '@/shared/lib/dates';
import { getNow } from '@/shared/lib/now';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { Calendar } from '@/shared/ui/Calendar';
import { Card, CardActions, CardBody, CardTitle } from '@/shared/ui/Card';
import { Link } from '@/shared/ui/Link';
import { PageContainer } from '@/shared/ui/PageContainer';
import { Skeleton } from '@/shared/ui/Skeleton';

interface SlotSelectionProps {
  eventType: EventType;
}

const SLOT_COLUMN = 'lg:flex-y-grow lg:min-w-0 lg:basis-0 lg:overflow-hidden';
const SLOT_COLUMN_BODY = 'lg:flex-y-grow lg:min-h-0';
const SLOT_COLUMN_CONTENT = 'flex-y lg:flex-y-grow gap-2 lg:overflow-y-auto';

const ChosenValue = ({ label, children }: { label: string; children: ReactNode }) => (
  <Card className='bg-base-200'>
    <CardBody className='gap-2 p-4'>
      <p className='text-sm font-medium'>{label}</p>
      {children}
    </CardBody>
  </Card>
);

export const SlotSelection = ({ eventType }: SlotSelectionProps) => {
  const t = useTranslations('pages.bookSlot');
  const locale = useLocale();
  const timeZone = useLocalTimeZone();

  const todayStart = useMemo(() => (timeZone ? startOfLocalDay(getNow(), timeZone) : undefined), [timeZone]);
  const [pickedDay, setPickedDay] = useState<Date | undefined>();
  const [visibleMonth, setVisibleMonth] = useState<Date | undefined>();
  const [selectedStart, setSelectedStart] = useState<string | undefined>();
  const [rows, setRows] = useState<SlotRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const selectedDay = pickedDay ?? todayStart;
  const month = visibleMonth ?? selectedDay;

  const handleDaySelect = (day: Date | undefined) => {
    if (!day) {
      return;
    }

    setPickedDay(day);
    setVisibleMonth(day);
    setSelectedStart(undefined);
    setRows([]);
    setError(false);
    setLoading(true);
  };

  useEffect(() => {
    if (!selectedDay || !timeZone) {
      return;
    }

    // The queried range is the selected *local* day expressed as UTC bounds
    // (spec #12: the client converts the guest's local day to UTC, the server
    // only ever sees UTC instants). `localDayUtcRange` gives the clean
    // half-open `[from, to)`.
    const { from, to } = localDayUtcRange(selectedDay, timeZone);

    let cancelled = false;

    fetchAvailability({ eventTypeId: eventType.id, from: from.toISOString(), to: to.toISOString() })
      .then(availability => {
        if (cancelled) return;
        setRows(
          buildSlotRows({
            starts: availability.starts,
            occupied: availability.occupied,
            durationMinutes: eventType.durationMinutes,
          })
        );
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDay, timeZone, eventType.id, eventType.durationMinutes]);

  const tz = timeZone ?? getTimeZone();
  const { formatRange, formatRangeWithOffset } = useTimeRangeFormatter(tz);
  const formatDay = (day: Date) => formatLocalDate(day, 'ddd, D MMM YYYY', locale, tz);
  const rowOffsets = rows.map(row => formatTimeZoneOffset(row.start, tz, locale));
  const uniformOffset =
    rowOffsets.length > 0 && rowOffsets.every(offset => offset === rowOffsets[0]) ? rowOffsets[0] : undefined;
  const calendarWindow = timeZone ? getCalendarWindow(getNow(), timeZone) : null;
  const chosenRow = rows.find(row => row.status === 'free' && row.start === selectedStart);
  const continueHref = chosenRow ? `/book/${eventType.id}/${encodeURIComponent(chosenRow.start)}` : undefined;

  return (
    <PageContainer className='lg:slot-page-h items-stretch max-lg:pb-24 lg:min-h-0 lg:overflow-hidden'>
      <div className='flex-y lg:flex-y-grow mx-auto w-full max-w-6xl gap-8 lg:min-h-0 lg:overflow-hidden'>
        <h1 className='text-base-content text-3xl font-bold tracking-tight'>{eventType.title}</h1>

        <div className='flex-y lg:flex-x gap-8 lg:min-h-0 lg:flex-1'>
          <Card variant='border' className={SLOT_COLUMN}>
            <CardBody className={SLOT_COLUMN_BODY}>
              <CardTitle>{eventType.title}</CardTitle>
              <div className={SLOT_COLUMN_CONTENT}>
                <Badge size='sm' variant='soft'>
                  {t('durationMinutes', { minutes: eventType.durationMinutes })}
                </Badge>
                {/* Wrapped so daisyUI's `.card-body p { flex-grow: 1 }` cannot
                    turn the description into a spacer inside the growing
                    column and push the chosen date/time to the bottom. */}
                <div>
                  <p className='text-base-content/70'>{eventType.description}</p>
                </div>
                <ChosenValue label={t('selectedDate')}>
                  {selectedDay ? <p>{formatDay(selectedDay)}</p> : <Skeleton className='h-6 w-40' />}
                </ChosenValue>
                <ChosenValue label={t('selectedTime')}>
                  <p>{chosenRow ? formatRangeWithOffset(chosenRow.start, chosenRow.end) : t('noTime')}</p>
                </ChosenValue>
              </div>
            </CardBody>
          </Card>

          <Card variant='border' className={SLOT_COLUMN}>
            <CardBody className={SLOT_COLUMN_BODY}>
              <CardTitle>{t('pickDay')}</CardTitle>
              <div className={SLOT_COLUMN_CONTENT}>
                {timeZone && month ? (
                  <Calendar
                    mode='single'
                    required
                    month={month}
                    onMonthChange={setVisibleMonth}
                    selected={selectedDay}
                    className='self-center'
                    timeZone={timeZone}
                    disabled={
                      calendarWindow ? { before: calendarWindow.firstDay, after: calendarWindow.lastDay } : undefined
                    }
                    onSelect={handleDaySelect}
                  />
                ) : (
                  <Skeleton className='h-72 w-full' />
                )}
              </div>
            </CardBody>
          </Card>

          <Card variant='border' className={SLOT_COLUMN}>
            <CardBody className={SLOT_COLUMN_BODY}>
              <CardTitle>{t('slots')}</CardTitle>
              {selectedDay && !loading && !error && uniformOffset ? (
                <p className='text-base-content/70 text-sm'>{t('timeZone', { offset: uniformOffset })}</p>
              ) : null}

              <div className={SLOT_COLUMN_CONTENT}>
                {(!selectedDay || loading) && (
                  <div className='flex-y gap-2'>
                    <Skeleton className='h-10 w-full' />
                    <Skeleton className='h-10 w-full' />
                    <Skeleton className='h-10 w-full' />
                  </div>
                )}

                {selectedDay && !loading && error && <p className='text-error'>{t('error')}</p>}

                {selectedDay && !loading && !error && rows.length === 0 && (
                  <p className='text-base-content/70'>{t('empty')}</p>
                )}

                {selectedDay && !loading && !error && rows.length > 0 && (
                  <ul className='flex-y gap-2'>
                    {rows.map(row => (
                      <li key={`${row.start}-${row.status}`}>
                        <Button
                          type='button'
                          variant='ghost'
                          shape='block'
                          className='justify-between'
                          disabled={row.status === 'occupied'}
                          aria-pressed={row.status === 'free' ? selectedStart === row.start : undefined}
                          state={selectedStart === row.start ? 'active' : 'default'}
                          onClick={() => {
                            if (row.status === 'free') {
                              setSelectedStart(row.start);
                            }
                          }}
                        >
                          <span className='font-medium tabular-nums'>
                            {uniformOffset
                              ? formatRange(row.start, row.end)
                              : formatRangeWithOffset(row.start, row.end)}
                          </span>
                          <Badge size='sm' color={row.status === 'free' ? 'success' : 'neutral'}>
                            {row.status === 'free' ? t('free') : t('occupied')}
                          </Badge>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <CardActions className='bg-base-100 fixed inset-x-6 bottom-(--page-pb) z-20 flex-nowrap gap-2 lg:static lg:z-auto lg:mt-4'>
                <Link href='/book' className='btn btn-outline flex-1'>
                  {t('back')}
                </Link>
                {continueHref ? (
                  <Link href={continueHref} className='btn btn-primary flex-1'>
                    {t('continue')}
                  </Link>
                ) : (
                  <Button type='button' color='primary' className='flex-1' disabled>
                    {t('continue')}
                  </Button>
                )}
              </CardActions>
            </CardBody>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
};

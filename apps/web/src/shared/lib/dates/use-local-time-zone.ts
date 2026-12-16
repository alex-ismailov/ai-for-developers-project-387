'use client';

import dayjs from 'dayjs';
import { useEffect, useSyncExternalStore } from 'react';

import { getTimeZone } from './timezone';

const subscribe = () => () => {};
const getSnapshot = () => getTimeZone();
const getServerSnapshot = () => undefined;

export const useLocalTimeZone = () => {
  const timeZone = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    if (timeZone) {
      dayjs.tz.setDefault(timeZone);
    }
  }, [timeZone]);

  return timeZone;
};

export type SlotStatus = 'free' | 'occupied';

export interface SlotRow {
  start: string;
  end: string;
  status: SlotStatus;
}

export interface BuildSlotRowsInput {
  starts: string[];
  occupied: Array<{ start: string; end: string }>;
  durationMinutes: number;
}

// The API emits strict UTC instants without a millisecond suffix
// (e.g. `2026-03-31T09:00:00Z`), so `Date#toISOString()` (`.000Z`) would drift
// from that format. Adding minutes in UTC and re-serializing keeps rows
// comparable and sortable by their canonical string form.
const addMinutesUtc = (start: string, minutes: number): string => {
  const date = new Date(start);
  date.setUTCMinutes(date.getUTCMinutes() + minutes);
  return `${date.toISOString().slice(0, 19)}Z`;
};

export const buildSlotRows = ({ starts, occupied, durationMinutes }: BuildSlotRowsInput): SlotRow[] => {
  const freeRows: SlotRow[] = starts.map(start => ({
    start,
    end: addMinutesUtc(start, durationMinutes),
    status: 'free',
  }));

  const occupiedRows: SlotRow[] = occupied.map(({ start, end }) => ({ start, end, status: 'occupied' }));

  return [...freeRows, ...occupiedRows].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
};

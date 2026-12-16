"""Pure slot/availability logic (spec #12, "Модель слотов и окно записи" and
"Правила занятости и конфликтов"). No DB/HTTP: `now` and any booked intervals
are passed in as plain arguments so this module is unit-testable in isolation
and reusable from both `GET /availability` (this ticket, #16) and
`POST /bookings` (#17, which MUST reuse `intervals_overlap` for its own
conflict check and DB `EXCLUDE` constraint).
"""

from datetime import datetime, timedelta

BOOKING_WINDOW_DAYS = 14
# Owner's working day is 09:00–18:00 America/La_Paz (UTC−4, no DST), stored
# and compared as UTC instants: 13:00–22:00 UTC. A slot must start at or after
# 13:00 UTC and end at or before 22:00 UTC.
WORKING_HOURS_START_HOUR = 13
WORKING_HOURS_END_HOUR = 22

Interval = tuple[datetime, datetime]


def intervals_overlap(
    start: datetime, end: datetime, other_start: datetime, other_end: datetime
) -> bool:
    """The canonical half-open-interval `[start, end)` overlap predicate
    (spec #12, "Правила занятости и конфликтов"): partial/full overlap is a
    conflict, back-to-back adjacency (`end == other_start`) is not.
    """
    return start < other_end and other_start < end


def booking_window(now: datetime) -> Interval:
    """`[today 00:00 UTC, +14 calendar days)` — recomputed from `now` on
    every call, per spec: "«сегодня» и границы считаются в UTC, пересчитываются
    на каждый запрос".
    """
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    return start, start + timedelta(days=BOOKING_WINDOW_DAYS)


def working_hours_for_day(day_start_midnight: datetime) -> Interval:
    start = day_start_midnight.replace(
        hour=WORKING_HOURS_START_HOUR, minute=0, second=0, microsecond=0
    )
    end = day_start_midnight.replace(
        hour=WORKING_HOURS_END_HOUR, minute=0, second=0, microsecond=0
    )
    return start, end


def _free_gaps(
    day_start: datetime, day_end: datetime, booked: list[Interval]
) -> list[Interval]:
    """Subtract `booked` intervals overlapping `[day_start, day_end)` from the
    working-hours day, returning the remaining free sub-intervals in order.
    Each gap keeps its own start, so slicing below starts from the gap's own
    beginning rather than a fixed :00/:30 grid (spec: "свободный промежуток
    режется от своего начала").
    """
    relevant = sorted(
        iv for iv in booked if intervals_overlap(iv[0], iv[1], day_start, day_end)
    )
    gaps: list[Interval] = []
    cursor = day_start
    for start, end in relevant:
        clipped_start = max(start, day_start)
        clipped_end = min(end, day_end)
        if clipped_start > cursor:
            gaps.append((cursor, clipped_start))
        cursor = max(cursor, clipped_end)
    if cursor < day_end:
        gaps.append((cursor, day_end))
    return gaps


def _slice_gap(
    gap_start: datetime,
    gap_end: datetime,
    step: timedelta,
    now: datetime,
    range_from: datetime,
    range_to: datetime,
) -> list[datetime]:
    starts: list[datetime] = []
    cursor = gap_start
    while cursor + step <= gap_end:
        if cursor >= now and range_from <= cursor < range_to:
            starts.append(cursor)
        cursor += step
    return starts


def generate_slot_starts(
    range_from: datetime,
    range_to: datetime,
    duration_minutes: int,
    now: datetime,
    booked: list[Interval] | None = None,
) -> list[datetime]:
    """Free slot starts within `[range_from, range_to)`, clipped to the
    14-day booking window and 13:00-22:00 UTC working hours, stepped by
    `duration_minutes` from the start of each free gap, strictly future
    (`start >= now`). Sorted ascending.
    """
    booked = booked or []
    step = timedelta(minutes=duration_minutes)
    window_start, window_end = booking_window(now)
    lo = max(range_from, window_start)
    hi = min(range_to, window_end)
    if lo >= hi:
        return []

    starts: list[datetime] = []
    day = lo.replace(hour=0, minute=0, second=0, microsecond=0)
    while day < hi:
        day_start, day_end = working_hours_for_day(day)
        if day_end > lo and day_start < hi:
            for gap_start, gap_end in _free_gaps(day_start, day_end, booked):
                starts.extend(_slice_gap(gap_start, gap_end, step, now, lo, hi))
        day += timedelta(days=1)
    return sorted(starts)


def is_start_on_step(
    start: datetime, duration_minutes: int, booked: list[Interval] | None = None
) -> bool:
    """Whether `start` lies on the type's step grid for its working day.

    The grid is "each free gap sliced from its own start by `duration_minutes`"
    (spec #12, "Модель слотов и окно записи"), NOT a fixed :00/:30 grid: a
    booking ending at T shifts the following free gap to start at T, so e.g.
    after a 13:00-13:15 booking a 30-min type offers 13:15, 13:45, … — 13:30 is
    off-step. Called only after the overlap check, so `booked` never contains
    an interval that overlaps `start` itself.
    """
    booked = booked or []
    step = timedelta(minutes=duration_minutes)
    day_start = start.replace(hour=0, minute=0, second=0, microsecond=0)
    work_start, work_end = working_hours_for_day(day_start)
    for gap_start, gap_end in _free_gaps(work_start, work_end, booked):
        cursor = gap_start
        while cursor + step <= gap_end:
            if cursor == start:
                return True
            cursor += step
    return False


def compute_occupied(
    range_from: datetime, range_to: datetime, booked: list[Interval] | None = None
) -> list[Interval]:
    """Booked intervals overlapping `[range_from, range_to)`, clipped to it,
    one row per booking (spec: "занятая бронь — одна строка своей длины"),
    sorted by start.
    """
    booked = booked or []
    occupied = [
        (max(start, range_from), min(end, range_to))
        for start, end in booked
        if intervals_overlap(start, end, range_from, range_to)
    ]
    return sorted(occupied, key=lambda interval: interval[0])


def compute_availability(
    range_from: datetime,
    range_to: datetime,
    duration_minutes: int,
    now: datetime,
    booked: list[Interval] | None = None,
) -> tuple[list[datetime], list[Interval]]:
    """`(starts, occupied)` for `GET /availability` — both sorted by start.

    Both halves are clipped to the same effective range: the queried
    `[range_from, range_to)` intersected with the 14-day booking window. A
    booking whose start is already in the past (`start < now`) is never shown
    (spec #12: past bookings are stored but "нигде не показываются"), so a
    past or out-of-window query yields `([], [])` even when the DB holds rows
    there. Occupied rows are not clipped to `now`, only filtered by it, so a
    visible booking keeps its own length.
    """
    booked = booked or []
    window_start, window_end = booking_window(now)
    effective_start = max(range_from, window_start)
    effective_end = min(range_to, window_end)
    if effective_start >= effective_end:
        return [], []

    starts = generate_slot_starts(range_from, range_to, duration_minutes, now, booked)
    future_booked = [(start, end) for start, end in booked if start >= now]
    occupied = compute_occupied(effective_start, effective_end, future_booked)
    return starts, occupied

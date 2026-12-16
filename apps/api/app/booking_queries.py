"""Shared request-to-DB plumbing for the booking routes.

`eventTypeId` parsing and "booked intervals overlapping a UTC range" are used by
both `GET /availability` and `POST /bookings`, so they live here instead of
being copied into each router.
"""

import uuid
from datetime import datetime

from sqlmodel import Session, select

from app.errors import ApiError
from app.models.booking import Booking
from app.scheduling import Interval


def parse_event_type_id(value: str) -> uuid.UUID:
    try:
        return uuid.UUID(value)
    except ValueError as exc:
        raise ApiError(
            422, "INVALID_FIELD", f"'eventTypeId' must be a UUID: {value!r}"
        ) from exc


def load_booked_intervals(
    session: Session, range_from: datetime, range_to: datetime
) -> list[Interval]:
    """Booked `[start, end)` intervals overlapping `[range_from, range_to)`."""
    return [
        (booking.start, booking.end_at)
        for booking in session.exec(
            select(Booking).where(Booking.start < range_to, Booking.end_at > range_from)
        )
    ]

from datetime import datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Query

from app.booking_queries import load_booked_intervals, parse_event_type_id
from app.clock import get_now, parse_strict_utc
from app.database import SessionDep
from app.errors import ApiError
from app.models.availability import Availability, OccupiedInterval
from app.models.event_type import EventType
from app.scheduling import compute_availability

router = APIRouter(prefix="/api/v1", tags=["Availability"])


def _parse_range_bound(value: str) -> datetime:
    try:
        return parse_strict_utc(value)
    except ValueError as exc:
        raise ApiError(
            422,
            "INVALID_FIELD",
            f"'from'/'to' must be a strict UTC instant (…Z): {value!r}",
        ) from exc


@router.get("/availability")
def get_availability(
    session: SessionDep,
    event_type_id: Annotated[str, Query(alias="eventTypeId")],
    range_from: Annotated[str, Query(alias="from")],
    range_to: Annotated[str, Query(alias="to")],
) -> Availability:
    event_type_uuid = parse_event_type_id(event_type_id)

    from_dt = _parse_range_bound(range_from)
    to_dt = _parse_range_bound(range_to)
    if not from_dt < to_dt:
        raise ApiError(422, "INVALID_FIELD", "'from' must be strictly before 'to'")

    event_type = session.get(EventType, event_type_uuid)
    if event_type is None:
        raise ApiError(
            404, "EVENT_TYPE_NOT_FOUND", f"No event type with id {event_type_id!r}"
        )

    # Wire real bookings into the availability computation. To slice the
    # free-gap grid correctly (a booking ending at T shifts the following gap
    # to start at T), `booked` must include every booking on each day touched
    # by `[from, to)`, not just those strictly overlapping it — so expand to
    # full-day bounds before querying. `compute_availability` clips both
    # `occupied` and `starts` back down to `[from, to)`.
    query_from = from_dt.replace(hour=0, minute=0, second=0, microsecond=0)
    query_to = to_dt.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(
        days=1
    )
    booked = load_booked_intervals(session, query_from, query_to)

    starts, occupied = compute_availability(
        from_dt, to_dt, event_type.duration_minutes, get_now(), booked=booked
    )

    return Availability(
        starts=starts,
        occupied=[OccupiedInterval(start=start, end=end) for start, end in occupied],
    )

"""`POST /bookings` (spec #12, "Форма API" / "Правила занятости и конфликтов").

Validation is deliberately ordered to return the *first* violation with its
stable `code`. Two notes on that order:

- The overlap check runs *before* the off-step check. The spec's grid example
  ("после брони 13:00–13:15 тип 30 минут … 13:00 → SLOT_TAKEN, 13:30 →
  START_OFF_STEP") requires a start that overlaps an existing booking to report
  `SLOT_TAKEN`, even though that same start would otherwise be off the shifted
  free-gap grid. So conflict wins over off-step.
- `name`/`email` are validated after the time/conflict checks, so a bad time
  never gets masked by an `INVALID_FIELD` for the guest's details.
"""

from datetime import timedelta

from fastapi import APIRouter
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy.exc import IntegrityError
from sqlmodel import col, select

from app.booking_queries import load_booked_intervals, parse_event_type_id
from app.clock import get_now, parse_strict_utc
from app.database import SessionDep
from app.errors import ApiError
from app.models.booking import (
    Booking,
    BookingCreate,
    BookingEventTypeSummary,
    BookingRead,
    BookingWithEventType,
)
from app.models.event_type import EventType
from app.scheduling import (
    booking_window,
    intervals_overlap,
    is_start_on_step,
    working_hours_for_day,
)

router = APIRouter(prefix="/api/v1", tags=["Bookings"])

# Postgres `exclusion_violation` SQLSTATE: raised by the EXCLUDE gist constraint
# when a concurrent/racing insert overlaps an existing booking. Indistinguishable
# from a normal conflict → 409 SLOT_TAKEN (spec #12, "23P01 → 409").
EXCLUSION_VIOLATION_SQLSTATE = "23P01"

# `pydantic.EmailStr` (email-validator under the hood, no deliverability/DNS
# checks) is the authoritative email check, matching FastAPI's own validation.
_email_validator = TypeAdapter(EmailStr)

MAX_TOPIC_LENGTH = 200


def _normalize_topic(value: str | None) -> str | None:
    if value is None:
        return None
    topic = value.strip()
    if not topic:
        return None
    if len(topic) > MAX_TOPIC_LENGTH:
        raise ApiError(
            422,
            "INVALID_FIELD",
            f"'topic' must be at most {MAX_TOPIC_LENGTH} characters.",
        )
    return topic


@router.post("/bookings", status_code=201)
def create_booking(body: BookingCreate, session: SessionDep) -> BookingRead:
    # `start` must be a strict UTC instant (`…Z`), before anything else.
    try:
        start = parse_strict_utc(body.start)
    except ValueError as exc:
        raise ApiError(
            422,
            "INVALID_FIELD",
            f"'start' must be a strict UTC instant (…Z): {body.start!r}",
        ) from exc

    event_type_id = parse_event_type_id(body.event_type_id)

    event_type = session.get(EventType, event_type_id)
    if event_type is None:
        raise ApiError(
            404, "EVENT_TYPE_NOT_FOUND", f"No event type with id {event_type_id}"
        )

    duration_minutes = event_type.duration_minutes
    end = start + timedelta(minutes=duration_minutes)

    now = get_now()

    if start < now:
        raise ApiError(422, "START_IN_PAST", "The slot start is in the past.")

    window_start, window_end = booking_window(now)
    if not window_start <= start < window_end:
        raise ApiError(
            422,
            "START_OUTSIDE_WINDOW",
            "The slot start is outside the 14-day booking window.",
        )

    # The slot must sit entirely within the working day (13:00-22:00 UTC).
    day_start = start.replace(hour=0, minute=0, second=0, microsecond=0)
    work_start, work_end = working_hours_for_day(day_start)
    if start < work_start or end > work_end:
        raise ApiError(
            422,
            "START_OUTSIDE_HOURS",
            "The slot is not fully within working hours (13:00-22:00 UTC).",
        )

    if not body.name.strip():
        raise ApiError(422, "INVALID_FIELD", "'name' must not be empty.")

    try:
        _email_validator.validate_python(body.email)
    except ValidationError as exc:
        raise ApiError(
            422, "INVALID_FIELD", "'email' must be a valid address."
        ) from exc

    topic = _normalize_topic(body.topic)

    # Bookings overlapping the day drive both the conflict and off-step checks.
    day_end = day_start + timedelta(days=1)
    booked = load_booked_intervals(session, day_start, day_end)

    # Canonical half-open overlap predicate (spec #12), pre-insert fast path;
    # the DB EXCLUDE constraint below is the authoritative concurrency net.
    if any(intervals_overlap(start, end, b_start, b_end) for b_start, b_end in booked):
        raise ApiError(409, "SLOT_TAKEN", "The requested slot is already taken.")

    if not is_start_on_step(start, duration_minutes, booked):
        raise ApiError(
            422,
            "START_OFF_STEP",
            "The slot start is not on the event type's step grid.",
        )

    booking = Booking(
        event_type_id=event_type_id,
        start=start,
        end_at=end,
        name=body.name.strip(),
        email=body.email,
        topic=topic,
    )
    session.add(booking)
    try:
        session.commit()
    except IntegrityError as exc:
        # A losing concurrent insert (or a repeat submission racing past the
        # pre-insert check) violates the EXCLUDE gist constraint → 23P01 → 409.
        if getattr(exc.orig, "sqlstate", None) == EXCLUSION_VIOLATION_SQLSTATE:
            raise ApiError(
                409, "SLOT_TAKEN", "The requested slot is already taken."
            ) from exc
        raise
    session.refresh(booking)

    return BookingRead(
        id=booking.id,
        event_type_id=booking.event_type_id,
        start=booking.start,
        name=booking.name,
        email=booking.email,
        topic=booking.topic,
    )


@router.get("/bookings")
def list_bookings(session: SessionDep) -> list[BookingWithEventType]:
    """The owner's upcoming meetings: future bookings only, `start` ascending.

    `now` comes from the `get_now` seam (spec #12) so "past" is the same
    absolute instant for every observer. Past rows stay stored but never appear
    here (spec: "прошедшие … нигде не показываются").
    """
    rows = session.exec(
        select(Booking, EventType)
        .join(EventType, col(Booking.event_type_id) == col(EventType.id))
        .where(col(Booking.start) >= get_now())
        .order_by(col(Booking.start))
    ).all()

    return [
        BookingWithEventType(
            id=booking.id,
            event_type_id=booking.event_type_id,
            start=booking.start,
            name=booking.name,
            email=booking.email,
            topic=booking.topic,
            event_type=BookingEventTypeSummary(
                id=event_type.id,
                title=event_type.title,
                duration_minutes=event_type.duration_minutes,
            ),
        )
        for booking, event_type in rows
    ]

"""Booking model (spec #12, "Сущности и данные" / "Правила занятости и конфликтов").

A booking stores the guest's chosen slot: `start` plus the event type's
`duration_minutes` as a materialized `end_at` column, plus an optional
guest-provided `topic`. `end_at` is NOT part of the public API
(`{id, eventTypeId, start, name, email, topic}`) but MUST be a real,
stored column so the `EXCLUDE USING gist (tstzrange(start, end_at, '[)') WITH &&)`
constraint can reject overlapping intervals at the database level, even across
concurrent inserts (spec #12: "пересечение запрещено декларативно на уровне БД").

Why `end_at` is materialized rather than a DB-generated column: Postgres cannot
express a cross-table generated column (`start + event_type.duration_minutes`),
and event types are only ever created (never edited), so `start + duration`
computed at insert time is exactly "the duration at booking time" per the
spec's "типы встреч только создаются" note. The route looks up the event type
anyway (404 + duration), computes `end_at`, and inserts it explicitly; the
EXCLUDE constraint then enforces non-overlap authoritatively.
"""

import uuid
from datetime import datetime

from pydantic import ConfigDict
from pydantic.alias_generators import to_camel
from sqlmodel import Field, SQLModel
from sqlmodel.sql.sqltypes import UTCDateTime


class Booking(SQLModel, table=True):
    """A guest's booked slot, keyed to an event type.

    Field names/types mirror `contract/main.tsp`'s `Booking` model, plus the
    derived `end_at` column that is never exposed via the API.
    """

    __tablename__ = "booking"

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)  # ty: ignore[invalid-assignment]

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    event_type_id: uuid.UUID = Field(foreign_key="event_type.id", index=True)
    start: datetime = Field(sa_type=UTCDateTime)
    end_at: datetime = Field(sa_type=UTCDateTime)
    name: str
    email: str
    topic: str | None = Field(default=None)


class BookingCreate(SQLModel):
    """`POST /bookings` request body (spec #12, "Форма API").

    `start` is accepted as a string so the route can enforce the strict-UTC
    `…Z` rule via `parse_strict_utc` before any other validation, and `name`/
    `email` are plain strings so the route can order their validation after the
    time/conflict checks (spec: name/email violations are `INVALID_FIELD`, but
    must not mask a more specific time/conflict code).
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)  # ty: ignore[invalid-assignment]

    event_type_id: str
    start: str
    name: str
    email: str
    topic: str | None = None


class BookingRead(SQLModel):
    """`POST /bookings` response (`{id, eventTypeId, start, name, email, topic}`).

    Deliberately omits `end_at` (spec: "Booking без end в API").
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)  # ty: ignore[invalid-assignment]

    id: uuid.UUID
    event_type_id: uuid.UUID
    start: datetime
    name: str
    email: str
    topic: str | None = None


class BookingEventTypeSummary(SQLModel):
    """The event-type slice nested in `GET /bookings` rows.

    The owner's list only needs the type's title and duration (spec #12:
    `eventType: {id, title, durationMinutes}`), not the full `EventType`.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)  # ty: ignore[invalid-assignment]

    id: uuid.UUID
    title: str
    duration_minutes: int


class BookingWithEventType(SQLModel):
    """`GET /bookings` row (`{id, eventTypeId, start, name, email, topic,
    eventType: {id, title, durationMinutes}}`).
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)  # ty: ignore[invalid-assignment]

    id: uuid.UUID
    event_type_id: uuid.UUID
    start: datetime
    name: str
    email: str
    topic: str | None = None
    event_type: BookingEventTypeSummary

"""Deterministic seed data: the one source of truth for both the running app
and the test/e2e fixtures (spec #12, "единый детерминированный seed-модуль").
"""

from datetime import UTC, datetime

from sqlmodel import Session, delete

from app.models.booking import Booking
from app.models.event_type import EventType

# Fixed timestamps so `ORDER BY created_at DESC` is deterministic across
# runs and environments, instead of depending on insertion order or `NOW()`.
# Ids are not pinned; Postgres assigns them with `gen_random_uuid()` (issue #25).
EVENT_TYPES: list[EventType] = [
    EventType(
        title="Intro call",
        description="A short introductory call to get to know each other.",
        duration_minutes=15,
        created_at=datetime(2026, 1, 1, 9, 0, tzinfo=UTC),
    ),
    EventType(
        title="Project review",
        description="A deep dive into your project's current state and next steps.",
        duration_minutes=30,
        created_at=datetime(2026, 1, 2, 9, 0, tzinfo=UTC),
    ),
    EventType(
        title="Strategy session",
        description="An extended working session covering roadmap and planning.",
        duration_minutes=60,
        created_at=datetime(2026, 1, 3, 9, 0, tzinfo=UTC),
    ),
]


def seed(session: Session) -> None:
    """Reset bookings and event types to the deterministic fixture set.

    Idempotent: safe to call repeatedly (e.g. once per test) because it
    truncates first. Bookings are deleted before event types to satisfy the
    `booking.event_type_id → event_type.id` foreign key.
    """
    session.exec(delete(Booking))
    session.exec(delete(EventType))
    for event_type in EVENT_TYPES:
        # Omit the unset id so the column default assigns it.
        session.add(EventType(**event_type.model_dump(exclude_unset=True)))
    session.commit()

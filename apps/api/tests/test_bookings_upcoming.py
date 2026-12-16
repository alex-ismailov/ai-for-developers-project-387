"""`GET /bookings` (spec #12, "Форма API" / "Хранение данных"; issue #18).

The owner's upcoming list is read-only: only future bookings (`start >= now`,
`now` from the `get_now` seam), sorted by `start` ascending, each carrying the
guest's name/email and a nested summary of the event type (`id`, `title`,
`durationMinutes`). Past rows stay in the database but are never returned.
"""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.config import settings
from app.database import engine
from app.models.booking import Booking


@pytest.fixture(autouse=True)
def _fixed_now(monkeypatch) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")


def create_booking(
    client: TestClient,
    event_type_id: str,
    start: str,
    name: str,
    email: str,
) -> None:
    response = client.post(
        "/api/v1/bookings",
        json={
            "eventTypeId": event_type_id,
            "start": start,
            "name": name,
            "email": email,
        },
    )
    assert response.status_code == 201


def insert_past_booking(event_type_id: str) -> None:
    """Bypass `POST /bookings` (which rejects past starts) to prove that a row
    already in the database is filtered out of the owner's upcoming list."""
    start = datetime(2026, 3, 30, 10, 0, tzinfo=UTC)
    with Session(engine) as session:
        session.add(
            Booking(
                event_type_id=uuid.UUID(event_type_id),
                start=start,
                end_at=start + timedelta(minutes=30),
                name="Past Guest",
                email="past@example.com",
            )
        )
        session.commit()


def test_upcoming_bookings_are_future_only_sorted_and_include_nested_type(
    client: TestClient, intro_call_id: str, project_review_id: str
) -> None:
    # Inserted out of chronological order so the assertion proves the query sort.
    create_booking(
        client,
        intro_call_id,
        "2026-03-31T15:00:00Z",
        "Grace Hopper",
        "grace@example.com",
    )
    create_booking(
        client, intro_call_id, "2026-03-31T13:00:00Z", "Ada Lovelace", "ada@example.com"
    )
    insert_past_booking(project_review_id)

    response = client.get("/api/v1/bookings")

    assert response.status_code == 200
    body = response.json()

    assert [booking["name"] for booking in body] == ["Ada Lovelace", "Grace Hopper"]
    assert [booking["start"] for booking in body] == [
        "2026-03-31T13:00:00Z",
        "2026-03-31T15:00:00Z",
    ]
    assert "Past Guest" not in [booking["name"] for booking in body]

    first = body[0]
    assert set(first) == {
        "id",
        "eventTypeId",
        "start",
        "name",
        "email",
        "eventType",
    }
    assert first["name"] == "Ada Lovelace"
    assert first["email"] == "ada@example.com"
    assert first["eventType"] == {
        "id": intro_call_id,
        "title": "Intro call",
        "durationMinutes": 15,
    }


def test_upcoming_bookings_empty_when_none_are_future(
    client: TestClient, project_review_id: str
) -> None:
    insert_past_booking(project_review_id)

    response = client.get("/api/v1/bookings")

    assert response.status_code == 200
    assert response.json() == []


def test_upcoming_bookings_include_booking_starting_exactly_now(
    client: TestClient, intro_call_id: str
) -> None:
    start = datetime(2026, 3, 31, 0, 0, tzinfo=UTC)
    with Session(engine) as session:
        session.add(
            Booking(
                id=uuid.UUID("44444444-4444-4444-4444-444444444444"),
                event_type_id=uuid.UUID(intro_call_id),
                start=start,
                end_at=start + timedelta(minutes=15),
                name="Now Guest",
                email="now@example.com",
            )
        )
        session.commit()

    response = client.get("/api/v1/bookings")

    assert response.status_code == 200
    assert [booking["name"] for booking in response.json()] == ["Now Guest"]

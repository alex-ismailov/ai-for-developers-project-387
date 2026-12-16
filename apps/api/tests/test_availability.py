import uuid
from datetime import UTC, datetime, timedelta

from api_assertions import assert_api_error
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.config import settings
from app.database import engine
from app.models.booking import Booking

UNKNOWN_EVENT_TYPE_ID = "99999999-9999-9999-9999-999999999999"


def test_returns_flat_starts_and_occupied_sorted_for_one_day(
    client: TestClient, monkeypatch, project_review_id: str
) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")

    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "2026-03-31T00:00:00Z",
            "to": "2026-04-01T00:00:00Z",
        },
    )

    assert r.status_code == 200
    body = r.json()
    assert body["occupied"] == []
    assert body["starts"][:3] == [
        "2026-03-31T13:00:00Z",
        "2026-03-31T13:30:00Z",
        "2026-03-31T14:00:00Z",
    ]
    assert body["starts"][-1] == "2026-03-31T21:30:00Z"
    assert body["starts"] == sorted(body["starts"])


def test_missing_from_or_to_is_invalid_field(
    client: TestClient, project_review_id: str
) -> None:
    r = client.get(
        "/api/v1/availability",
        params={"eventTypeId": project_review_id, "from": "2026-03-31T00:00:00Z"},
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_from_not_before_to_is_invalid_field(
    client: TestClient, project_review_id: str
) -> None:
    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "2026-03-31T12:00:00Z",
            "to": "2026-03-31T12:00:00Z",
        },
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_non_utc_offset_is_invalid_field(
    client: TestClient, project_review_id: str
) -> None:
    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "2026-03-31T00:00:00+03:00",
            "to": "2026-04-01T00:00:00Z",
        },
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_invalid_from_is_invalid_field(
    client: TestClient, project_review_id: str
) -> None:
    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "not-a-date",
            "to": "2026-04-01T00:00:00Z",
        },
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_invalid_event_type_id_is_invalid_field(client: TestClient) -> None:
    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": "not-a-uuid",
            "from": "2026-03-31T00:00:00Z",
            "to": "2026-04-01T00:00:00Z",
        },
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_range_outside_the_booking_window_is_empty(
    client: TestClient, monkeypatch, project_review_id: str
) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")

    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "2026-06-01T00:00:00Z",
            "to": "2026-06-02T00:00:00Z",
        },
    )

    assert r.status_code == 200
    assert r.json() == {"starts": [], "occupied": []}


def test_past_day_is_empty_even_with_a_stored_booking(
    client: TestClient, monkeypatch, project_review_id: str
) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")
    created = client.post(
        "/api/v1/bookings",
        json={
            "eventTypeId": project_review_id,
            "start": "2026-03-31T13:00:00Z",
            "name": "Ada Lovelace",
            "email": "ada@example.com",
        },
    )
    assert created.status_code == 201

    # Two weeks later the booking is both past and outside the booking window.
    monkeypatch.setattr(settings, "now_override", "2026-04-15T00:00:00Z")

    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "2026-03-31T00:00:00Z",
            "to": "2026-04-01T00:00:00Z",
        },
    )

    assert r.status_code == 200
    assert r.json() == {"starts": [], "occupied": []}


def test_future_out_of_window_query_is_empty_even_with_a_stored_booking(
    client: TestClient, monkeypatch, project_review_id: str
) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")
    start = datetime(2026, 5, 1, 9, 0, tzinfo=UTC)
    with Session(engine) as session:
        session.add(
            Booking(
                event_type_id=uuid.UUID(project_review_id),
                start=start,
                end_at=start + timedelta(minutes=30),
                name="Ada Lovelace",
                email="ada@example.com",
            )
        )
        session.commit()

    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "2026-05-01T00:00:00Z",
            "to": "2026-05-02T00:00:00Z",
        },
    )

    assert r.status_code == 200
    assert r.json() == {"starts": [], "occupied": []}


def test_unknown_event_type_is_404(client: TestClient) -> None:
    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": UNKNOWN_EVENT_TYPE_ID,
            "from": "2026-03-31T00:00:00Z",
            "to": "2026-04-01T00:00:00Z",
        },
    )

    assert_api_error(r, 404, "EVENT_TYPE_NOT_FOUND")


def test_availability_reflects_bookings_as_occupied(
    client: TestClient, monkeypatch, project_review_id: str
) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")

    created = client.post(
        "/api/v1/bookings",
        json={
            "eventTypeId": project_review_id,
            "start": "2026-03-31T13:00:00Z",
            "name": "Ada Lovelace",
            "email": "ada@example.com",
        },
    )
    assert created.status_code == 201

    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "2026-03-31T00:00:00Z",
            "to": "2026-04-01T00:00:00Z",
        },
    )

    assert r.status_code == 200
    body = r.json()
    assert body["occupied"] == [
        {"start": "2026-03-31T13:00:00Z", "end": "2026-03-31T13:30:00Z"}
    ]
    assert "2026-03-31T13:00:00Z" not in body["starts"]
    assert body["starts"][0] == "2026-03-31T13:30:00Z"


def test_availability_grid_shifts_after_a_15_min_booking(
    client: TestClient,
    monkeypatch,
    intro_call_id: str,
    project_review_id: str,
) -> None:
    """After a 13:00-13:15 UTC booking, a 30-min type offers 13:15/13:45/…
    rather than 13:00/13:30/…"""
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")

    created = client.post(
        "/api/v1/bookings",
        json={
            "eventTypeId": intro_call_id,
            "start": "2026-03-31T13:00:00Z",
            "name": "Ada Lovelace",
            "email": "ada@example.com",
        },
    )
    assert created.status_code == 201

    r = client.get(
        "/api/v1/availability",
        params={
            "eventTypeId": project_review_id,
            "from": "2026-03-31T00:00:00Z",
            "to": "2026-04-01T00:00:00Z",
        },
    )

    assert r.status_code == 200
    body = r.json()
    assert body["occupied"] == [
        {"start": "2026-03-31T13:00:00Z", "end": "2026-03-31T13:15:00Z"}
    ]
    assert body["starts"][0] == "2026-03-31T13:15:00Z"
    assert body["starts"][1] == "2026-03-31T13:45:00Z"
    assert "2026-03-31T13:00:00Z" not in body["starts"]
    assert "2026-03-31T13:30:00Z" not in body["starts"]

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from api_assertions import assert_api_error
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from app.config import settings
from app.database import engine
from app.models.booking import Booking

# Guard test (spec #12, "Testing Decisions" #5) is a MANUAL procedure, not CI:
# temporarily break the canonical conflict predicate (`scheduling.intervals_overlap`,
# e.g. return `False`), run `test_booking_conflict_is_409` and
# `test_direct_overlap_insert_raises_exclusion_violation`, confirm the 409 path
# goes red, then restore. The same can be done for the `EXCLUDE` constraint by
# dropping it in a scratch migration. Not automated here on purpose.

UNKNOWN_EVENT_TYPE_ID = "99999999-9999-9999-9999-999999999999"

VALID_NAME = "Ada Lovelace"
VALID_EMAIL = "ada@example.com"


@pytest.fixture(autouse=True)
def _fixed_now(monkeypatch) -> None:
    # Default "now": before the working day under test, so no slot is in the past.
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")


_UNSET = object()


def book(
    client: TestClient,
    event_type_id: str,
    start: str,
    name: str = VALID_NAME,
    email: str = VALID_EMAIL,
    topic: str | None | object = _UNSET,
):
    payload: dict[str, object] = {
        "eventTypeId": event_type_id,
        "start": start,
        "name": name,
        "email": email,
    }
    if topic is not _UNSET:
        payload["topic"] = topic
    return client.post("/api/v1/bookings", json=payload)


def test_create_booking_returns_201_with_public_shape(
    client: TestClient, project_review_id: str
) -> None:
    r = book(client, project_review_id, "2026-03-31T13:00:00Z")

    assert r.status_code == 201
    body = r.json()
    assert set(body) == {"id", "eventTypeId", "start", "name", "email", "topic"}
    assert body["eventTypeId"] == project_review_id
    assert body["start"] == "2026-03-31T13:00:00Z"
    assert body["name"] == VALID_NAME
    assert body["email"] == VALID_EMAIL
    assert body["topic"] is None


def test_booking_with_topic_trims_and_returns_it(
    client: TestClient, project_review_id: str
) -> None:
    r = book(
        client,
        project_review_id,
        "2026-03-31T13:00:00Z",
        topic="  Подготовка к демо  ",
    )

    assert r.status_code == 201
    assert r.json()["topic"] == "Подготовка к демо"

    listed = client.get("/api/v1/bookings")
    assert listed.status_code == 200
    assert [row["topic"] for row in listed.json()] == ["Подготовка к демо"]


@pytest.mark.parametrize("topic", [None, "", "   "])
def test_booking_blank_or_null_topic_is_stored_as_null(
    client: TestClient, project_review_id: str, topic: str | None
) -> None:
    r = book(client, project_review_id, "2026-03-31T13:00:00Z", topic=topic)

    assert r.status_code == 201
    assert r.json()["topic"] is None

    listed = client.get("/api/v1/bookings")
    assert listed.status_code == 200
    assert listed.json()[0]["topic"] is None


def test_booking_topic_accepts_exactly_200_characters_after_trimming(
    client: TestClient, project_review_id: str
) -> None:
    topic = "a" * 200
    r = book(
        client,
        project_review_id,
        "2026-03-31T13:00:00Z",
        topic=f"  {topic}  ",
    )

    assert r.status_code == 201
    assert r.json()["topic"] == topic


def test_booking_topic_accepts_200_astral_characters(
    client: TestClient, project_review_id: str
) -> None:
    topic = "😀" * 200
    r = book(client, project_review_id, "2026-03-31T13:00:00Z", topic=topic)

    assert r.status_code == 201
    assert r.json()["topic"] == topic


def test_booking_topic_longer_than_200_astral_characters_is_422(
    client: TestClient, project_review_id: str
) -> None:
    r = book(
        client,
        project_review_id,
        "2026-03-31T13:00:00Z",
        topic="😀" * 201,
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_booking_topic_longer_than_200_characters_is_422(
    client: TestClient, project_review_id: str
) -> None:
    r = book(
        client,
        project_review_id,
        "2026-03-31T13:00:00Z",
        topic=f"  {'a' * 201}  ",
    )

    assert_api_error(r, 422, "INVALID_FIELD")


@pytest.mark.parametrize("topic", ["First topic", None])
def test_booking_conflict_with_and_without_topic_is_409(
    client: TestClient, project_review_id: str, topic: str | None
) -> None:
    assert book(client, project_review_id, "2026-03-31T13:00:00Z").status_code == 201

    r = book(
        client,
        project_review_id,
        "2026-03-31T13:15:00Z",
        topic=topic,
    )

    assert_api_error(r, 409, "SLOT_TAKEN")
    listed = client.get("/api/v1/bookings")
    assert len(listed.json()) == 1


def test_booking_conflict_is_409(client: TestClient, project_review_id: str) -> None:
    assert book(client, project_review_id, "2026-03-31T13:00:00Z").status_code == 201

    r = book(client, project_review_id, "2026-03-31T13:15:00Z")

    assert_api_error(r, 409, "SLOT_TAKEN")


def test_repeating_the_exact_same_booking_is_409_slot_taken(
    client: TestClient, project_review_id: str
) -> None:
    """A repeat submission (identical payload) is an ordinary SLOT_TAKEN 409,
    not a duplicate row (spec #12, user story #12)."""
    payload = {
        "eventTypeId": project_review_id,
        "start": "2026-03-31T13:00:00Z",
        "name": VALID_NAME,
        "email": VALID_EMAIL,
        "topic": "Repeated topic",
    }

    assert client.post("/api/v1/bookings", json=payload).status_code == 201

    r = client.post("/api/v1/bookings", json=payload)

    assert_api_error(r, 409, "SLOT_TAKEN")


def test_booking_cross_type_overlap_is_409(
    client: TestClient, intro_call_id: str, project_review_id: str
) -> None:
    # A 15-min Intro call 13:00-13:15 UTC blocks the start of a 30-min Project review.
    assert book(client, intro_call_id, "2026-03-31T13:00:00Z").status_code == 201

    r = book(client, project_review_id, "2026-03-31T13:00:00Z")

    assert_api_error(r, 409, "SLOT_TAKEN")


def test_booking_partial_overlap_of_different_durations_is_409(
    client: TestClient, strategy_session_id: str, project_review_id: str
) -> None:
    # 60-min Strategy session 13:00-14:00 UTC vs a 30-min Project review
    # starting at 13:30. Partial overlap of different durations.
    created = book(client, strategy_session_id, "2026-03-31T13:00:00Z")
    assert created.status_code == 201

    r = book(client, project_review_id, "2026-03-31T13:30:00Z")

    assert_api_error(r, 409, "SLOT_TAKEN")


def test_booking_adjacency_is_201(client: TestClient, project_review_id: str) -> None:
    assert book(client, project_review_id, "2026-03-31T13:00:00Z").status_code == 201

    r = book(client, project_review_id, "2026-03-31T13:30:00Z")

    assert r.status_code == 201


def test_booking_start_in_past_is_422(
    client: TestClient, monkeypatch, project_review_id: str
) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T14:00:00Z")

    r = book(client, project_review_id, "2026-03-31T13:00:00Z")

    assert_api_error(r, 422, "START_IN_PAST")


def test_booking_outside_window_is_422(
    client: TestClient, project_review_id: str
) -> None:
    # Window is [2026-03-31, 2026-04-14); 2026-04-14 is outside.
    r = book(client, project_review_id, "2026-04-14T13:00:00Z")

    assert_api_error(r, 422, "START_OUTSIDE_WINDOW")


def test_booking_before_working_hours_is_422(
    client: TestClient, project_review_id: str
) -> None:
    # 12:00 UTC is before the 13:00 UTC window start.
    r = book(client, project_review_id, "2026-03-31T12:00:00Z")

    assert_api_error(r, 422, "START_OUTSIDE_HOURS")


def test_booking_ending_at_22_00_utc_is_201(
    client: TestClient, project_review_id: str
) -> None:
    # A 30-minute slot 21:30–22:00 UTC ends exactly at the window end.
    r = book(client, project_review_id, "2026-03-31T21:30:00Z")

    assert r.status_code == 201
    assert r.json()["start"] == "2026-03-31T21:30:00Z"


def test_booking_ending_after_working_hours_is_422(
    client: TestClient, project_review_id: str
) -> None:
    # A 30-minute slot 21:45–22:15 UTC ends after 22:00 UTC.
    r = book(client, project_review_id, "2026-03-31T21:45:00Z")

    assert_api_error(r, 422, "START_OUTSIDE_HOURS")


def test_booking_off_step_is_422(
    client: TestClient, intro_call_id: str, project_review_id: str
) -> None:
    # After a 13:00-13:15 UTC booking, the 30-min grid shifts to 13:15/13:45/…,
    # so 13:30 is off-step.
    assert book(client, intro_call_id, "2026-03-31T13:00:00Z").status_code == 201

    r = book(client, project_review_id, "2026-03-31T13:30:00Z")

    assert_api_error(r, 422, "START_OFF_STEP")


def test_booking_empty_name_is_422(client: TestClient, project_review_id: str) -> None:
    r = book(client, project_review_id, "2026-03-31T13:00:00Z", name="   ")

    assert_api_error(r, 422, "INVALID_FIELD")


def test_booking_invalid_email_is_422(
    client: TestClient, project_review_id: str
) -> None:
    r = book(client, project_review_id, "2026-03-31T13:00:00Z", email="not-an-email")

    assert_api_error(r, 422, "INVALID_FIELD")


def test_booking_missing_name_is_422(
    client: TestClient, project_review_id: str
) -> None:
    r = client.post(
        "/api/v1/bookings",
        json={
            "eventTypeId": project_review_id,
            "start": "2026-03-31T13:00:00Z",
            "email": VALID_EMAIL,
        },
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_booking_non_utc_start_is_422(
    client: TestClient, project_review_id: str
) -> None:
    r = book(client, project_review_id, "2026-03-31T09:00:00+03:00")

    assert_api_error(r, 422, "INVALID_FIELD")


def test_booking_invalid_event_type_id_is_422_invalid_field(
    client: TestClient,
) -> None:
    r = book(client, "not-a-uuid", "2026-03-31T13:00:00Z")

    assert_api_error(r, 422, "INVALID_FIELD")


def test_booking_unknown_event_type_is_404(client: TestClient) -> None:
    r = book(client, UNKNOWN_EVENT_TYPE_ID, "2026-03-31T09:00:00Z")

    assert_api_error(r, 404, "EVENT_TYPE_NOT_FOUND")


def test_booking_invalid_json_is_400(client: TestClient) -> None:
    r = client.post(
        "/api/v1/bookings",
        content="not json",
        headers={"content-type": "application/json"},
    )

    assert_api_error(r, 400, "INVALID_JSON")


def test_direct_overlap_insert_raises_exclusion_violation(
    client: TestClient, project_review_id: str
) -> None:
    """The EXCLUDE gist constraint rejects overlapping rows at the DB level.

    Bypasses the route entirely (two direct INSERTs) to prove the safety is
    declarative in Postgres, not app logic (spec #12, "прямой тест БД-ограничения").
    The `client` fixture reseeds event types (and clears bookings) first.
    """
    start = datetime(2026, 3, 31, 9, 0, tzinfo=UTC)

    with Session(engine) as session:
        session.add(
            Booking(
                event_type_id=uuid.UUID(project_review_id),
                start=start,
                end_at=start + timedelta(minutes=30),
                name="Alice",
                email="alice@example.com",
            )
        )
        session.commit()

        session.add(
            Booking(
                event_type_id=uuid.UUID(project_review_id),
                start=start + timedelta(minutes=15),
                end_at=start + timedelta(minutes=45),
                name="Bob",
                email="bob@example.com",
            )
        )
        with pytest.raises(IntegrityError) as exc_info:
            session.commit()
        assert exc_info.value.orig.sqlstate == "23P01"
        session.rollback()

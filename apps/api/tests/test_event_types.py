import os
import uuid

from api_assertions import assert_api_error
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlmodel import Session

from app.database import engine
from app.seed import EVENT_TYPES

# What Python's uuid4() would mint if os.urandom returned 0xAB bytes.
# A database-assigned id must not be this value (issue #25).
PYTHON_MINTED_EVENT_TYPE_ID = "abababab-abab-4bab-abab-abababababab"
PINNED_INTRO_CALL_ID = "11111111-1111-1111-1111-111111111111"


def test_seeded_intro_call_is_found_by_title_not_a_pinned_id(
    client: TestClient,
) -> None:
    response = client.get("/api/v1/event-types")

    assert response.status_code == 200
    catalog = response.json()
    intro_call = next(item for item in catalog if item["title"] == "Intro call")
    assert intro_call["description"] == (
        "A short introductory call to get to know each other."
    )
    assert intro_call["durationMinutes"] == 15
    assert intro_call["id"] != PINNED_INTRO_CALL_ID
    uuid.UUID(intro_call["id"])


def test_list_event_types_returns_seeded_types_ordered_by_created_at_desc(
    client: TestClient,
) -> None:
    r = client.get("/api/v1/event-types")

    assert r.status_code == 200
    body = r.json()
    assert [item["title"] for item in body] == [
        event_type.title for event_type in reversed(EVENT_TYPES)
    ]
    first = body[0]
    newest = EVENT_TYPES[-1]
    assert first["title"] == newest.title
    assert first["description"] == newest.description
    assert first["durationMinutes"] == newest.duration_minutes
    assert "createdAt" in first


def test_create_event_type_id_is_a_uuid_assigned_by_postgres(
    client: TestClient, monkeypatch
) -> None:
    monkeypatch.setattr(os, "urandom", lambda size: b"\xab" * size)

    created = client.post(
        "/api/v1/event-types",
        json={
            "title": "Pair programming",
            "description": "A focused session.",
            "durationMinutes": 45,
        },
    )

    assert created.status_code == 201
    body = created.json()
    assigned = uuid.UUID(body["id"])
    assert assigned.version == 4
    assert body["id"] != PYTHON_MINTED_EVENT_TYPE_ID
    assert body["id"] != "pair-programming"
    assert not body["id"].isdigit()

    with Session(engine) as session:
        column_default = session.exec(
            text(
                "SELECT column_default FROM information_schema.columns "
                "WHERE table_schema = 'public' "
                "AND table_name = 'event_type' "
                "AND column_name = 'id'"
            )
        ).one()[0]
    assert column_default == "gen_random_uuid()"


def test_create_event_type_returns_201_with_the_created_resource(
    client: TestClient,
) -> None:
    r = client.post(
        "/api/v1/event-types",
        json={"title": "Pair programming", "description": "", "durationMinutes": 45},
    )

    assert r.status_code == 201
    body = r.json()
    assert body["title"] == "Pair programming"
    assert body["description"] == ""
    assert body["durationMinutes"] == 45
    assert "id" in body
    assert "createdAt" in body


def test_create_event_type_appears_first_in_the_catalog(client: TestClient) -> None:
    created = client.post(
        "/api/v1/event-types",
        json={
            "title": "Office hours",
            "description": "Drop-in Q&A.",
            "durationMinutes": 30,
        },
    ).json()

    r = client.get("/api/v1/event-types")

    assert r.status_code == 200
    assert r.json()[0]["id"] == created["id"]


def test_create_event_type_rejects_duration_not_a_multiple_of_15(
    client: TestClient,
) -> None:
    r = client.post(
        "/api/v1/event-types",
        json={"title": "Odd duration", "description": "", "durationMinutes": 20},
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_create_event_type_rejects_duration_longer_than_a_working_day(
    client: TestClient,
) -> None:
    r = client.post(
        "/api/v1/event-types",
        json={"title": "Too long", "description": "", "durationMinutes": 555},
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_create_event_type_accepts_title_and_description_at_the_length_limit(
    client: TestClient,
) -> None:
    title = "a" * 100
    description = "b" * 500
    r = client.post(
        "/api/v1/event-types",
        json={"title": title, "description": description, "durationMinutes": 15},
    )

    assert r.status_code == 201
    body = r.json()
    assert body["title"] == title
    assert body["description"] == description


def test_create_event_type_rejects_description_longer_than_500_characters(
    client: TestClient,
) -> None:
    r = client.post(
        "/api/v1/event-types",
        json={"title": "Notes", "description": "a" * 501, "durationMinutes": 30},
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_create_event_type_rejects_title_longer_than_100_characters(
    client: TestClient,
) -> None:
    r = client.post(
        "/api/v1/event-types",
        json={"title": "a" * 101, "description": "", "durationMinutes": 30},
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_create_event_type_rejects_blank_title(client: TestClient) -> None:
    r = client.post(
        "/api/v1/event-types",
        json={"title": "   ", "description": "", "durationMinutes": 30},
    )

    assert_api_error(r, 422, "INVALID_FIELD")


def test_create_event_type_rejects_unparseable_json(client: TestClient) -> None:
    r = client.post(
        "/api/v1/event-types",
        content="not json",
        headers={"content-type": "application/json"},
    )

    assert_api_error(r, 400, "INVALID_JSON")

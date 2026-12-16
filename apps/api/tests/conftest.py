import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.database import engine
from app.main import app
from app.seed import seed


def event_type_id_by_title(client: TestClient, title: str) -> str:
    """Id of a catalog event type, found by title rather than a pinned UUID."""
    response = client.get("/api/v1/event-types")
    assert response.status_code == 200
    for event_type in response.json():
        if event_type["title"] == title:
            return event_type["id"]
    raise AssertionError(f"no event type titled {title!r}")


@pytest.fixture
def intro_call_id(client: TestClient) -> str:
    return event_type_id_by_title(client, "Intro call")


@pytest.fixture
def project_review_id(client: TestClient) -> str:
    return event_type_id_by_title(client, "Project review")


@pytest.fixture
def strategy_session_id(client: TestClient) -> str:
    return event_type_id_by_title(client, "Strategy session")


@pytest.fixture
def client() -> TestClient:
    """TestClient against `calendar_test`, reset to the deterministic seed
    fixture before every test (spec #12: "truncate + reseed").

    Schema is applied once via `mise run api:test` (which runs
    `alembic upgrade head` against `calendar_test` first); this fixture only
    resets data, not schema.
    """
    with Session(engine) as session:
        seed(session)
    return TestClient(app)

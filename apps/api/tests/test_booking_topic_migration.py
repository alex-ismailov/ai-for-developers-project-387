import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlmodel import Session

from app.config import settings
from app.database import engine
from app.models.booking import Booking

PREVIOUS_REVISION = "e7c1a9b24d08"
MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"


@pytest.fixture(autouse=True)
def _fixed_now(monkeypatch) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T00:00:00Z")


def test_topic_migration_keeps_existing_booking_readable_with_null_topic(
    client: TestClient, intro_call_id: str
) -> None:
    booking_id = uuid.uuid4()
    start = datetime(2026, 3, 31, 13, 0, tzinfo=UTC)
    end = start + timedelta(minutes=15)
    # Build the config without an ini file so env.py's `fileConfig` call
    # cannot disable pytest's logging capture for later tests.
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS_DIR))

    try:
        command.downgrade(config, PREVIOUS_REVISION)
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO booking "
                    "(id, event_type_id, start, end_at, name, email) "
                    "VALUES (:id, :event_type_id, :start, :end_at, :name, :email)"
                ),
                {
                    "id": booking_id,
                    "event_type_id": uuid.UUID(intro_call_id),
                    "start": start,
                    "end_at": end,
                    "name": "Legacy Guest",
                    "email": "legacy@example.com",
                },
            )

        command.upgrade(config, "head")

        with engine.connect() as connection:
            nullable = connection.execute(
                text(
                    "SELECT is_nullable FROM information_schema.columns "
                    "WHERE table_schema = 'public' "
                    "AND table_name = 'booking' "
                    "AND column_name = 'topic'"
                )
            ).scalar_one()
        assert nullable == "YES"

        with Session(engine) as session:
            legacy = session.get(Booking, booking_id)
            assert legacy is not None
            assert legacy.topic is None

        response = client.get("/api/v1/bookings")
        assert response.status_code == 200
        rows = response.json()
        assert len(rows) == 1
        assert rows[0]["name"] == "Legacy Guest"
        assert rows[0]["topic"] is None
    finally:
        command.upgrade(config, "head")

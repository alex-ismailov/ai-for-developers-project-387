from datetime import UTC, datetime

from app.clock import get_now
from app.config import settings


def test_get_now_returns_a_utc_datetime_by_default() -> None:
    now = get_now()

    assert now.tzinfo is not None
    assert now.utcoffset() == UTC.utcoffset(now)


def test_get_now_honours_now_override(monkeypatch) -> None:
    monkeypatch.setattr(settings, "now_override", "2026-03-31T09:00:00Z")

    assert get_now() == datetime(2026, 3, 31, 9, 0, tzinfo=UTC)

"""The one injectable time seam (spec #12: "единственный инъектируемый шов
времени — `get_now`"). Every rule that depends on "now" (strictly-future
starts, the 14-day booking window) must go through this function instead of
calling `datetime.now`/`datetime.utcnow` directly, so tests and E2E can pin
time deterministically via `NOW_OVERRIDE`.
"""

from datetime import UTC, datetime

from app.config import settings


def get_now() -> datetime:
    """The current UTC instant, or `NOW_OVERRIDE` (ISO 8601 UTC) if set."""
    override = settings.now_override
    if override:
        return parse_strict_utc(override)
    return datetime.now(UTC)


def parse_strict_utc(value: str) -> datetime:
    """Parse an ISO 8601 instant that must carry the literal `Z` UTC suffix
    (spec #12: "строго UTC (`…Z`)"); any other offset, including `+00:00`, is
    rejected so API callers can't smuggle in an un-normalized offset.
    """
    if not value.endswith("Z"):
        raise ValueError(f"not a strict UTC instant (missing 'Z' suffix): {value!r}")
    return datetime.fromisoformat(f"{value[:-1]}+00:00")

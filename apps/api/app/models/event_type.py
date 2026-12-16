import uuid
from datetime import datetime

from pydantic import ConfigDict, field_validator
from pydantic.alias_generators import to_camel
from sqlalchemy import func, text
from sqlmodel import Field, SQLModel

# A working day is 13:00-22:00 UTC (09:00-18:00 America/La_Paz), still 9 hours,
# so a type's duration can be at most 540 minutes; starts are stepped by the
# type's own duration, so the duration itself must be a multiple of 15.
MAX_DURATION_MINUTES = 540
DURATION_STEP_MINUTES = 15
MAX_TITLE_LENGTH = 100
MAX_DESCRIPTION_LENGTH = 500


class EventType(SQLModel, table=True):
    """A meeting type the owner offers for booking.

    Field names/types mirror `contract/main.tsp`'s `EventType` model.
    """

    __tablename__ = "event_type"

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)  # ty: ignore[invalid-assignment]

    # Postgres assigns the id (`gen_random_uuid()`). A Python default would
    # override that and put a client-minted UUID in the address (issue #25).
    id: uuid.UUID = Field(
        default=None,
        primary_key=True,
        sa_column_kwargs={"server_default": text("gen_random_uuid()")},
    )
    title: str
    description: str
    duration_minutes: int
    created_at: datetime | None = Field(
        default=None,
        sa_column_kwargs={"server_default": func.now()},
    )


class EventTypeCreate(SQLModel):
    """`POST /event-types` request body (spec #12, "Создание типов встреч").

    A separate (non-table) model so the authoritative validation rules —
    `title` non-empty and at most 100 characters, `description` at most 500
    characters, `durationMinutes` a positive multiple of 15 up to a working
    day — live on the write path only;
    `EventType` itself stays a plain mirror of the stored row.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)  # ty: ignore[invalid-assignment]

    title: str
    description: str
    duration_minutes: int

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("title must not be blank")
        if len(value) > MAX_TITLE_LENGTH:
            raise ValueError(f"title must be at most {MAX_TITLE_LENGTH} characters")
        return value

    @field_validator("description")
    @classmethod
    def description_must_fit(cls, value: str) -> str:
        if len(value) > MAX_DESCRIPTION_LENGTH:
            raise ValueError(
                f"description must be at most {MAX_DESCRIPTION_LENGTH} characters"
            )
        return value

    @field_validator("duration_minutes")
    @classmethod
    def duration_minutes_must_fit_a_working_day(cls, value: int) -> int:
        if (
            value <= 0
            or value > MAX_DURATION_MINUTES
            or value % DURATION_STEP_MINUTES != 0
        ):
            raise ValueError(
                f"durationMinutes must be a positive multiple of {DURATION_STEP_MINUTES}, "
                f"greater than 0 and at most {MAX_DURATION_MINUTES}"
            )
        return value

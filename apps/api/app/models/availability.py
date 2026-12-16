from datetime import datetime

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class OccupiedInterval(BaseModel):
    """One booked interval, returned as-is, clipped to the queried range.

    Mirrors `contract/main.tsp`'s `OccupiedInterval` model.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    start: datetime
    end: datetime


class Availability(BaseModel):
    """`GET /api/v1/availability` response: free starts and occupied
    intervals for a queried UTC range, both sorted by `start`.

    Mirrors `contract/main.tsp`'s `Availability` model.
    """

    starts: list[datetime]
    occupied: list[OccupiedInterval]

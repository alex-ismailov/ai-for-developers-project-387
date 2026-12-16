from collections.abc import Generator
from typing import Annotated

from fastapi import Depends
from sqlmodel import Session, create_engine

from app.config import settings
from app.errors import ApiError

_database_url = settings.database_url
engine = create_engine(_database_url, pool_pre_ping=True) if _database_url else None


def get_session() -> Generator[Session]:
    if engine is None:
        raise ApiError(
            503,
            "DATABASE_UNAVAILABLE",
            "Database is not configured.",
        )
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_session)]

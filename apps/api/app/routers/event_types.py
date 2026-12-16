from fastapi import APIRouter
from sqlmodel import col, select

from app.database import SessionDep
from app.models.event_type import EventType, EventTypeCreate

router = APIRouter(prefix="/api/v1", tags=["EventTypes"])


@router.get("/event-types")
def list_event_types(session: SessionDep) -> list[EventType]:
    statement = select(EventType).order_by(col(EventType.created_at).desc())
    return list(session.exec(statement))


@router.post("/event-types", status_code=201)
def create_event_type(body: EventTypeCreate, session: SessionDep) -> EventType:
    event_type = EventType(**body.model_dump())
    session.add(event_type)
    session.commit()
    session.refresh(event_type)
    return event_type

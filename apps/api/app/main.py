from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.errors import register_exception_handlers
from app.routers.availability import router as availability_router
from app.routers.bookings import router as bookings_router
from app.routers.event_types import router as event_types_router
from app.routers.health import router as health_router

app = FastAPI()
register_exception_handlers(app)
# Public, unauthenticated booking API read from the browser (the availability
# page fetches it client-side, since only the browser knows the guest's local
# time zone): no cookies/credentials are involved, so a permissive origin
# policy doesn't widen the app's actual attack surface.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(health_router)
app.include_router(event_types_router)
app.include_router(availability_router)
app.include_router(bookings_router)

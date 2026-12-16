import logging

import pytest
from api_assertions import assert_api_error
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.database import get_session
from app.errors import register_exception_handlers
from app.main import app


def test_unhandled_exception_returns_internal_error_shape(caplog) -> None:
    app = FastAPI()
    register_exception_handlers(app)

    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("boom")

    # `raise_server_exceptions=False` lets the TestClient read the 500 response
    # the handler produced instead of re-raising the exception (Starlette's
    # ServerErrorMiddleware always re-raises after the response is sent).
    client = TestClient(app, raise_server_exceptions=False)

    with caplog.at_level(logging.ERROR):
        response = client.get("/boom")

    assert_api_error(response, 500, "INTERNAL_ERROR")
    # The traceback is logged, not swallowed (the 500 isn't silent).
    assert any(record.exc_info for record in caplog.records)


@pytest.mark.parametrize(
    ("method", "path", "json_body"),
    [
        ("get", "/api/v1/event-types", None),
        (
            "post",
            "/api/v1/event-types",
            {"title": "Pair programming", "description": "", "durationMinutes": 30},
        ),
        (
            "get",
            (
                "/api/v1/availability"
                "?eventTypeId=11111111-1111-1111-1111-111111111111"
                "&from=2026-03-31T00:00:00Z"
                "&to=2026-04-01T00:00:00Z"
            ),
            None,
        ),
        ("get", "/api/v1/bookings", None),
        (
            "post",
            "/api/v1/bookings",
            {
                "eventTypeId": "11111111-1111-1111-1111-111111111111",
                "start": "2026-03-31T13:00:00Z",
                "name": "Ada Lovelace",
                "email": "ada@example.com",
            },
        ),
    ],
)
def test_each_operation_unhandled_error_returns_500_internal_error_shape(
    caplog, method: str, path: str, json_body: dict | None
) -> None:
    def fail_session():
        raise RuntimeError("boom")

    app.dependency_overrides[get_session] = fail_session
    try:
        client = TestClient(app, raise_server_exceptions=False)
        with caplog.at_level(logging.ERROR):
            response = client.request(method, path, json=json_body)
    finally:
        app.dependency_overrides.clear()

    assert_api_error(response, 500, "INTERNAL_ERROR")
    assert any(record.exc_info for record in caplog.records)

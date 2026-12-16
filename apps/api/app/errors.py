"""Shared `{code, message}` error shape (spec #12, "Ошибки").

`ApiError` is the one way routes should signal a client-facing failure: raise
it instead of building ad-hoc error bodies, so every error response — across
this ticket and future ones (e.g. #17's `SLOT_TAKEN`/`EVENT_TYPE_NOT_FOUND`)
— has the same `{code, message}` shape the frontend maps to localized en/es
copy by `code`.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)


class ApiError(Exception):
    """A client-facing error with a stable machine `code` and an English
    human-readable `message` fallback.
    """

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def _error_response(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code, content={"code": code, "message": message}
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def handle_api_error(request: Request, exc: ApiError) -> JSONResponse:
        return _error_response(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def handle_request_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        # FastAPI reports both an unparseable body and a parseable-but-invalid
        # body as a 422 `RequestValidationError`; the spec splits these into
        # `400 INVALID_JSON` (body does not parse) vs `422 INVALID_FIELD`
        # (body parses, a field violates a rule).
        if any(error["type"] == "json_invalid" for error in exc.errors()):
            return _error_response(
                400, "INVALID_JSON", "Request body is not valid JSON."
            )
        return _error_response(
            422, "INVALID_FIELD", "Request contains an invalid field."
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        # Spec #12's last error shape (`500 INTERNAL_ERROR`). Log the traceback
        # first so the failure stays observable; the client only gets the stable
        # `{code, message}` shape, never internal details. Starlette's
        # ServerErrorMiddleware re-raises after this response, so the server
        # access log still records the failure too.
        logger.error(
            "Unhandled error on %s %s",
            request.method,
            request.url.path,
            exc_info=exc,
        )
        return _error_response(500, "INTERNAL_ERROR", "An unexpected error occurred.")

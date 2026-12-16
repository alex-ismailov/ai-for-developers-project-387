from httpx import Response


def assert_api_error(response: Response, status_code: int, code: str) -> None:
    """Assert the exact HTTP error contract: status plus a full `{code, message}` body."""
    assert response.status_code == status_code
    body = response.json()
    assert set(body) == {"code", "message"}
    assert body["code"] == code
    assert isinstance(body["message"], str)
    assert body["message"].strip()

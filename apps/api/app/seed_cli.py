"""`uv run python -m app.seed_cli` — resets the database at `DATABASE_URL` to
the deterministic seed fixture (see `app.seed`). Used by Playwright's
`webServer` to seed `calendar_e2e` before the API starts serving e2e traffic.
"""

from sqlmodel import Session

from app.database import engine
from app.seed import seed

if __name__ == "__main__":
    with Session(engine) as session:
        seed(session)

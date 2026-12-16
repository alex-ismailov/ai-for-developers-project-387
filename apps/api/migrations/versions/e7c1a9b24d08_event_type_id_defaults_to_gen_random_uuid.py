"""event type id defaults to gen_random_uuid

Revision ID: e7c1a9b24d08
Revises: 9d2b3c4e5f60
Create Date: 2026-12-11 21:10:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e7c1a9b24d08"
down_revision: str | Sequence[str] | None = "9d2b3c4e5f60"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.alter_column(
        "event_type",
        "id",
        server_default=sa.text("gen_random_uuid()"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.alter_column("event_type", "id", server_default=None)

"""add nullable topic column to booking

Revision ID: f2b8d6a1c4e9
Revises: e7c1a9b24d08
Create Date: 2026-12-18 08:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
import sqlmodel
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f2b8d6a1c4e9"
down_revision: str | Sequence[str] | None = "e7c1a9b24d08"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "booking",
        sa.Column("topic", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("booking", "topic")

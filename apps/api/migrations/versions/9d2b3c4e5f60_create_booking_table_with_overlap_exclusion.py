"""create booking table with overlap exclusion

Revision ID: 9d2b3c4e5f60
Revises: bcf294f3f0ee
Create Date: 2026-12-11 08:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
import sqlmodel
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "9d2b3c4e5f60"
down_revision: str | Sequence[str] | None = "bcf294f3f0ee"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "booking",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("event_type_id", sa.Uuid(), nullable=False),
        sa.Column("start", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column("end_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column("name", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("email", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["event_type_id"], ["event_type.id"]),
    )
    op.create_index(
        op.f("ix_booking_event_type_id"), "booking", ["event_type_id"], unique=False
    )

    # The canonical conflict rule, enforced declaratively in the database
    # (spec #12, "Правила занятости и конфликтов"): half-open intervals
    # `[start, end_at)` may not overlap (`&&`). Adjacency (`end_at == start`)
    # is allowed because `[)` ranges are half-open. `end_at` is a materialized
    # `start + duration_minutes` column (computed at insert time by the route;
    # Postgres cannot express a cross-table generated column), so this
    # constraint genuinely prevents overlap across concurrent inserts.
    #
    # `tstzrange`'s `&&` uses core Postgres range GiST opclasses, so the
    # `btree_gist` extension is NOT required (it is only needed for scalar
    # btree-equivalent operators in an EXCLUDE constraint).
    op.execute(
        """
        ALTER TABLE booking
        ADD CONSTRAINT booking_no_overlap
        EXCLUDE USING gist (tstzrange(start, end_at, '[)') WITH &&)
        """
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("ALTER TABLE booking DROP CONSTRAINT booking_no_overlap")
    op.drop_index(op.f("ix_booking_event_type_id"), table_name="booking")
    op.drop_table("booking")

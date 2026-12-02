"""user: kolom persetujuan_riset_pada (persetujuan peserta riset, halaman onboarding)

Revision ID: e5c3f7a8b9d0
Revises: d4b2e5f6a7c8
Create Date: 2026-12-02 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e5c3f7a8b9d0'
down_revision: Union[str, None] = 'd4b2e5f6a7c8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('user', sa.Column('persetujuan_riset_pada', sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column('user', 'persetujuan_riset_pada')

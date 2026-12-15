from alembic import op
import sqlalchemy as sa
revision = "8a91be7a80d2"
down_revision = "6ec35aab18dd"
branch_labels = None
depends_on = None
def upgrade():
    op.create_table(
        "itineraries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("preferences", sa.JSON(), nullable=False),
        sa.Column("plan", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
def downgrade():
    op.drop_table("itineraries")

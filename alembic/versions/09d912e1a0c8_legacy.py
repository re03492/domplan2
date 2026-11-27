revision = "09d912e1a0c8"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    raise RuntimeError("Legacy migration cannot be reversed")
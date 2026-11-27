from alembic import op
import sqlalchemy as sa
revision = '0001'
down_revision = "09d912e1a0c8"
branch_labels = None
depends_on = None
def upgrade():
    op.create_table('users',sa.Column('id',sa.Integer(),primary_key=True),sa.Column('email',sa.String(254),nullable=False,unique=True),sa.Column('password_hash',sa.String(256),nullable=False))
    op.create_table('resources',sa.Column('id',sa.Integer(),primary_key=True),sa.Column('owner_id',sa.Integer(),sa.ForeignKey('users.id',ondelete='CASCADE'),nullable=False),sa.Column('kind',sa.String(20),nullable=False),sa.Column('data',sa.JSON(),nullable=False))
    op.create_index('ix_resources_owner_id','resources',['owner_id'])
def downgrade():
    op.drop_table('resources'); op.drop_table('users')

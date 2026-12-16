from alembic import context
from app.database import engine

with engine.begin() as conn:
    context.configure(connection=conn)
    context.run_migrations()

import os
from sqlalchemy import create_engine, URL
import psycopg
from psycopg.rows import dict_row

host = os.getenv("DB_HOST", "localhost")
params = dict(
    host=host,
    port=5432 if host == "db" else 55445,
    user="postgres",
    password=os.getenv("POSTGRES_PASSWORD", "eval-local"),
    dbname="postgres",
)
engine = create_engine(
    URL.create(
        "postgresql+psycopg",
        host=host,
        port=params["port"],
        username=params["user"],
        password=params["password"],
        database="postgres",
    ),
    pool_pre_ping=True,
)


def db():
    return psycopg.connect(**params, row_factory=dict_row, connect_timeout=5)

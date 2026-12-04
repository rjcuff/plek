"""Database engine and session helpers.

SQLite locally and in tests, Postgres in production: only the URL changes.
"""

from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from plek import models  # noqa: F401  (registers the tables)


def make_engine(url: str):
    if url == "sqlite://":
        # In-memory SQLite for tests: one shared connection, or each
        # session would see its own empty database.
        return create_engine(
            url, connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False})
    return create_engine(url)


def create_tables(engine) -> None:
    SQLModel.metadata.create_all(engine)


def session(engine) -> Session:
    return Session(engine)

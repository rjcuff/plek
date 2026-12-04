import json
from pathlib import Path

import pytest
from sqlmodel import Session

from plek.db import create_tables, make_engine

FIXTURES = Path(__file__).parent / "fixtures"


def load_fixture(name: str) -> dict:
    return json.loads((FIXTURES / name).read_text())


@pytest.fixture
def engine():
    engine = make_engine("sqlite://")
    create_tables(engine)
    return engine


@pytest.fixture
def db(engine):
    with Session(engine) as session:
        yield session

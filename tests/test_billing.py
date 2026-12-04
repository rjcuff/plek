import pytest
from sqlmodel import select

from plek import billing
from plek.models import ApiKey


def test_key_round_trip_and_only_hash_is_stored(db):
    account = billing.create_account(db, "a@example.com")
    key = billing.create_api_key(db, account)

    assert key.startswith("plek_")
    assert billing.account_for_key(db, key).id == account.id
    assert billing.account_for_key(db, key + "x") is None
    assert billing.account_for_key(db, "") is None

    stored = db.exec(select(ApiKey)).one()
    assert stored.key_hash != key and key not in stored.key_hash


def test_revoked_key_is_rejected(db):
    account = billing.create_account(db, "a@example.com")
    key = billing.create_api_key(db, account)
    stored = db.exec(select(ApiKey)).one()
    stored.revoked = True
    db.commit()
    assert billing.account_for_key(db, key) is None


def test_charge_and_credit(db):
    account = billing.create_account(db, "a@example.com", balance_micro=5_000)
    assert billing.charge(db, account, 2_000) == 3_000
    assert billing.add_credit(db, account, 1_000_000) == 1_003_000


def test_charge_never_goes_below_zero(db):
    account = billing.create_account(db, "a@example.com", balance_micro=1_000)
    with pytest.raises(billing.InsufficientBalance):
        billing.charge(db, account, 1_001)
    assert account.balance_micro == 1_000


def test_postgres_urls_use_the_psycopg_driver():
    from plek.db import make_engine

    for url in ("postgresql://u:p@db.example/neondb", "postgres://u:p@db.example/neondb"):
        assert make_engine(url).url.drivername == "postgresql+psycopg"

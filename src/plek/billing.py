"""Accounts, API keys and the prepaid balance, which never goes below zero."""

import hashlib
import secrets

from sqlalchemy import update
from sqlmodel import Session, select

from plek.models import Account, ApiKey

KEY_PREFIX = "plek_"


class InsufficientBalance(Exception):
    def __init__(self, balance_micro: int, needed_micro: int):
        super().__init__(f"balance {balance_micro} < needed {needed_micro}")
        self.balance_micro = balance_micro
        self.needed_micro = needed_micro


def hash_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode()).hexdigest()


def create_account(db: Session, email: str, balance_micro: int = 0) -> Account:
    account = Account(email=email, balance_micro=balance_micro)
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


def create_api_key(db: Session, account: Account) -> str:
    """Make a new key and return it. This is the only time the raw key exists."""
    raw_key = KEY_PREFIX + secrets.token_urlsafe(24)
    db.add(ApiKey(account_id=account.id, key_hash=hash_key(raw_key), prefix=raw_key[:9]))
    db.commit()
    return raw_key


def revoke_keys(db: Session, account: Account) -> int:
    """Revoke every live key of an account (after a leak). Returns how many."""
    keys = db.exec(select(ApiKey).where(ApiKey.account_id == account.id, ApiKey.revoked == False)).all()  # noqa: E712
    for key in keys:
        key.revoked = True
        db.add(key)
    db.commit()
    return len(keys)


def account_for_key(db: Session, raw_key: str) -> Account | None:
    """Return the account a key belongs to, or None if the key is unknown or revoked."""
    if not raw_key or not raw_key.startswith(KEY_PREFIX):
        return None
    key = db.exec(
        select(ApiKey).where(ApiKey.key_hash == hash_key(raw_key), ApiKey.revoked == False)  # noqa: E712
    ).first()
    if key is None:
        return None
    return db.get(Account, key.account_id)


def add_credit(db: Session, account: Account, amount_micro: int) -> int:
    """Top up a balance (Stripe webhook or admin). Returns the new balance."""
    db.exec(
        update(Account)
        .where(Account.id == account.id)
        .values(balance_micro=Account.balance_micro + amount_micro)
    )
    db.commit()
    db.refresh(account)
    return account.balance_micro


def charge(db: Session, account: Account, amount_micro: int) -> int:
    """Take money from a balance. Returns the new balance."""
    if amount_micro <= 0:
        return account.balance_micro
    result = db.exec(
        update(Account)
        .where(Account.id == account.id, Account.balance_micro >= amount_micro)
        .values(balance_micro=Account.balance_micro - amount_micro)
    )
    db.commit()
    db.refresh(account)
    if result.rowcount == 0:
        raise InsufficientBalance(account.balance_micro, amount_micro)
    return account.balance_micro

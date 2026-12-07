"""Database tables. Money is integer micro-dollars; API keys are stored only as SHA-256 hashes."""

from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Account(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(index=True, unique=True)
    balance_micro: int = 0
    created_at: datetime = Field(default_factory=utcnow)


class ApiKey(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    account_id: int = Field(foreign_key="account.id", index=True)
    key_hash: str = Field(index=True, unique=True)
    # First characters of the key, safe to show in a dashboard ("plek_ab12…").
    prefix: str
    revoked: bool = False
    created_at: datetime = Field(default_factory=utcnow)


class CallRecord(SQLModel, table=True):
    """One row per API call: the audit log and the source of usage stats."""

    id: int | None = Field(default=None, primary_key=True)
    account_id: int = Field(foreign_key="account.id", index=True)
    endpoint: str
    query: str
    source: str
    results: int
    charged_micro: int  # what the customer paid us
    upstream_micro: int  # what the data provider charged us
    status: int  # HTTP status we returned
    created_at: datetime = Field(default_factory=utcnow)


class Job(SQLModel, table=True):
    """A big leads pull that runs in the background (see jobs.py)."""

    id: str = Field(primary_key=True)  # random, so job URLs can't be guessed
    account_id: int = Field(foreign_key="account.id", index=True)
    status: str = "queued"  # queued -> running -> done | failed
    params_json: str  # the leads request: q, near, limit, verify, source
    reserved_micro: int  # taken from the balance when the job was created
    charged_micro: int = 0  # what it really cost; the rest is refunded
    result_json: str | None = None
    error: str | None = None
    created_at: datetime = Field(default_factory=utcnow)
    finished_at: datetime | None = None


class Payment(SQLModel, table=True):
    """A Stripe top-up that was paid. The session id is unique, so a webhook
    Stripe sends twice can only add the credit once."""

    id: int | None = Field(default=None, primary_key=True)
    account_id: int = Field(foreign_key="account.id", index=True)
    stripe_session_id: str = Field(index=True, unique=True)
    amount_micro: int
    created_at: datetime = Field(default_factory=utcnow)


class FreeCredit(SQLModel, table=True):
    """A free sign-up credit that was given: one per real inbox (see plek.free_credit)."""

    id: int | None = Field(default=None, primary_key=True)
    inbox: str = Field(index=True, unique=True)
    ip: str = Field(default="", index=True)
    created_at: datetime = Field(default_factory=utcnow, index=True)

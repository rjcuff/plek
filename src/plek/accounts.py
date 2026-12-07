"""Sign-up by email, Stripe top-ups and the Stripe webhook."""

import hashlib
import hmac
import json
import logging
import re
import time
from datetime import timedelta

import httpx
from fastapi import APIRouter, Header, Request
from fastapi.responses import JSONResponse
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, func, select

from plek import billing
from plek.config import Settings
from plek import free_credit
from plek.limits import SIGNUPS_PER_IP_PER_DAY, RateLimiter, client_ip
from plek.models import Account, ApiKey, Payment, utcnow
from plek.service import PlekError

log = logging.getLogger("plek.accounts")

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$", re.IGNORECASE)
KEYS_PER_HOUR = 3  # per email address, so nobody can flood an inbox
MIN_TOPUP_USD = 5
MAX_TOPUP_USD = 1000
MICRO_PER_CENT = 10_000
WEBHOOK_TOLERANCE_SECONDS = 300


class Resend:
    """Sends email through resend.com. Without a key it only logs (local development)."""

    def __init__(self, api_key: str, sender: str, client: httpx.Client | None = None):
        self.api_key = api_key
        self.sender = sender
        self.client = client or httpx.Client(timeout=15)

    def send(self, to: str, subject: str, text: str) -> None:
        if not self.api_key:
            # The body may hold an API key, so it never goes to the logs. Locally, make a key
            # with `python -m plek.admin create-account EMAIL` instead.
            log.warning("RESEND_API_KEY not set; email %r to %s not sent", subject, to)
            return
        response = self.client.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {self.api_key}"},
            json={"from": self.sender, "to": [to], "subject": subject, "text": text},
        )
        response.raise_for_status()


class StripeCheckout:
    """Makes Stripe Checkout sessions for one-off top-ups."""

    def __init__(self, secret_key: str, client: httpx.Client | None = None):
        self.secret_key = secret_key
        self.client = client or httpx.Client(timeout=15)

    def create(self, account: Account, cents: int, success_url: str, cancel_url: str) -> str:
        """Returns the Checkout page URL."""
        response = self.client.post(
            "https://api.stripe.com/v1/checkout/sessions",
            auth=(self.secret_key, ""),
            data={
                "mode": "payment",
                "line_items[0][quantity]": "1",
                "line_items[0][price_data][currency]": "usd",
                "line_items[0][price_data][unit_amount]": str(cents),
                "line_items[0][price_data][product_data][name]": "plek credit",
                "client_reference_id": str(account.id),
                "metadata[account_id]": str(account.id),
                "customer_email": account.email,
                "success_url": success_url,
                "cancel_url": cancel_url,
            },
        )
        response.raise_for_status()
        return response.json()["url"]


def stripe_signature_ok(payload: bytes, header: str, secret: str, now: float | None = None) -> bool:
    """Checks a Stripe-Signature header ("t=...,v1=...") the way Stripe documents it:
    HMAC-SHA256 of "{t}.{payload}" with the webhook secret, and a recent timestamp."""
    parts = [p.split("=", 1) for p in header.split(",") if "=" in p]
    timestamps = [v for k, v in parts if k == "t"]
    signatures = [v for k, v in parts if k == "v1"]
    if not secret or not timestamps or not signatures or not timestamps[0].isdigit():
        return False
    if abs((now or time.time()) - int(timestamps[0])) > WEBHOOK_TOLERANCE_SECONDS:
        return False
    expected = hmac.new(secret.encode(), f"{timestamps[0]}.".encode() + payload, hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(expected, s) for s in signatures)


def key_email(settings: Settings, key: str, new_account: bool, got_credit: bool = True) -> str:
    if new_account and got_credit:
        credit = f"Your account starts with ${settings.free_credit_micro / 1_000_000:.2f} of free credit.\n\n"
    elif new_account:
        credit = "Free credit is one per person, so this account starts at $0.\n\n"
    else:
        credit = ""
    return (
        f"Here is your plek API key:\n\n    {key}\n\n"
        f"{credit}"
        "Give it to your agent when it asks, or run:\n\n"
        "    plek login\n\n"
        f"Add credit any time: {settings.public_url}/topup/\n"
        f"Docs for agents: {settings.public_url}/llms.txt\n\n"
        "If you didn't ask for this, ignore this email. Nobody can use the key without it.\n"
    )


def rotated_email(settings: Settings, key: str, revoked: int) -> str:
    return (
        f"Your old plek keys ({revoked}) no longer work. Here is your new key:\n\n    {key}\n\n"
        "Your balance is unchanged. Give the new key to your agent, or run:\n\n"
        "    plek login\n\n"
        f"If you didn't ask for this, someone has one of your keys: the old ones are dead now,\n"
        f"and only this email has the new one. Questions: reply or see {settings.public_url}.\n"
    )


def keys_made_last_hour(db: Session, account: Account) -> int:
    hour_ago = utcnow() - timedelta(hours=1)
    return db.exec(
        select(func.count()).select_from(ApiKey).where(ApiKey.account_id == account.id, ApiKey.created_at > hour_ago)
    ).one()


def rotate_keys(settings: Settings, mailer, db: Session, account: Account) -> dict:
    """For a leaked key: revoke every key on the account and email a new one to its address.
    The new key never goes back to the caller, so a stolen key can't be used to get it.
    Shared by REST and MCP."""
    if keys_made_last_hour(db, account) >= KEYS_PER_HOUR:
        raise PlekError(429, "too_many_keys", hint="Check your inbox for the keys already sent, or try again in an hour.")
    revoked = billing.revoke_keys(db, account)
    key = billing.create_api_key(db, account)
    mailer.send(account.email, "Your new plek API key", rotated_email(settings, key, revoked))
    return {"ok": True, "revoked": revoked, "sent_to": account.email}


def start_topup(settings: Settings, checkout: StripeCheckout, account: Account, amount_usd) -> dict:
    """A Stripe Checkout link that adds `amount_usd` to the account. Shared by REST and MCP."""
    try:
        dollars = int(amount_usd)
    except (TypeError, ValueError):
        dollars = 0
    if not MIN_TOPUP_USD <= dollars <= MAX_TOPUP_USD:
        raise PlekError(422, "invalid_amount", hint=f"Top up between ${MIN_TOPUP_USD} and ${MAX_TOPUP_USD}.")
    if not settings.stripe_secret_key:
        raise PlekError(503, "payments_unavailable", hint="Top-ups aren't set up on this server yet.")
    url = checkout.create(
        account,
        dollars * 100,
        success_url=f"{settings.public_url}/topup/done/",
        cancel_url=f"{settings.public_url}/topup/",
    )
    return {"url": url, "amount_usd": dollars}


def accounts_router(settings: Settings, engine, mailer: Resend, checkout: StripeCheckout) -> APIRouter:
    router = APIRouter()
    signups_per_ip = RateLimiter(SIGNUPS_PER_IP_PER_DAY, 24 * 3600)

    def alert(subject: str, text: str) -> None:
        """A note to the operator (PLEK_ALERT_EMAIL). Never holds a key. A failure here never fails the request."""
        if not settings.alert_email:
            return
        try:
            mailer.send(settings.alert_email, subject, text)
        except Exception:  # noqa: BLE001 - the customer's request matters more than the note
            log.exception("alert email failed")

    def error(status: int, code: str, **extra) -> JSONResponse:
        return JSONResponse({"error": code, **extra}, status_code=status)

    @router.post("/v1/signup")
    async def signup(request: Request):
        body = await request.json()
        email = str(body.get("email", "")).strip().lower()
        if len(email) > 254 or not EMAIL.match(email):
            return error(422, "invalid_email")

        with Session(engine) as db:
            account = db.exec(select(Account).where(Account.email == email)).first()
            new_account, free = account is None, False
            if new_account:
                if not signups_per_ip.hit(client_ip(request)):
                    return error(429, "too_many_signups", hint="Too many new accounts from this network today. Email support if you need more.")
                free = free_credit.claim(db, email, client_ip(request))
                account = billing.create_account(db, email, settings.free_credit_micro if free else 0)
            else:
                if keys_made_last_hour(db, account) >= KEYS_PER_HOUR:
                    return error(429, "too_many_keys", hint="Check your inbox for the keys already sent, or try again in an hour.")
            key = billing.create_api_key(db, account)

        mailer.send(email, "Your plek API key", key_email(settings, key, new_account, free))
        if new_account:
            alert("plek: new sign-up", f"New account: {email}\nFree credit: {'yes' if free else 'no'}\n")
        # Same answer for new and existing accounts, so this can't be used to probe emails.
        return {"ok": True, "sent_to": email}

    @router.post("/v1/keys/rotate")
    async def rotate_keys_route(x_plek_token: str = Header(default="")):
        """For a leaked key: revoke every key on the account and email a new one to the account's address."""
        with Session(engine) as db:
            account = billing.account_for_key(db, x_plek_token)
            if account is None:
                return error(401, "invalid_token", hint="Send your key in the X-Plek-Token header.")
            try:
                return rotate_keys(settings, mailer, db, account)
            except PlekError as failure:
                return JSONResponse(failure.body, status_code=failure.status)

    @router.post("/v1/topup")
    async def topup(request: Request, x_plek_token: str = Header(default="")):
        body = await request.json()
        with Session(engine) as db:
            account = billing.account_for_key(db, x_plek_token)
        if account is None:
            return error(401, "invalid_token", hint="Send your key in the X-Plek-Token header.")
        return start_topup(settings, checkout, account, body.get("amount_usd"))

    @router.post("/v1/stripe/webhook", include_in_schema=False)
    async def stripe_webhook(request: Request, stripe_signature: str = Header(default="")):
        payload = await request.body()
        if not stripe_signature_ok(payload, stripe_signature, settings.stripe_webhook_secret):
            return error(400, "bad_signature")

        event = json.loads(payload)
        session = event.get("data", {}).get("object", {})
        if event.get("type") != "checkout.session.completed" or session.get("payment_status") != "paid":
            return {"ok": True, "ignored": event.get("type")}

        account_id = int(session.get("metadata", {}).get("account_id", 0))
        amount_micro = int(session.get("amount_total", 0)) * MICRO_PER_CENT
        with Session(engine) as db:
            account = db.get(Account, account_id)
            if account is None:
                log.error("paid Stripe session %s for unknown account %s", session.get("id"), account_id)
                return {"ok": True, "ignored": "unknown_account"}
            # The payment row and the credit are saved together: both or neither.
            try:
                db.add(Payment(account_id=account.id, stripe_session_id=session["id"], amount_micro=amount_micro))
                db.exec(update(Account).where(Account.id == account.id).values(balance_micro=Account.balance_micro + amount_micro))
                db.commit()
            except IntegrityError:
                db.rollback()
                return {"ok": True, "ignored": "already_credited"}  # Stripe sent it again
            email = account.email
        alert(f"plek: ${amount_micro / 1_000_000:.2f} top-up", f"{email} added ${amount_micro / 1_000_000:.2f}.\n")
        return {"ok": True}

    return router

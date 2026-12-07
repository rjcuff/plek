"""Sign-up by email, Stripe top-ups and the Stripe webhook."""

import hashlib
import hmac
import json
import re
import time
from dataclasses import replace

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from plek import billing
from plek.accounts import stripe_signature_ok
from plek.api import create_app
from plek.models import Account, Payment
from test_api import SETTINGS, FakeSource, NoVerifier, no_websites

WEBHOOK_SECRET = "whsec_test"
PAYMENTS = replace(SETTINGS, stripe_secret_key="sk_test_x", stripe_webhook_secret=WEBHOOK_SECRET)


class FakeMailer:
    def __init__(self):
        self.sent: list[tuple[str, str, str]] = []

    def send(self, to, subject, text):
        self.sent.append((to, subject, text))

    def key(self) -> str:
        """The API key in the last email."""
        return re.search(r"plek_[\w-]+", self.sent[-1][2]).group(0)


class FakeCheckout:
    def __init__(self):
        self.sessions = []

    def create(self, account, cents, success_url, cancel_url):
        self.sessions.append((account.id, cents, success_url, cancel_url))
        return "https://checkout.stripe.test/s/1"


def app_client(engine, settings=PAYMENTS):
    mailer, checkout = FakeMailer(), FakeCheckout()
    app = create_app(
        settings, engine=engine, places_source=FakeSource(), enricher=no_websites,
        verifier=NoVerifier(), open_source=None, mailer=mailer, checkout=checkout,
    )
    return TestClient(app), mailer, checkout


def signed(payload: dict, secret: str = WEBHOOK_SECRET, at: int | None = None) -> tuple[bytes, dict]:
    body = json.dumps(payload).encode()
    t = str(at or int(time.time()))
    sig = hmac.new(secret.encode(), f"{t}.".encode() + body, hashlib.sha256).hexdigest()
    return body, {"Stripe-Signature": f"t={t},v1={sig}", "Content-Type": "application/json"}


def paid_event(account_id: int, cents: int = 2000, session_id: str = "cs_1") -> dict:
    return {
        "type": "checkout.session.completed",
        "data": {"object": {"id": session_id, "payment_status": "paid", "amount_total": cents, "metadata": {"account_id": str(account_id)}}},
    }


# --- sign-up ----------------------------------------------------------------


def test_signup_emails_a_working_key_and_gives_free_credit(engine):
    client, mailer, _ = app_client(engine)
    response = client.post("/v1/signup", json={"email": "Ann@Agency.com"})
    assert response.json() == {"ok": True, "sent_to": "ann@agency.com"}
    assert "plek_" not in response.text  # the key only goes by email

    key = mailer.key()
    assert mailer.sent[0][0] == "ann@agency.com"
    assert "$1.00 of free credit" in mailer.sent[0][2]
    assert client.get("/v1/balance", headers={"X-Plek-Token": key}).json()["balance_micro"] == 1_000_000


def test_signup_again_sends_a_new_key_without_more_free_credit(engine):
    client, mailer, _ = app_client(engine)
    client.post("/v1/signup", json={"email": "ann@agency.com"})
    first = mailer.key()
    client.post("/v1/signup", json={"email": "ann@agency.com"})
    second = mailer.key()

    assert first != second
    assert "free credit" not in mailer.sent[1][2]
    for key in (first, second):
        assert client.get("/v1/balance", headers={"X-Plek-Token": key}).json()["balance_micro"] == 1_000_000


def test_signup_rejects_bad_email_and_limits_keys_per_hour(engine):
    client, mailer, _ = app_client(engine)
    assert client.post("/v1/signup", json={"email": "not-an-email"}).status_code == 422
    for _ in range(3):
        assert client.post("/v1/signup", json={"email": "ann@agency.com"}).status_code == 200
    response = client.post("/v1/signup", json={"email": "ann@agency.com"})
    assert response.status_code == 429
    assert response.json()["error"] == "too_many_keys"
    assert len(mailer.sent) == 3


# --- top-up -------------------------------------------------------------------


def test_topup_returns_a_checkout_link(engine):
    client, mailer, checkout = app_client(engine)
    client.post("/v1/signup", json={"email": "ann@agency.com"})
    response = client.post("/v1/topup", json={"amount_usd": 20}, headers={"X-Plek-Token": mailer.key()})

    assert response.json() == {"url": "https://checkout.stripe.test/s/1", "amount_usd": 20}
    _, cents, success_url, cancel_url = checkout.sessions[0]
    assert cents == 2000
    assert success_url == "https://plek.test/topup/done/"
    assert cancel_url == "https://plek.test/topup/"


def test_topup_checks_amount_key_and_setup(engine):
    client, mailer, checkout = app_client(engine)
    client.post("/v1/signup", json={"email": "ann@agency.com"})
    headers = {"X-Plek-Token": mailer.key()}

    assert client.post("/v1/topup", json={"amount_usd": 2}, headers=headers).status_code == 422
    assert client.post("/v1/topup", json={"amount_usd": "lots"}, headers=headers).status_code == 422
    assert client.post("/v1/topup", json={"amount_usd": 20}, headers={"X-Plek-Token": "plek_nope"}).status_code == 401
    assert checkout.sessions == []

    unconfigured, *_ = app_client(engine, SETTINGS)
    assert unconfigured.post("/v1/topup", json={"amount_usd": 20}, headers=headers).status_code == 503


# --- webhook ------------------------------------------------------------------


def test_paid_webhook_adds_credit_once(engine):
    client, *_ = app_client(engine)
    with Session(engine) as db:
        account = billing.create_account(db, "ann@agency.com", 0)
        account_id = account.id

    body, headers = signed(paid_event(account_id, cents=2000))
    assert client.post("/v1/stripe/webhook", content=body, headers=headers).json() == {"ok": True}
    # Stripe retries: the same session must not add credit twice.
    assert client.post("/v1/stripe/webhook", content=body, headers=headers).json()["ignored"] == "already_credited"

    with Session(engine) as db:
        assert db.get(Account, account_id).balance_micro == 20_000_000
        assert len(db.exec(select(Payment)).all()) == 1


def test_webhook_rejects_bad_signatures_and_ignores_other_events(engine):
    client, *_ = app_client(engine)
    with Session(engine) as db:
        account_id = billing.create_account(db, "ann@agency.com", 0).id

    body, headers = signed(paid_event(account_id), secret="whsec_wrong")
    assert client.post("/v1/stripe/webhook", content=body, headers=headers).status_code == 400

    unpaid = paid_event(account_id)
    unpaid["data"]["object"]["payment_status"] = "unpaid"
    body, headers = signed(unpaid)
    assert client.post("/v1/stripe/webhook", content=body, headers=headers).json()["ignored"] == "checkout.session.completed"

    with Session(engine) as db:
        assert db.get(Account, account_id).balance_micro == 0


def test_signature_check_rejects_old_timestamps():
    body, headers = signed({"a": 1}, at=int(time.time()) - 3600)
    assert not stripe_signature_ok(body, headers["Stripe-Signature"], WEBHOOK_SECRET)
    body, headers = signed({"a": 1})
    assert stripe_signature_ok(body, headers["Stripe-Signature"], WEBHOOK_SECRET)
    assert not stripe_signature_ok(body, headers["Stripe-Signature"], "")
    assert not stripe_signature_ok(body, "garbage", WEBHOOK_SECRET)


# --- key rotation and safety -----------------------------------------------------


def test_rotate_revokes_every_key_and_emails_a_new_one(engine):
    client, mailer, _ = app_client(engine)
    client.post("/v1/signup", json={"email": "ann@agency.com"})
    first = mailer.key()
    client.post("/v1/signup", json={"email": "ann@agency.com"})
    second = mailer.key()

    response = client.post("/v1/keys/rotate", headers={"X-Plek-Token": first})
    assert response.json() == {"ok": True, "revoked": 2, "sent_to": "ann@agency.com"}
    assert "plek_" not in response.text  # the new key only goes by email
    new = mailer.key()
    assert mailer.sent[-1][0] == "ann@agency.com"

    for old in (first, second):
        assert client.get("/v1/balance", headers={"X-Plek-Token": old}).status_code == 401
    assert client.get("/v1/balance", headers={"X-Plek-Token": new}).json()["balance_micro"] == 1_000_000


def test_rotate_needs_a_live_key(engine):
    client, mailer, _ = app_client(engine)
    assert client.post("/v1/keys/rotate").status_code == 401
    assert client.post("/v1/keys/rotate", headers={"X-Plek-Token": "plek_nope"}).status_code == 401
    assert mailer.sent == []


def test_unsent_key_email_is_not_logged(caplog):
    from plek.accounts import Resend

    with caplog.at_level("WARNING"):
        Resend("", "plek <keys@plek.test>").send("ann@agency.com", "Your plek API key", "key: plek_secret123")
    assert "plek_secret123" not in caplog.text
    assert "not sent" in caplog.text


def test_responses_carry_security_headers(engine):
    client, _, _ = app_client(engine)
    headers = client.get("/health").headers
    assert headers["X-Frame-Options"] == "DENY"
    assert headers["X-Content-Type-Options"] == "nosniff"
    assert "max-age" in headers["Strict-Transport-Security"]
    assert "frame-ancestors 'none'" in headers["Content-Security-Policy"]
    # The API reference loads Swagger from a CDN, so it keeps no strict policy.
    assert "Content-Security-Policy" not in client.get("/docs").headers


def test_operator_gets_a_note_on_new_accounts_and_payments_but_never_a_key(engine):
    client, mailer, _ = app_client(engine, settings=replace(PAYMENTS, alert_email="ops@plek.test"))
    client.post("/v1/signup", json={"email": "ann@agency.com"})
    client.post("/v1/signup", json={"email": "ann@agency.com"})  # a second key: no note
    notes = [m for m in mailer.sent if m[0] == "ops@plek.test"]
    assert len(notes) == 1 and "ann@agency.com" in notes[0][2]

    with Session(engine) as db:
        account = db.exec(select(Account).where(Account.email == "ann@agency.com")).one()
    body, headers = signed(paid_event(account.id, cents=2500))
    client.post("/v1/stripe/webhook", content=body, headers=headers)
    notes = [m for m in mailer.sent if m[0] == "ops@plek.test"]
    assert notes[-1][1] == "plek: $25.00 top-up"
    assert not any("plek_" in text for _, _, text in notes)


def test_no_notes_without_an_alert_address(engine):
    client, mailer, _ = app_client(engine)
    client.post("/v1/signup", json={"email": "ann@agency.com"})
    assert [to for to, _, _ in mailer.sent] == ["ann@agency.com"]


# --- free credit: one per person ------------------------------------------------


def balance_after_signup(client, mailer, email, ip="198.51.100.1") -> int:
    assert client.post("/v1/signup", json={"email": email}, headers={"Fly-Client-IP": ip}).status_code == 200
    return client.get("/v1/balance", headers={"X-Plek-Token": mailer.key()}).json()["balance_micro"]


def test_gmail_aliases_get_no_second_free_credit(engine):
    client, mailer, _ = app_client(engine)
    assert balance_after_signup(client, mailer, "ann.lee@gmail.com", "198.51.100.1") == 1_000_000
    for alias, ip in [("annlee+2@gmail.com", "198.51.100.2"), ("A.N.N.L.E.E@googlemail.com", "198.51.100.3")]:
        assert balance_after_signup(client, mailer, alias, ip) == 0
    assert "one per person" in mailer.sent[-1][2]


def test_one_free_credit_per_network(engine):
    client, mailer, _ = app_client(engine)
    assert balance_after_signup(client, mailer, "ann@agency.com", "198.51.100.1") == 1_000_000
    assert balance_after_signup(client, mailer, "bob@agency.com", "198.51.100.1") == 0
    assert balance_after_signup(client, mailer, "cy@other.com", "198.51.100.9") == 1_000_000


def test_throwaway_inboxes_get_no_free_credit(engine):
    client, mailer, _ = app_client(engine)
    assert balance_after_signup(client, mailer, "x@mailinator.com") == 0
    assert balance_after_signup(client, mailer, "y@eu.yopmail.com", "198.51.100.2") == 0


def test_free_credits_stop_at_the_daily_cap(engine, monkeypatch):
    from plek import free_credit
    monkeypatch.setattr(free_credit, "FREE_CREDITS_PER_DAY", 2)
    client, mailer, _ = app_client(engine)
    assert balance_after_signup(client, mailer, "a@one.com", "198.51.100.1") == 1_000_000
    assert balance_after_signup(client, mailer, "b@two.com", "198.51.100.2") == 1_000_000
    assert balance_after_signup(client, mailer, "c@three.com", "198.51.100.3") == 0


def test_accounts_from_before_count_as_having_had_their_credit(engine):
    with Session(engine) as db:
        billing.create_account(db, "old.user@gmail.com", 1_000_000)
    client, mailer, _ = app_client(engine)  # the app records old accounts at start
    assert balance_after_signup(client, mailer, "olduser+new@gmail.com") == 0

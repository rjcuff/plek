"""Rate limits, the sign-up cap per IP and the free-tier pull size."""

from sqlmodel import Session

from plek.limits import FREE_MAX_LIMIT, RateLimiter
from plek.models import Payment
from test_accounts import app_client
from test_api import FakeSource, make_client


def test_rate_limiter_counts_per_key_and_resets():
    now = [0.0]
    limiter = RateLimiter(2, 60, clock=lambda: now[0])
    assert limiter.hit("a") and limiter.hit("a")
    assert not limiter.hit("a")
    assert limiter.hit("b")
    now[0] = 61
    assert limiter.hit("a")


def test_too_many_requests_per_account_get_429(engine):
    client, headers = make_client(engine, FakeSource())
    params = {"q": "dentist", "near": "Phoenix", "limit": 1}
    for _ in range(60):
        assert client.get("/v1/places", params=params, headers=headers).status_code == 200
    response = client.get("/v1/places", params=params, headers=headers)
    assert response.status_code == 429
    assert response.json()["error"] == "rate_limited"


def test_free_accounts_are_capped_until_they_pay(engine):
    client, headers = make_client(engine, FakeSource(), balance_micro=50_000_000)
    params = {"q": "dentist", "near": "Phoenix", "limit": FREE_MAX_LIMIT + 1}
    for path in ("/v1/places", "/v1/leads"):
        response = client.get(path, params=params, headers=headers)
        assert response.status_code == 403
        assert response.json()["error"] == "free_tier_limit"
    assert client.post("/v1/jobs/leads", params=params, headers=headers).status_code == 403

    with Session(engine) as db:
        db.add(Payment(account_id=1, stripe_session_id="cs_1", amount_micro=10_000_000))
        db.commit()
    assert client.get("/v1/places", params=params, headers=headers).status_code == 200


def test_new_accounts_per_ip_are_capped(engine):
    client, mailer, _ = app_client(engine)
    for i in range(5):
        assert client.post("/v1/signup", json={"email": f"a{i}@agency.com"}).status_code == 200
    response = client.post("/v1/signup", json={"email": "a5@agency.com"})
    assert response.status_code == 429
    assert response.json()["error"] == "too_many_signups"
    # Existing accounts can still get a new key.
    assert client.post("/v1/signup", json={"email": "a0@agency.com"}).status_code == 200
    # Another network is unaffected.
    assert client.post("/v1/signup", json={"email": "b@agency.com"}, headers={"Fly-Client-IP": "203.0.113.9"}).status_code == 200


def test_open_data_is_the_default_until_google_is_set_up():
    from plek.service import Plek, PlekError
    from plek.config import Settings
    import pytest

    plek = Plek(settings=Settings(), places_source=None, enricher=None, verifier=None, google_ready=False)
    assert plek.pick_source(None) == "open"
    assert plek.pick_source("open") == "open"
    with pytest.raises(PlekError) as error:
        plek.pick_source("google")
    assert error.value.status == 503
    assert Plek(settings=Settings(), places_source=None, enricher=None, verifier=None).pick_source(None) == "google"

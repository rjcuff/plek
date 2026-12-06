import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from conftest import load_fixture
from plek import billing
from plek.api import create_app
from plek.config import Settings
from plek.models import CallRecord
from plek.sources.dataforseo import SourceError, parse_response

SETTINGS = Settings(database_url="sqlite://", public_url="https://plek.test")


class FakeSource:
    """Stands in for DataForSEO: returns the recorded fixture, or fails."""

    def __init__(self, fail: bool = False):
        self.fail = fail
        self.calls = 0

    def search(self, query, near, limit):
        self.calls += 1
        if self.fail:
            raise SourceError("provider down")
        return parse_response(load_fixture("dataforseo_maps_dentists.json"))


def no_websites(urls):
    return {}


class NoVerifier:
    def verify(self, email):
        raise AssertionError("verify should not be called")


def run_now(engine, plek, job_id):
    """Run background jobs immediately, so tests don't need threads."""
    from plek.jobs import run_job
    run_job(engine, plek, job_id)


def make_client(engine, source, balance_micro=1_000_000, enricher=no_websites, verifier=None, open_source=None, job_runner=run_now, mail_check=None, npi=None):
    with Session(engine) as db:
        account = billing.create_account(db, "agent@example.com", balance_micro)
        key = billing.create_api_key(db, account)
    app = create_app(SETTINGS, engine=engine, places_source=source, enricher=enricher, verifier=verifier or NoVerifier(), open_source=open_source, job_runner=job_runner, mail_check=mail_check, npi=npi)
    return TestClient(app), {"X-Plek-Token": key}


def test_health(engine):
    client, _ = make_client(engine, FakeSource())
    assert client.get("/health").json() == {"ok": True}


def test_requires_a_valid_token(engine):
    client, _ = make_client(engine, FakeSource())
    response = client.get("/v1/places", params={"q": "dentist", "near": "Phoenix, AZ"})
    assert response.status_code == 401
    assert response.json()["error"] == "invalid_token"


def test_places_dedupes_charges_per_place_and_logs(engine):
    client, headers = make_client(engine, FakeSource())

    response = client.get("/v1/places", params={"q": "dentist", "near": "Phoenix, AZ", "limit": 10}, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2  # 3 results, 1 duplicate
    assert [p["name"] for p in body["places"]] == ["Sunrise Family Dental", "Desert Smiles"]
    assert body["cost_micro"] == 4_000  # 2 places x $0.002
    assert response.headers["X-Plek-Cost-Micro"] == "4000"
    assert body["balance_micro"] == 996_000

    with Session(engine) as db:
        call = db.exec(select(CallRecord)).one()
    assert (call.results, call.charged_micro, call.upstream_micro, call.status) == (2, 4_000, 2_000, 200)


def test_limit_trims_results_and_charge(engine):
    client, headers = make_client(engine, FakeSource())
    body = client.get("/v1/places", params={"q": "dentist", "near": "Phoenix", "limit": 1}, headers=headers).json()
    assert body["count"] == 1
    assert body["cost_micro"] == 2_000


def test_low_balance_gets_402_before_any_upstream_spend(engine):
    source = FakeSource()
    client, headers = make_client(engine, source, balance_micro=1_000)

    response = client.get("/v1/places", params={"q": "dentist", "near": "Phoenix", "limit": 10}, headers=headers)

    assert response.status_code == 402
    body = response.json()
    assert body["error"] == "insufficient_balance"
    assert body["topup_url"] == "https://plek.test/topup"
    assert body["needed_micro"] == 20_000
    assert source.calls == 0  # we never paid the provider


def test_provider_failure_is_free_and_logged(engine):
    client, headers = make_client(engine, FakeSource(fail=True))

    response = client.get("/v1/places", params={"q": "dentist", "near": "Phoenix"}, headers=headers)

    assert response.status_code == 502
    assert client.get("/v1/balance", headers=headers).json()["balance_micro"] == 1_000_000
    with Session(engine) as db:
        call = db.exec(select(CallRecord)).one()
    assert (call.status, call.charged_micro) == (502, 0)


@pytest.mark.parametrize("params", [{"q": "", "near": "Phoenix"}, {"q": "dentist"}, {"q": "d", "near": "P", "limit": 701}])
def test_bad_input_is_rejected(engine, params):
    client, headers = make_client(engine, FakeSource())
    assert client.get("/v1/places", params=params, headers=headers).status_code == 422

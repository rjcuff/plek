"""/v1/leads: places + contact details from websites + optional verification."""

from types import SimpleNamespace

from sqlmodel import Session, select

from plek.models import CallRecord
from test_api import FakeSource, make_client

SUNRISE = "https://sunrisedental.example/"


def fake_enricher(urls):
    # Only Sunrise has a website in the fixture; Desert Smiles has none.
    assert urls == [SUNRISE]
    return {
        SUNRISE: SimpleNamespace(
            emails=["hello@sunrisedental.example", "dr.lee@gmail.com"],
            phones=["+1 602-555-0101"],
            socials={"facebook": "https://facebook.com/sunrisedental"},
        )
    }


class FakeVerifier:
    def __init__(self):
        self.checked = []

    def verify(self, email):
        self.checked.append(email)
        return "valid", 500


def test_leads_adds_contacts_and_charges_email_premium(engine):
    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher)

    response = client.get("/v1/leads", params={"q": "dentist", "near": "Phoenix, AZ"}, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2 and body["with_email"] == 1
    sunrise, desert = body["places"]
    assert sunrise["emails"] == ["hello@sunrisedental.example", "dr.lee@gmail.com"]
    assert sunrise["socials"] == {"facebook": "https://facebook.com/sunrisedental"}
    assert desert["emails"] == [] and desert["socials"] == {}
    assert "verified_emails" not in sunrise
    # 2 places x $0.002 + 1 email lead x $0.003
    assert body["cost_micro"] == 7_000
    assert response.headers["X-Plek-Cost-Micro"] == "7000"


def test_leads_verify_checks_best_email_only(engine):
    verifier = FakeVerifier()
    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher, verifier=verifier)

    body = client.get("/v1/leads", params={"q": "dentist", "near": "Phoenix", "verify": "true"}, headers=headers).json()

    assert verifier.checked == ["hello@sunrisedental.example"]
    assert body["places"][0]["verified_emails"] == [{"email": "hello@sunrisedental.example", "status": "valid"}]
    assert body["cost_micro"] == 8_000  # + $0.001 for one verification
    with Session(engine) as db:
        call = db.exec(select(CallRecord)).one()
    assert (call.endpoint, call.upstream_micro) == ("/v1/leads", 2_000 + 500)


class BrokenVerifier:
    """A verifier whose check never runs, like MillionVerifier with no key or no credits."""

    def verify(self, email):
        return "unknown", 0


def test_leads_verify_is_free_when_the_check_does_not_run(engine):
    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher, verifier=BrokenVerifier())

    body = client.get("/v1/leads", params={"q": "dentist", "near": "Phoenix", "verify": "true"}, headers=headers).json()

    assert body["places"][0]["verified_emails"] == [{"email": "hello@sunrisedental.example", "status": "unknown"}]
    assert body["cost_micro"] == 7_000  # places and the email lead only, no verification charge


def test_leads_402_uses_worst_case_price(engine):
    # limit 10 with verify: 10 x (2,000 + 3,000 + 1,000) = 60,000 micro needed
    client, headers = make_client(engine, FakeSource(), balance_micro=59_999, enricher=fake_enricher)
    response = client.get("/v1/leads", params={"q": "d", "near": "P", "limit": 10, "verify": "true"}, headers=headers)
    assert response.status_code == 402
    assert response.json()["needed_micro"] == 60_000


class FakeMailCheck:
    def __init__(self, dead):
        self.dead = dead
        self.asked = None

    def dead_domains(self, domains):
        self.asked = domains
        return self.dead & domains


def test_emails_on_domains_without_mail_are_dropped_and_not_charged(engine):
    mail_check = FakeMailCheck(dead={"sunrisedental.example", "gmail.com"})
    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher, mail_check=mail_check)

    body = client.get("/v1/leads", params={"q": "dentist", "near": "Phoenix, AZ"}, headers=headers).json()

    assert mail_check.asked == {"sunrisedental.example", "gmail.com"}
    assert body["places"][0]["emails"] == []
    assert body["with_email"] == 0
    assert body["cost_micro"] == 4_000  # 2 places, no email premium


def test_only_dead_domains_lose_their_emails(engine):
    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher, mail_check=FakeMailCheck(dead={"gmail.com"}))

    body = client.get("/v1/leads", params={"q": "dentist", "near": "Phoenix, AZ"}, headers=headers).json()

    assert body["places"][0]["emails"] == ["hello@sunrisedental.example"]
    assert body["cost_micro"] == 7_000


class FakeRegistry:
    def __init__(self):
        self.query = None

    def add_to(self, rows, query):
        self.query = query
        for row in rows:
            row["npi"] = {"number": "1234567890", "official": {"name": "Dana Lee", "title": "Owner", "phone": None}}


def test_healthcare_registry_adds_owners_to_leads_for_free(engine):
    registry = FakeRegistry()
    client, headers = make_client(engine, FakeSource(), enricher=fake_enricher, npi=registry)

    body = client.get("/v1/leads", params={"q": "dentist", "near": "Phoenix, AZ"}, headers=headers).json()

    assert registry.query == "dentist"
    assert body["places"][0]["npi"]["official"]["name"] == "Dana Lee"
    assert body["cost_micro"] == 7_000

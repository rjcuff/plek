"""The public website: every page renders, prices match the API, waitlist works."""

import pytest
from sqlmodel import Session, select

from plek.models import WaitlistEntry
from test_api import FakeSource, make_client

PAGES = ["/", "/catalog", "/use-cases", "/quickstart", "/compare"]


@pytest.mark.parametrize("path", PAGES)
def test_pages_render(engine, path):
    client, _ = make_client(engine, FakeSource())
    page = client.get(path)
    assert page.status_code == 200
    assert "<title>" in page.text and "{{" not in page.text


def test_home_has_setup_line_and_real_prices(engine):
    client, _ = make_client(engine, FakeSource())
    page = client.get("/").text
    assert "set up plek - https://plek.test/llms.txt" in page
    # Prices on the page come from Settings: $0.50 open, $2 google, +$3 email, +$1 verify.
    for price in ["$0.5 / 1K", "$2 / 1K", "+$3 / 1K", "+$1 / 1K"]:
        assert price in page


def test_static_files_are_served(engine):
    client, _ = make_client(engine, FakeSource())
    assert client.get("/static/site.css").status_code == 200
    assert client.get("/static/site.js").status_code == 200
    assert client.get("/static/pin.svg").status_code == 200


def test_catalog_json_is_public_and_matches_prices(engine):
    client, _ = make_client(engine, FakeSource())
    body = client.get("/v1/catalog").json()
    by_id = {e["id"]: e for e in body["endpoints"]}
    assert by_id["places.open"]["price_micro"] == 500
    assert by_id["places.google"]["price_micro"] == 2_000
    assert by_id["leads"]["price_micro"] == 3_000
    assert by_id["leads.verify"]["price_micro"] == 1_000
    assert {s["name"] for s in body["sources"]} >= {"Overture Maps", "MillionVerifier"}


def test_waitlist_saves_once_and_rejects_bad_email(engine):
    client, _ = make_client(engine, FakeSource())
    assert client.post("/waitlist", json={"email": "Ann@Agency.com", "use_case": "roofers"}).json() == {"ok": True}
    assert client.post("/waitlist", json={"email": "ann@agency.com"}).json() == {"ok": True}  # duplicate, same answer
    assert client.post("/waitlist", json={"email": "not-an-email"}).status_code == 422
    with Session(engine) as db:
        entries = db.exec(select(WaitlistEntry)).all()
    assert [(e.email, e.use_case) for e in entries] == [("ann@agency.com", "roofers")]

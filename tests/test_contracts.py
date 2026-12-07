"""Federal contract winners from USAspending."""

from datetime import date

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from plek import billing
from plek.api import create_app
from plek.sources.contracts import FederalContracts, by_business, filters, parse_place
from plek.sources.dataforseo import SourceError
from test_api import SETTINGS, FakeSource, NoVerifier, no_websites


def award(name, uei, amount, started, agency="Department of Veterans Affairs", award_id="CONT_1"):
    return {"Recipient Name": name, "Recipient UEI": uei, "Award Amount": amount, "Start Date": started,
            "Awarding Agency": agency, "Description": f"work for {agency}", "generated_internal_id": award_id,
            "NAICS": {"code": "238160", "description": "ROOFING CONTRACTORS"},
            "Recipient Location": {"address_line1": "1 MAIN ST", "city_name": "DALLAS", "state_code": "TX", "zip5": "75201"}}


def usaspending(pages, requests=None, fail=False):
    def handler(request):
        if requests is not None:
            requests.append(request)
        if fail:
            return httpx.Response(500)
        page = len(requests) if requests is not None else 1
        return httpx.Response(200, json={"results": pages[page - 1], "page_metadata": {"hasNext": page < len(pages)}})
    return FederalContracts(httpx.Client(transport=httpx.MockTransport(handler)), today=lambda: date(2026, 12, 7))


def test_places_need_a_us_state():
    assert parse_place("Dallas, TX") == ("Dallas", "TX")
    assert parse_place("tx") == (None, "TX")
    assert parse_place("Dallas") is None and parse_place("Paris, FR") is None


def test_filters_use_industry_codes_or_keywords():
    roofer = filters("roofer", "Dallas, TX", date(2026, 6, 1), date(2026, 12, 7))
    assert roofer["naics_codes"] == {"require": ["238160"]}
    assert roofer["recipient_locations"] == [{"country": "USA", "state": "TX", "city": "Dallas"}]
    assert roofer["time_period"] == [{"start_date": "2026-06-01", "end_date": "2026-12-07"}]
    contractor = filters("contractor", "TX", date(2026, 6, 1), date(2026, 12, 7))  # 3-digit codes: words instead
    assert "naics_codes" not in contractor and contractor["keywords"] == ["contractor"]
    assert contractor["recipient_locations"] == [{"country": "USA", "state": "TX"}]
    assert "keywords" not in filters("", "TX", date(2026, 6, 1), date(2026, 12, 7))


def test_awards_roll_up_to_one_row_per_business_newest_first():
    rows = by_business([
        award("ACME ROOFING", "U1", 1000, "2026-08-01", award_id="A"),
        award("ACME ROOFING", "U1", 500.5, "2026-11-01", agency="Department of Defense", award_id="B"),
        award("BETA LLC", "U2", 20, "2026-10-01"),
    ])
    assert [r["name"] for r in rows] == ["ACME ROOFING", "BETA LLC"]
    acme = rows[0]
    assert acme["awards"] == 2 and acme["total_usd"] == 1500.5 and acme["latest_award"] == "2026-11-01"
    assert acme["agencies"] == ["Department of Veterans Affairs", "Department of Defense"]
    assert acme["award_url"] == "https://www.usaspending.gov/award/B"
    assert acme["city"] == "Dallas" and acme["category"] == "Roofing contractors"


def test_search_pages_until_it_has_enough_businesses():
    requests = []
    source = usaspending([[award("A", "1", 1, "2026-11-01")], [award("B", "2", 1, "2026-10-01")], [award("C", "3", 1, "2026-09-01")]], requests)
    assert [r["name"] for r in source.search("", "Dallas, TX", 180, 2)] == ["A", "B"]
    assert len(requests) == 2
    with pytest.raises(SourceError):
        usaspending([], fail=True).search("", "Dallas, TX", 180, 2)


def test_endpoint_charges_per_business_and_rejects_places_without_a_state(engine):
    with Session(engine) as db:
        key = billing.create_api_key(db, billing.create_account(db, "ann@agency.com", 1_000_000))
    app = create_app(SETTINGS, engine=engine, places_source=FakeSource(), enricher=no_websites, verifier=NoVerifier(),
                     open_source=None, contract_source=usaspending([[award("A", "1", 1, "2026-11-01"), award("B", "2", 1, "2026-10-01")]]))
    client = TestClient(app)
    headers = {"X-Plek-Token": key}
    body = client.get("/v1/contracts", params={"near": "Dallas, TX", "q": "roofing"}, headers=headers).json()
    assert body["count"] == 2 and body["cost_micro"] == 1000 and body["businesses"][0]["name"] == "A"
    response = client.get("/v1/contracts", params={"near": "Dallas"}, headers=headers)
    assert response.status_code == 422 and response.json()["error"] == "invalid_place"

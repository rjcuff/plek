from datetime import date

import httpx
import pytest

from plek.sources.dataforseo import SourceError
from plek.sources.new_businesses import NewBusinesses, find_city, where_clause
from test_api import FakeSource

SF_ROW = {"ownership_name": "Carlos Carrillo", "dba_name": "Carrillos Construction", "full_business_address": "12 Calypso Shrs",
          "city": "Novato", "state": "CA", "business_zip": "94949", "location_start_date": "2026-12-05T00:00:00.000",
          "self_reported_naics_code": "236115"}


def city_data(rows, requests=None, fail=False):
    def handler(request):
        if requests is not None:
            requests.append(request)
        return httpx.Response(500) if fail else httpx.Response(200, json=rows)
    return NewBusinesses(httpx.Client(transport=httpx.MockTransport(handler)), today=lambda: date(2026, 12, 6))


def test_finds_covered_cities():
    assert find_city("San Francisco, CA").name == "San Francisco"
    assert find_city("LA").name == "Los Angeles"
    assert find_city("Chicago, IL").name == "Chicago"
    assert find_city("Seattle, WA").name == "Seattle"
    assert find_city("Fort Worth, TX").place == "FORT WORTH"
    assert find_city("Boise, ID") is None


def test_filter_uses_industry_codes_or_a_safe_word_search():
    sf = find_city("San Francisco")
    clause = where_clause(sf, "roofer", date(2026, 11, 6), date(2026, 12, 6))
    assert "location_start_date >= '2026-11-06'" in clause and "starts_with(self_reported_naics_code, '238160')" in clause
    chicago = where_clause(find_city("Chicago"), "taco'; drop", date(2026, 11, 6), date(2026, 12, 6))
    assert "application_type = 'ISSUE'" in chicago
    assert "'TACO'" not in chicago and "%TACO%" in chicago and ";" not in chicago


def test_rows_come_back_in_one_shape_with_the_owner():
    requests = []
    rows = city_data([SF_ROW], requests).search("", "San Francisco", 30, 10)
    assert rows == [{
        "name": "Carrillos Construction", "legal_name": "Carlos Carrillo", "owner": "Carlos Carrillo",
        "address": "12 Calypso Shrs", "city": "Novato", "region": "CA", "postal_code": "94949",
        "category": None, "naics": "236115", "started": "2026-12-05", "source": "san_francisco_registered_businesses",
        "phone": None, "opens": None,
    }]
    assert requests[0].url.params["$order"] == "location_start_date DESC"


def test_failures_raise_source_error():
    with pytest.raises(SourceError):
        city_data([], fail=True).search("", "Chicago", 30, 10)
    with pytest.raises(SourceError):
        city_data([]).search("", "Boise, ID", 30, 10)


def test_endpoint_charges_open_price_per_business(engine):
    from test_api import SETTINGS, NoVerifier, no_websites
    from fastapi.testclient import TestClient
    from plek.api import create_app
    from plek import billing
    from sqlmodel import Session

    with Session(engine) as db:
        key = billing.create_api_key(db, billing.create_account(db, "ann@agency.com", 1_000_000))
    app = create_app(SETTINGS, engine=engine, places_source=FakeSource(), enricher=no_websites, verifier=NoVerifier(),
                     open_source=None, new_business_source=city_data([SF_ROW, {**SF_ROW, "dba_name": "Two"}]))
    client = TestClient(app)
    headers = {"X-Plek-Token": key}
    response = client.get("/v1/new-businesses", params={"near": "San Francisco, CA", "q": "contractor"}, headers=headers)
    body = response.json()
    assert response.status_code == 200 and body["count"] == 2 and body["cost_micro"] == 1000
    assert response.headers["X-Plek-Cost-Micro"] == "1000"
    assert client.get("/v1/balance", headers=headers).json()["balance_micro"] == 999_000

    response = client.get("/v1/new-businesses", params={"near": "Boise, ID"}, headers=headers)
    assert response.status_code == 422 and response.json()["error"] == "city_not_covered"


TEXAS_ROW = {"taxpayer_name": "MARIA LOPEZ", "taxpayer_organization_type": "IS", "outlet_name": "LOPEZ TACOS",
             "outlet_address": "12 ELM ST", "outlet_city": "DALLAS", "outlet_zip_code": "75201", "outlet_naics_code": "722513",
             "outlet_permit_issue_date": "2026-12-04T00:00:00.000", "outlet_first_sales_date": "2027-01-04T00:00:00.000"}


def test_any_texas_city_comes_from_state_permits_with_the_owner_and_opening_date():
    requests = []
    rows = city_data([TEXAS_ROW, {**TEXAS_ROW, "taxpayer_organization_type": "CL", "taxpayer_name": "5429 LBJ LLC"}], requests).search(
        "restaurant", "Dallas, TX", 30, 10)
    assert rows[0]["name"] == "LOPEZ TACOS" and rows[0]["owner"] == "MARIA LOPEZ"
    assert rows[0]["started"] == "2026-12-04" and rows[0]["opens"] == "2027-01-04" and rows[0]["region"] == "TX"
    assert rows[1]["owner"] is None  # a company, not a person
    where = requests[0].url.params["$where"]
    assert "upper(outlet_city) = 'DALLAS'" in where
    assert "outlet_first_sales_date >= '2026-05-10'" in where  # 30 days back, then 180 more and "(outlet_naics_code >= 722500 AND outlet_naics_code < 722600)" in where


def test_texas_city_names_cannot_inject_into_the_filter():
    city = find_city("Dallas'; drop table x, TX")
    clause = where_clause(city, "", date(2026, 11, 6), date(2026, 12, 6))
    assert "'DALLAS DROP TABLE X'" in clause and ";" not in clause


def test_seattle_uses_compact_dates_and_has_a_phone():
    requests = []
    raw = {"trade_name": "FACE LINES", "business_legal_name": "FACE LINES LLC", "business_phone": "2533746008",
           "street_address": "11007 5TH AVE NE", "city": "SEATTLE", "state": "WA", "zip": "98125",
           "naics_code": "812199", "naics_description": "Other Personal Care Services", "license_start_date": "20261205"}
    rows = city_data([raw], requests).search("", "Seattle", 30, 10)
    assert rows[0]["phone"] == "2533746008" and rows[0]["started"] == "2026-12-05" and rows[0]["city"] == "Seattle"
    where = requests[0].url.params["$where"]
    assert "license_start_date >= '20261106'" in where and "upper(city) = 'SEATTLE'" in where

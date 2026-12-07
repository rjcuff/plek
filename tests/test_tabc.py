"""Texas liquor licenses on bar and restaurant leads."""

from datetime import date

import httpx

from plek.sources.tabc import TexasLiquorLicenses, sells_alcohol

TUPINAMBA = {"license_id": "200214355", "license_type": "MB", "trade_name": "Tupinamba Cafe", "owner": "Mexican Central LLC",
             "address": "9665 N Central Expy", "city": "Dallas", "primary_status": "Active",
             "original_issue_date": "2026-12-05T00:00:00.000", "expiration_date": "2028-12-04T00:00:00.000"}


def tabc(licenses, requests=None):
    def handler(request):
        if requests is not None:
            requests.append(request)
        return httpx.Response(200, json=licenses)
    return TexasLiquorLicenses(httpx.Client(transport=httpx.MockTransport(handler)), today=lambda: date(2026, 12, 7))


def test_only_queries_about_places_that_sell_alcohol():
    assert sells_alcohol("restaurant") and sells_alcohol("craft brewery") and sells_alcohol("Bars")
    assert not sells_alcohol("roofer") and not sells_alcohol("dentist")
    assert not sells_alcohol("barber") and not sells_alcohol("barbershop")  # whole words only


def test_texas_bars_get_their_license_with_owner_and_dates():
    requests = []
    rows = [{"name": "Tupinamba Cafe", "address": "9665 N Central Expy", "city": "Dallas", "region": "TX"},
            {"name": "Tupinamba Cafe", "address": "1 Elm St", "city": "Denver", "region": "CO"}]
    tabc([TUPINAMBA], requests).add_to(rows, "restaurant")
    assert rows[0]["liquor_license"] == {
        "state": "TX", "authority": "TABC", "type": "MB", "type_name": "Mixed Beverage Permit", "number": "200214355",
        "name": "Tupinamba Cafe", "owner": "Mexican Central LLC", "issued": "2026-12-05", "expires": "2028-12-04",
        "status": "Active", "active": True,
    }
    assert "liquor_license" not in rows[1]  # not in Texas
    assert len(requests) == 1 and "upper(city) = 'DALLAS'" in requests[0].url.params["$where"]


def test_active_license_wins_and_no_match_is_none():
    old = {**TUPINAMBA, "license_id": "1", "primary_status": "Surrendered"}
    rows = [{"name": "Tupinamba Cafe", "address": "9665 N Central Expy", "city": "Dallas", "region": "TX"},
            {"name": "Other Place Grill", "address": "5 Oak", "city": "Dallas", "region": "TX"}]
    tabc([old, TUPINAMBA]).add_to(rows, "bar")
    assert rows[0]["liquor_license"]["number"] == "200214355"
    assert rows[1]["liquor_license"] is None


def test_other_trades_are_left_alone():
    rows = [{"name": "Tupinamba Cafe", "address": "9665 N Central Expy", "city": "Dallas", "region": "TX"}]
    tabc([TUPINAMBA]).add_to(rows, "roofer")
    assert "liquor_license" not in rows[0]

from datetime import date

import httpx

from plek.sources.tdlr import TexasLicenses, best_match, in_texas, license_types_for

SK = {"license_type": "Electrical Contractor", "license_number": "21647", "business_name": "SK ELECTRIC INC",
      "owner_name": "SK ELECTRIC INC", "business_telephone": "2143153843", "business_address_line1": "9966 MONROE DR",
      "business_city_state_zip": "DALLAS TX 75220-1402", "license_expiration_date_mmddccyy": "03/12/2027"}
WOLF = {"license_type": "A/C Contractor", "license_number": "2865", "business_name": "WOLF COOLING EXPERTS",
        "owner_name": "WOLF, JAMES R", "license_expiration_date_mmddccyy": "02/06/2025"}


def portal(licenses, requests=None, fail=False):
    def handler(request):
        if requests is not None:
            requests.append(request.url.params["$where"])
        return httpx.Response(500) if fail else httpx.Response(200, json=licenses)
    return TexasLicenses(httpx.Client(transport=httpx.MockTransport(handler)), today=lambda: date(2026, 12, 6))


def test_knows_which_queries_are_licensed_trades():
    assert license_types_for("electrician") == ["Electrical Contractor", "Electrical Sign Contractor"]
    assert license_types_for("HVAC repair") == ["A/C Contractor"]
    assert license_types_for("hair salon")
    assert license_types_for("dentist") is None


def test_texas_by_region_or_address():
    assert in_texas({"region": "TX"}) and in_texas({"region": "US-TX"}) and in_texas({"region": "Texas"})
    assert in_texas({"address": "1 Main St, Dallas, TX 75201"})
    assert not in_texas({"region": "FL"})


def test_adds_the_license_by_phone():
    rows = [{"name": "SK Electric", "phone": "(214) 315-3843", "city": "Dallas", "region": "TX"}]
    portal([SK]).add_to(rows, "electrician")
    assert rows[0]["license"] == {
        "state": "TX", "authority": "TDLR", "type": "Electrical Contractor", "number": "21647",
        "name": "SK ELECTRIC INC", "holder": "SK ELECTRIC INC", "expires": "2027-03-12", "active": True,
    }


def test_name_match_without_address_needs_two_words_and_flags_expired():
    rows = [{"name": "Wolf Cooling Experts", "phone": None, "city": "Plano", "region": "TX"}]
    portal([WOLF]).add_to(rows, "hvac")
    assert rows[0]["license"]["holder"] == "WOLF, JAMES R"
    assert rows[0]["license"]["active"] is False  # expired in 2025


def test_weak_names_do_not_match():
    sign_shop = {**SK, "business_name": "MR MO SIGNS", "business_telephone": "9999999999"}
    assert best_match({"name": "Mr. Electric Of Dallas", "city": "Dallas"}, [sign_shop]) is None
    other = {**WOLF, "business_name": "A&G CLIMATE CONTROL"}
    assert best_match({"name": "D & D Climate Control", "city": "Houston"}, [other]) is None
    nails = {**SK, "business_name": "SISTER NAILS", "business_telephone": "", "business_city_state_zip": "AUSTIN TX 78701"}
    assert best_match({"name": "Little Sister Salon", "city": "Austin"}, [nails]) is None


def test_only_texas_trade_leads_are_looked_up_and_failures_give_none():
    requests = []
    rows = [{"name": "SK Electric", "phone": "2143153843", "region": "TX"}, {"name": "Sunny Electric", "region": "FL"}]
    portal([], requests=requests, fail=True).add_to(rows, "electrician")
    assert rows[0]["license"] is None
    assert "license" not in rows[1]
    assert len(requests) == 1 and "business_telephone = '2143153843'" in requests[0]

    rows = [{"name": "Smile Dental", "region": "TX"}]
    portal([SK]).add_to(rows, "dentist")
    assert "license" not in rows[0]

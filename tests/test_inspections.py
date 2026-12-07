"""Restaurant health inspections on food leads."""

import httpx

from plek.sources.inspections import Inspections, authority_for, serves_food

KC_ROWS = [  # one row per violation, two inspections of the same place
    {"name": "THE REDD DOG", "address": "1 PIKE ST", "zip_code": "98101", "inspection_date": "2026-12-09T00:00:00.000",
     "inspection_result": "Unsatisfactory", "grade": "Excellent", "inspection_score": "10.00", "violation_description": "1100 - Date marking"},
    {"name": "THE REDD DOG", "address": "1 PIKE ST", "zip_code": "98101", "inspection_date": "2026-12-09T00:00:00.000",
     "inspection_result": "Unsatisfactory", "grade": "Excellent", "inspection_score": "10.00", "violation_description": "2200 - Cold holding"},
    {"name": "THE REDD DOG", "address": "1 PIKE ST", "zip_code": "98101", "inspection_date": "2026-05-01T00:00:00.000",
     "inspection_result": "Satisfactory", "grade": "Excellent", "inspection_score": "0.00", "violation_description": None},
]
CHICAGO_ROWS = [{"dba_name": "PEEPLE'S TACOS", "address": "5944 W CHICAGO AVE", "zip": "60651", "inspection_date": "2026-12-03T00:00:00.000",
                 "results": "Fail", "violations": "3. MANAGEMENT - Comments: none | 38. INSECTS, RODENTS - Comments: droppings"}]


def city_data(rows, requests=None, fail_first=False):
    calls = []

    def handler(request):
        calls.append(request)
        if requests is not None:
            requests.append(request)
        if fail_first and len(calls) == 1:
            return httpx.Response(503)
        return httpx.Response(200, json=rows)
    return Inspections(httpx.Client(transport=httpx.MockTransport(handler)))


def test_covered_areas_come_from_the_zip_code():
    assert authority_for({"postal_code": "60651"}).name.startswith("Chicago")
    assert authority_for({"postal_code": "98101-1234"}).name.startswith("Public Health - Seattle")
    assert authority_for({"postal_code": "11201"}).name.startswith("NYC")
    assert authority_for({"postal_code": "75201"}) is None and authority_for({}) is None
    assert serves_food("restaurants") and serves_food("coffee shop") and not serves_food("roofer")


def test_latest_inspection_with_its_violations():
    requests = []
    rows = [{"name": "The Redd Dog", "address": "1 Pike St", "postal_code": "98101"}]
    city_data(KC_ROWS, requests).add_to(rows, "bar")
    assert rows[0]["inspection"] == {
        "authority": "Public Health - Seattle & King County", "name": "THE REDD DOG", "date": "2026-12-09",
        "result": "Unsatisfactory", "grade": "Excellent", "score": "10.00", "critical": None,
        "violations": ["1100 - Date marking", "2200 - Cold holding"],
    }
    where = requests[0].url.params["$where"]
    assert "zip_code = '98101'" in where and "%REDD%" in where


def test_chicago_violations_are_split_and_a_blip_is_retried():
    rows = [{"name": "Peeple's Tacos", "address": "5944 W Chicago Ave", "postal_code": "60651"}]
    city_data(CHICAGO_ROWS, fail_first=True).add_to(rows, "tacos")
    assert rows[0]["inspection"]["result"] == "Fail"
    assert rows[0]["inspection"]["violations"] == ["3. MANAGEMENT", "38. INSECTS, RODENTS"]


def test_other_places_and_trades_are_left_alone():
    rows = [{"name": "The Redd Dog", "address": "1 Pike St", "postal_code": "98101"},
            {"name": "Dallas Diner", "address": "1 Elm", "postal_code": "75201"}]
    city_data(KC_ROWS).add_to(rows, "roofer")
    assert "inspection" not in rows[0]
    city_data([]).add_to(rows, "diner")
    assert rows[0]["inspection"] is None and "inspection" not in rows[1]

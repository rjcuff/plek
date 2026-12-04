import json

import httpx
import pytest

from conftest import load_fixture
from plek.sources.dataforseo import LIVE_URL, DataForSEO, SourceError, build_task, parse_response


def test_build_task_puts_place_in_keyword_and_caps_depth():
    task = build_task("dentist", "Phoenix, AZ", 5000)
    assert task == [
        {"keyword": "dentist in Phoenix, AZ", "location_code": 2840, "language_code": "en", "depth": 700}
    ]


def test_parse_response_maps_fields_and_skips_ads():
    result = parse_response(load_fixture("dataforseo_maps_dentists.json"))

    names = [p.name for p in result.places]
    assert "Sponsored Dental Group" not in names  # the ad is skipped
    assert len(result.places) == 3  # de-duplication happens later, in the API

    sunrise = result.places[0]
    assert sunrise.name == "Sunrise Family Dental"
    assert sunrise.city == "Phoenix"
    assert sunrise.region == "Arizona"
    assert sunrise.postal_code == "85004"
    assert sunrise.phone == "+1 602-555-0101"
    assert sunrise.website == "https://sunrisedental.example/"
    assert sunrise.rating == 4.8
    assert sunrise.review_count == 312
    assert sunrise.categories == ["Dentist", "Cosmetic dentist"]
    assert sunrise.google_place_id == "ChIJ_test_sunrise"

    # A business with no rating or website still parses.
    desert = result.places[1]
    assert desert.rating is None and desert.website is None

    assert result.upstream_micro == 2000  # $0.002


def test_parse_response_raises_on_provider_error():
    with pytest.raises(SourceError):
        parse_response({"status_code": 40100, "status_message": "Unauthorized."})


def test_parse_response_raises_on_task_error():
    body = {"status_code": 20000, "cost": 0, "tasks": [{"status_code": 40501, "status_message": "Invalid Field"}]}
    with pytest.raises(SourceError, match="Invalid Field"):
        parse_response(body)


def test_search_sends_basic_auth_and_task():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["auth"] = request.headers["authorization"]
        seen["body"] = request.read()
        return httpx.Response(200, json=load_fixture("dataforseo_maps_dentists.json"))

    client = httpx.Client(transport=httpx.MockTransport(handler))
    result = DataForSEO("login", "secret", client=client).search("dentist", "Phoenix, AZ", 10)

    assert seen["url"] == LIVE_URL
    assert seen["auth"].startswith("Basic ")
    assert json.loads(seen["body"])[0]["keyword"] == "dentist in Phoenix, AZ"
    assert len(result.places) == 3


def test_search_turns_http_failure_into_source_error():
    client = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(500)))
    with pytest.raises(SourceError):
        DataForSEO("login", "secret", client=client).search("dentist", "Phoenix, AZ", 10)

"""The free Overture source, on a tiny data file built inside the test."""

import duckdb
import pytest

from plek.sources.dataforseo import SourceError
from plek.sources.overture import Overture, category_matches, clean_website, parse_near, stem
from test_api import FakeSource, make_client


@pytest.fixture
def overture(tmp_path):
    """Same columns as scripts/download_overture.py writes."""
    con = duckdb.connect()
    con.execute(f"""
        COPY (SELECT * FROM (VALUES
            ('a', 'Sunrise Family Dental', 'dental_clinic', 'general_dentistry', '100 E Example St', 'Phoenix', 'US-AZ', '85004',
             '+16025550101', 'https://www.SunriseDental.example/?sc_cid=Facebook', ['Hello@SunriseDental.example'],
             ['https://www.facebook.com/sunrisedental'], 0.99, 'open', -112.07, 33.45, 'meta', 'CDLA'),
            ('b', 'Desert Smiles', 'dental_clinic', 'pediatric_dentistry', '200 W Sample Ave', 'Phoenix', 'US-AZ', '85003',
             '+16025550102', NULL, NULL, NULL, 0.80, 'open', -112.08, 33.46, 'meta', 'CDLA'),
            ('c', 'Phoenix Student Union', 'college_university', 'college_university', '1 Campus Way', 'Phoenix', 'US-AZ', '85004',
             NULL, NULL, NULL, NULL, 0.95, 'open', -112.07, 33.45, 'meta', 'CDLA'),
            ('d', 'Tucson Dental', 'dental_clinic', 'general_dentistry', '5 Far St', 'Tucson', 'US-AZ', '85701',
             NULL, NULL, NULL, NULL, 0.99, 'open', -110.97, 32.22, 'meta', 'CDLA'),
            ('e', 'Glow Med Spa', 'beauty_salon', 'beauty_salon', '9 Glow Rd', 'Phoenix', 'US-AZ', '85004',
             NULL, NULL, NULL, NULL, 0.70, 'open', -112.06, 33.44, 'meta', 'CDLA')
        ) t(id, name, category, taxonomy, address, city, region, postal_code, phone, website, emails, socials,
            confidence, operating_status, longitude, latitude, dataset, license))
        TO '{tmp_path / "places_us.parquet"}' (FORMAT parquet)
    """)
    con.execute(f"""
        COPY (SELECT * FROM (VALUES
            ('Phoenix', 'locality', 'US-AZ', -112.33, -111.92, 33.29, 33.75),
            ('Phoenix', 'locality', 'US-OR', -122.83, -122.80, 42.26, 42.29),
            ('Tucson', 'locality', 'US-AZ', -111.08, -110.71, 32.05, 32.32)
        ) t(name, subtype, region, xmin, xmax, ymin, ymax))
        TO '{tmp_path / "localities_us.parquet"}' (FORMAT parquet)
    """)
    return Overture(tmp_path)


def test_stem_groups_word_forms():
    assert {stem(w) for w in ["dentist", "dentists", "dental", "dentistry"]} == {"dent"}
    assert stem("roofers") == stem("roofing") == "roof"
    assert stem("student") == "student"


def test_category_matches():
    assert category_matches("dentist", "general_dentistry")
    assert category_matches("dentists", "dental_clinic")
    assert not category_matches("dentist", "college_university")
    assert category_matches("hair salon", "hair_salon")
    assert not category_matches("hair salon", "nail_salon")
    assert category_matches("plumber", "plumbing_service")
    # Related but different businesses are left out unless asked for.
    assert not category_matches("dentist", "dental_supply_store")
    assert not category_matches("dentist", "b2b_dental_lab")
    assert not category_matches("dentist", "dentistry_school")
    assert category_matches("dental supply", "dental_supply_store")
    # Short words only prefix-match in multi-word queries.
    assert category_matches("med spa", "medical_spa")
    assert not category_matches("car", "child_care")
    # A plain word that only shares a stem is not a match (car dents, not dentists).
    assert not category_matches("dentist", "mobile_dent_repair")
    # Synonyms and word forms people actually type.
    assert category_matches("lawyer", "attorney_or_law_firm")
    assert category_matches("chiropractor", "chiropractic")
    assert category_matches("electrician", "electrician")


def test_parse_near():
    assert parse_near("Phoenix, AZ") == ("phoenix", "US-AZ")
    assert parse_near("phoenix, arizona") == ("phoenix", "US-AZ")
    assert parse_near("Phoenix") == ("phoenix", None)


def test_clean_website_drops_tracking():
    assert clean_website("https://www.SunriseDental.example/?sc_cid=x") == "https://www.sunrisedental.example/"
    assert clean_website("example.com") == "https://example.com/"
    assert clean_website(None) is None


def test_search_finds_dentists_in_phoenix_only(overture):
    result = overture.search("dentist", "Phoenix, AZ", 10)
    names = [p.name for p in result.places]
    assert names == ["Sunrise Family Dental", "Desert Smiles"]  # by confidence; no student union, no Tucson
    assert result.upstream_micro == 0

    sunrise = result.places[0]
    assert sunrise.source == "overture"
    assert sunrise.region == "AZ"
    assert sunrise.website == "https://www.sunrisedental.example/"
    assert sunrise.domain == "sunrisedental.example"
    assert sunrise.emails == ["hello@sunrisedental.example"]
    assert sunrise.category == "general_dentistry"


def test_search_matches_business_names(overture):
    assert [p.name for p in overture.search("med spa", "Phoenix, AZ", 10).places] == ["Glow Med Spa"]


def test_search_respects_limit(overture):
    assert len(overture.search("dentist", "Phoenix, AZ", 1).places) == 1


def test_state_picks_the_right_phoenix(overture):
    assert overture.search("dentist", "Phoenix, OR", 10).places == []


def test_unknown_place_is_a_source_error(overture):
    with pytest.raises(SourceError, match="couldn't find"):
        overture.search("dentist", "Atlantis, ZZ", 10)


def test_missing_data_files(tmp_path):
    with pytest.raises(FileNotFoundError):
        Overture(tmp_path)


# --- through the API ---------------------------------------------------------


def test_open_source_is_cheaper_and_hides_contacts_in_places(engine, overture):
    client, headers = make_client(engine, FakeSource(), open_source=overture)
    response = client.get("/v1/places", params={"q": "dentist", "near": "Phoenix, AZ", "source": "open"}, headers=headers)
    body = response.json()
    assert body["source"] == "open"
    assert body["count"] == 2
    assert body["cost_micro"] == 1_000  # 2 x $0.0005
    assert "emails" not in body["places"][0]


def test_open_leads_merge_source_emails_and_socials(engine, overture):
    def no_crawl_results(urls):
        return {}

    client, headers = make_client(engine, FakeSource(), enricher=no_crawl_results, open_source=overture)
    body = client.get("/v1/leads", params={"q": "dentist", "near": "Phoenix, AZ", "source": "open"}, headers=headers).json()
    sunrise = body["places"][0]
    assert sunrise["emails"] == ["hello@sunrisedental.example"]
    assert sunrise["socials"] == {"facebook": "https://www.facebook.com/sunrisedental"}
    assert body["with_email"] == 1
    assert body["cost_micro"] == 2 * 500 + 3_000


def test_open_source_not_installed_is_503(engine):
    client, headers = make_client(engine, FakeSource(), open_source=None)
    response = client.get("/v1/places", params={"q": "dentist", "near": "Phoenix", "source": "open"}, headers=headers)
    assert response.status_code == 503


def test_unknown_source_is_422(engine):
    client, headers = make_client(engine, FakeSource())
    response = client.get("/v1/places", params={"q": "dentist", "near": "Phoenix", "source": "bing"}, headers=headers)
    assert response.status_code == 422

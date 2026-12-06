import httpx

from conftest import load_fixture
from plek.sources.npi import NPI, specialties_for


def registry(requests: list | None = None, fail: bool = False) -> NPI:
    """An NPI client that answers dental searches in 85020 from a recorded response."""

    def handler(request: httpx.Request) -> httpx.Response:
        if requests is not None:
            requests.append(dict(request.url.params))
        if fail:
            return httpx.Response(500)
        params = request.url.params
        if params.get("postal_code") == "85020" and params.get("taxonomy_description") == "dent*":
            return httpx.Response(200, json=load_fixture("npi_dent_85020.json"))
        return httpx.Response(200, json={"result_count": 0, "results": []})

    return NPI(httpx.Client(transport=httpx.MockTransport(handler)))


def test_knows_which_queries_are_healthcare():
    assert specialties_for("dentist") == ["dent*", "Dental", "clinic/center*"]
    assert specialties_for("med spa") == []
    assert specialties_for("roofer") is None


def test_matches_by_phone_and_adds_the_owner():
    rows = [{"name": "Dreamy Draw Dental", "phone": "(602) 944-4577", "postal_code": "85020-1234", "address": "7227 N Dreamy Draw Dr"}]
    registry().add_to(rows, "dentist")

    npi = rows[0]["npi"]
    assert npi["legal_name"] == "ROBERT H. FOSTER,D.D.S.,P.C."
    assert npi["number"].isdigit() and len(npi["number"]) == 10
    assert npi["official"]["name"]
    assert not any(key.startswith("_") for key in npi)


def test_matches_by_street_number_and_name_when_the_phone_differs():
    rows = [{"name": "Sonrisa Dental", "phone": "(602) 555-0000", "postal_code": "85020", "address": "1701 W Glendale Ave"}]
    registry().add_to(rows, "dentist")

    assert rows[0]["npi"]["legal_name"] == "SONRISA DENTAL, LLC"


def test_same_address_without_a_shared_name_is_not_a_match():
    rows = [{"name": "Glendale Smiles", "phone": None, "postal_code": "85020", "address": "1701 W Glendale Ave"}]
    registry().add_to(rows, "dentist")

    assert rows[0]["npi"] is None


def test_other_queries_are_left_alone():
    requests: list = []
    rows = [{"name": "Trinity Roofing", "phone": "(214) 555-0142", "postal_code": "75201"}]
    registry(requests).add_to(rows, "roofer")

    assert requests == [] and "npi" not in rows[0]


def test_each_zip_and_specialty_is_fetched_once():
    requests: list = []
    rows = [
        {"name": "Sonrisa Dental", "postal_code": "85020", "address": "1701 W Glendale Ave"},
        {"name": "Pearson Dental", "postal_code": "85020", "address": "4244 N 19th Ave"},
    ]
    registry(requests).add_to(rows, "dentist")

    assert len(requests) == 3  # dent*, Dental, clinic/center*: once each for the shared ZIP
    assert rows[1]["npi"]["legal_name"] == "PEARSON DENTAL SERVICES, PLC"


def test_registry_failure_leaves_leads_without_npi():
    rows = [{"name": "Sonrisa Dental", "postal_code": "85020", "address": "1701 W Glendale Ave"}]
    registry(fail=True).add_to(rows, "dentist")

    assert rows[0]["npi"] is None

import httpx

from plek.rdap import DomainAges, registrable_domain
from plek.service import add_domain_ages

BOOTSTRAP = {"services": [[["com", "net"], ["https://rdap.verisign.test/com/v1/"]]]}
DOMAIN = {"events": [{"eventAction": "registration", "eventDate": "2020-02-05T21:22:28Z"}, {"eventAction": "expiration", "eventDate": "2033-02-05T21:22:28Z"}]}


def registry(requests=None):
    def handler(request):
        if requests is not None:
            requests.append(str(request.url))
        if request.url.host == "data.iana.org":
            return httpx.Response(200, json=BOOTSTRAP)
        if request.url.path == "/com/v1/domain/smiledental.com":
            return httpx.Response(200, json=DOMAIN)
        return httpx.Response(404)
    return DomainAges(httpx.Client(transport=httpx.MockTransport(handler)))


def test_registrable_domain():
    assert registrable_domain("https://www.smiledental.com/about") == "smiledental.com"
    assert registrable_domain("smiledental.com") == "smiledental.com"
    assert registrable_domain("localhost") == ""


def test_reads_the_registration_date_from_the_domains_registry_once():
    requests = []
    ages = registry(requests)
    assert ages.registered("https://www.smiledental.com/") == "2020-02-05"
    assert ages.registered("smiledental.com") == "2020-02-05"  # cached
    assert requests == ["https://data.iana.org/rdap/dns.json", "https://rdap.verisign.test/com/v1/domain/smiledental.com"]


def test_unknown_domains_and_tlds_give_none():
    ages = registry()
    assert ages.registered("nobody.com") is None
    assert ages.registered("smile.dental") is None  # no RDAP server listed for .dental here


def test_leads_with_a_website_get_the_date():
    rows = [{"website": "https://smiledental.com", "site": {"https": True}}, {"website": None}]
    add_domain_ages(registry(), rows)
    assert rows[0]["site"] == {"https": True, "domain_registered": "2020-02-05"}
    assert "site" not in rows[1]

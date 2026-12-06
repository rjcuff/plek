"""When was a business's website domain registered? From RDAP, the public registration-data protocol
that replaced WHOIS. Free, no key. A domain registered this year usually means a new business.

IANA publishes which server answers for each top-level domain (.com goes to Verisign); we read that
list once, then ask the registry directly.
"""

import threading
from urllib.parse import urlparse

import httpx

BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json"
TIMEOUT = 6


def registrable_domain(host_or_url: str) -> str:
    """"https://www.smile-dental.com/about" -> "smile-dental.com". US sites, so the last two labels."""
    host = urlparse(host_or_url if "//" in host_or_url else f"//{host_or_url}").hostname or ""
    labels = [label for label in host.lower().split(".") if label]
    return ".".join(labels[-2:]) if len(labels) >= 2 else ""


class DomainAges:
    def __init__(self, client: httpx.Client | None = None):
        self.client = client or httpx.Client(timeout=TIMEOUT, follow_redirects=True)
        self.servers: dict[str, str] | None = None  # top-level domain -> RDAP base URL
        self.cache: dict[str, str | None] = {}
        self.lock = threading.Lock()

    def _load_servers(self) -> dict[str, str]:
        with self.lock:
            if self.servers is None:
                try:
                    response = self.client.get(BOOTSTRAP_URL)
                    response.raise_for_status()
                    self.servers = {
                        tld: urls[0].rstrip("/") + "/"
                        for tlds, urls in response.json().get("services", [])
                        for tld in tlds
                        if urls
                    }
                except (httpx.HTTPError, ValueError):
                    return {}  # try again on the next call
            return self.servers

    def registered(self, host_or_url: str) -> str | None:
        """The registration date ("2020-02-05"), or None if unknown. Never raises."""
        domain = registrable_domain(host_or_url)
        if not domain:
            return None
        if domain in self.cache:
            return self.cache[domain]
        base = self._load_servers().get(domain.rsplit(".", 1)[-1])
        date = None
        if base:
            try:
                response = self.client.get(f"{base}domain/{domain}", headers={"Accept": "application/rdap+json"})
                if response.status_code == 200:
                    events = response.json().get("events", [])
                    date = next((e.get("eventDate", "")[:10] for e in events if e.get("eventAction") == "registration"), None) or None
            except (httpx.HTTPError, ValueError):
                date = None
        self.cache[domain] = date
        return date

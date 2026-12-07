"""Who runs a business's email, from the MX records of its website's domain. Free DNS, no key.

For IT and email companies it's the pitch itself: a business on GoDaddy email, or with no email
on its own domain (so a Gmail address on the sign), needs help. "none" means the domain takes no
mail; None means we couldn't tell.
"""

from concurrent.futures import ThreadPoolExecutor

import dns.exception
import dns.resolver

from plek.rdap import registrable_domain

TIMEOUT = 4

# The end of an MX host name, and who runs it. First match wins.
HOSTS = [
    ("google.com", "google_workspace"), ("googlemail.com", "google_workspace"),
    ("outlook.com", "microsoft_365"),
    ("secureserver.net", "godaddy"),
    ("zoho.com", "zoho"), ("zoho.eu", "zoho"),
    ("protonmail.ch", "proton"),
    ("emailsrvr.com", "rackspace"),
    ("yahoodns.net", "yahoo"),
    ("icloud.com", "icloud"),
    ("registrar-servers.com", "namecheap"), ("privateemail.com", "namecheap"),
    ("titan.email", "titan"),
    ("hostinger.com", "hostinger"),
    ("ionos.com", "ionos"), ("perfora.net", "ionos"), ("kundenserver.de", "ionos"),
    ("mimecast.com", "mimecast"), ("pphosted.com", "proofpoint"), ("ppe-hosted.com", "proofpoint"),
    ("barracudanetworks.com", "barracuda"),
]


def provider(mx_hosts: list[str]) -> str:
    """["aspmx.l.google.com."] -> "google_workspace". Unknown hosts give "other"."""
    for host in mx_hosts:
        host = host.lower().rstrip(".")
        for ending, name in HOSTS:
            if host == ending or host.endswith("." + ending):
                return name
    return "other"


class MailHosts:
    def __init__(self, resolver: dns.resolver.Resolver | None = None):
        self.resolver = resolver or dns.resolver.Resolver()
        self.resolver.lifetime = TIMEOUT
        self.cache: dict[str, str | None] = {}

    def lookup(self, website: str) -> str | None:
        domain = registrable_domain(website)
        if not domain:
            return None
        if domain not in self.cache:
            try:
                hosts = [str(r.exchange) for r in self.resolver.resolve(domain, "MX")]
                self.cache[domain] = "none" if all(h == "." for h in hosts) else provider(hosts)
            except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
                self.cache[domain] = "none"
            except dns.exception.DNSException:
                self.cache[domain] = None
        return self.cache[domain]

    def add_to(self, rows: list[dict]) -> None:
        """site["email_host"] on each lead with a website."""
        with_site = [row for row in rows if row.get("website")]
        with ThreadPoolExecutor(max_workers=16) as pool:
            hosts = list(pool.map(lambda row: self.lookup(row["website"]), with_site))
        for row, host in zip(with_site, hosts):
            row.setdefault("site", {})["email_host"] = host

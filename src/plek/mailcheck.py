"""Can an email's domain receive mail at all? A free DNS check that runs before we charge for an email.

A domain receives mail if it has MX records, or (per RFC 5321) an A or AAAA record when it has
none. A "null MX" (a single MX of ".") means the domain says it takes no mail. When DNS
itself fails or times out we say yes: we only drop emails we're sure are dead.
"""

from concurrent.futures import ThreadPoolExecutor

import dns.exception
import dns.resolver

TIMEOUT = 4  # seconds for all tries of one lookup


class MailCheck:
    def __init__(self, resolver: dns.resolver.Resolver | None = None):
        self.resolver = resolver or dns.resolver.Resolver()
        self.resolver.lifetime = TIMEOUT
        self.cache: dict[str, bool] = {}

    def accepts_mail(self, domain: str) -> bool:
        domain = domain.lower().strip(".")
        if domain not in self.cache:
            self.cache[domain] = self._lookup(domain)
        return self.cache[domain]

    def _lookup(self, domain: str) -> bool:
        try:
            answer = self.resolver.resolve(domain, "MX")
            return not all(str(record.exchange) == "." for record in answer)
        except dns.resolver.NXDOMAIN:
            return False  # the domain doesn't exist
        except dns.resolver.NoAnswer:
            pass  # no MX: mail goes to the domain's own address, if it has one
        except dns.exception.DNSException:
            return True  # DNS trouble on our side or theirs: don't throw the email away
        for record_type in ("A", "AAAA"):
            try:
                self.resolver.resolve(domain, record_type)
                return True
            except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
                continue
            except dns.exception.DNSException:
                return True
        return False

    def dead_domains(self, domains: set[str]) -> set[str]:
        """The domains that can't receive mail, checked in parallel."""
        domains = {d.lower() for d in domains}
        with ThreadPoolExecutor(max_workers=16) as pool:
            results = dict(zip(domains, pool.map(self.accepts_mail, domains)))
        return {domain for domain, ok in results.items() if not ok}

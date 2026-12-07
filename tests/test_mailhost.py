"""Who runs a business's email, from MX records."""

import dns.resolver

from plek.mailhost import MailHosts, provider


class FakeResolver:
    lifetime = 0

    def __init__(self, answers):
        self.answers = answers  # domain -> list of MX hosts, or an exception class

    def resolve(self, domain, record_type):
        answer = self.answers[domain]
        if isinstance(answer, type):
            raise answer()
        return [type("MX", (), {"exchange": host}) for host in answer]


def test_provider_names_the_common_hosts():
    assert provider(["aspmx.l.google.com."]) == "google_workspace"
    assert provider(["acme-com.mail.protection.outlook.com."]) == "microsoft_365"
    assert provider(["mx1.secureserver.net."]) == "godaddy"
    assert provider(["mail.acme.com."]) == "other"
    assert provider(["notgoogle.com."]) == "other"  # whole labels only


def test_rows_get_the_email_host_and_no_mail_is_none():
    hosts = MailHosts(FakeResolver({
        "acme.com": ["aspmx.l.google.com."],
        "nomail.com": dns.resolver.NoAnswer,
        "nullmx.com": ["."],
        "slow.com": dns.resolver.LifetimeTimeout,
    }))
    rows = [{"website": "https://www.acme.com/about"}, {"website": "http://nomail.com"},
            {"website": "nullmx.com"}, {"website": "https://slow.com"}, {"name": "No site"}]
    hosts.add_to(rows)
    assert [r.get("site", {}).get("email_host") for r in rows] == ["google_workspace", "none", "none", None, None]
    assert "site" not in rows[4]

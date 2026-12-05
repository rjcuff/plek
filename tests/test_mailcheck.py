import dns.exception
import dns.resolver

from plek.mailcheck import MailCheck


class FakeResolver:
    """Answers from a table: {(domain, type): records}, or an exception to raise."""

    def __init__(self, table):
        self.table = table
        self.lifetime = None
        self.calls = []

    def resolve(self, domain, record_type):
        self.calls.append((domain, record_type))
        answer = self.table.get((domain, record_type), dns.resolver.NoAnswer())
        if isinstance(answer, Exception):
            raise answer
        return answer


def mx(*hosts):
    return [type("MX", (), {"exchange": host})() for host in hosts]


def check(table):
    return MailCheck(resolver=FakeResolver(table))


def test_mx_records_mean_mail_works():
    assert check({("smile.com", "MX"): mx("mx1.smile.com.")}).accepts_mail("smile.com")


def test_missing_domain_takes_no_mail():
    assert not check({("gone.com", "MX"): dns.resolver.NXDOMAIN()}).accepts_mail("gone.com")


def test_null_mx_takes_no_mail():
    assert not check({("nomail.com", "MX"): mx(".")}).accepts_mail("nomail.com")


def test_no_mx_falls_back_to_an_address_record():
    assert check({("small.com", "A"): ["1.2.3.4"]}).accepts_mail("small.com")
    assert not check({}).accepts_mail("parked.com")


def test_dns_trouble_keeps_the_email():
    assert check({("slow.com", "MX"): dns.exception.Timeout()}).accepts_mail("slow.com")


def test_each_domain_is_looked_up_once():
    resolver = FakeResolver({("smile.com", "MX"): mx("mx.smile.com.")})
    mail_check = MailCheck(resolver=resolver)
    mail_check.accepts_mail("smile.com")
    mail_check.accepts_mail("SMILE.com")
    assert resolver.calls == [("smile.com", "MX")]


def test_dead_domains():
    mail_check = check({("ok.com", "MX"): mx("mx.ok.com."), ("gone.com", "MX"): dns.resolver.NXDOMAIN()})
    assert mail_check.dead_domains({"ok.com", "gone.com"}) == {"gone.com"}

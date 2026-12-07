"""Who gets the free sign-up credit.

One free credit per real inbox, and one per network every 30 days. Throwaway inboxes get none,
and there's a cap per day overall, so the most a wave of fake sign-ups can cost is bounded.
People who don't qualify still get an account and a key; it just starts at $0.
"""

from datetime import timedelta

from sqlmodel import Session, func, select

from plek.models import Account, FreeCredit, utcnow

IP_WINDOW = timedelta(days=30)
FREE_CREDITS_PER_DAY = 50

GMAIL = {"gmail.com", "googlemail.com"}
# The common throwaway inbox services. Not complete, but it stops the lazy cases.
DISPOSABLE = {
    "mailinator.com", "guerrillamail.com", "guerrillamail.net", "guerrillamail.org", "sharklasers.com", "grr.la",
    "10minutemail.com", "10minutemail.net", "temp-mail.org", "tempmail.com", "tempmail.net", "temp-mail.io",
    "tempmailo.com", "tempr.email", "yopmail.com", "yopmail.net", "getnada.com", "nada.email", "dispostable.com",
    "maildrop.cc", "trashmail.com", "trashmail.de", "mailnesia.com", "mintemail.com", "throwawaymail.com",
    "emailondeck.com", "fakeinbox.com", "mohmal.com", "moakt.com", "mailpoof.com", "spamgourmet.com",
    "tmail.ws", "tmpmail.org", "tmpmail.net", "burnermail.io", "inboxkitten.com", "mail.tm", "mail.gw",
    "1secmail.com", "1secmail.net", "1secmail.org", "dropmail.me", "emailfake.com", "fakemail.net",
    "byom.de", "33mail.com", "spambox.us", "mytemp.email", "tempinbox.com", "mailcatch.com",
}


def inbox_key(email: str) -> str:
    """The real inbox behind an address: "A.n.n+test@Gmail.com" -> "ann@gmail.com"."""
    local, _, domain = email.strip().lower().rpartition("@")
    local = local.split("+", 1)[0]
    if domain in GMAIL:
        local, domain = local.replace(".", ""), "gmail.com"
    return f"{local}@{domain}"


def is_disposable(email: str) -> bool:
    domain = email.strip().lower().rpartition("@")[2]
    return domain in DISPOSABLE or any(domain.endswith("." + d) for d in DISPOSABLE)


def claim(db: Session, email: str, ip: str) -> bool:
    """True, and recorded, if this sign-up gets the free credit."""
    if is_disposable(email):
        return False
    inbox, now = inbox_key(email), utcnow()
    if db.exec(select(FreeCredit).where(FreeCredit.inbox == inbox)).first():
        return False
    if ip and db.exec(select(FreeCredit).where(FreeCredit.ip == ip, FreeCredit.created_at > now - IP_WINDOW)).first():
        return False
    today = db.exec(select(func.count()).select_from(FreeCredit).where(FreeCredit.created_at > now - timedelta(days=1))).one()
    if today >= FREE_CREDITS_PER_DAY:
        return False
    db.add(FreeCredit(inbox=inbox, ip=ip))
    db.commit()
    return True


def backfill(engine) -> None:
    """Accounts made before this existed already had their free credit: record their inboxes."""
    with Session(engine) as db:
        known = set(db.exec(select(FreeCredit.inbox)).all())
        for email in db.exec(select(Account.email)).all():
            inbox = inbox_key(email)
            if inbox not in known:
                db.add(FreeCredit(inbox=inbox, ip=""))
                known.add(inbox)
        db.commit()

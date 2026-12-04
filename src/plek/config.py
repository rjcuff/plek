"""Settings, read once from environment variables.

Everything has a safe local default, so `pytest` and a local server run
without any setup. Production sets these in the host's environment.

Prices are in micro-dollars (1 USD = 1,000,000 micro):
- every place returned:            2,000 micro = $2 per 1,000 (Google Maps source)
                                   500 micro = $0.50 per 1,000 (open data source)
- extra when we found an email:    3,000 micro, so a lead with email = $5 per 1,000
- extra per email verified:        1,000 micro = $1 per 1,000
"""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str = "sqlite:///plek.db"
    public_url: str = "http://localhost:8000"
    dataforseo_login: str = ""
    dataforseo_password: str = ""
    millionverifier_key: str = ""
    overture_dir: str = "data"  # where scripts/download_overture.py wrote its files
    web_dir: str = "web/out"  # the Next.js static export (pnpm build in web/)
    resend_api_key: str = ""  # sends new API keys by email (resend.com)
    email_from: str = "plek <keys@plek.to>"
    stripe_secret_key: str = ""  # Stripe Checkout for top-ups
    stripe_webhook_secret: str = ""  # whsec_..., to check webhook signatures
    free_credit_micro: int = 1_000_000  # $1 for every new account
    price_per_place_micro: int = 2000
    price_per_open_place_micro: int = 500
    price_per_email_lead_micro: int = 3000
    price_per_verify_micro: int = 1000


def load_settings() -> Settings:
    env = os.environ.get
    return Settings(
        database_url=env("PLEK_DATABASE_URL", "sqlite:///plek.db"),
        public_url=env("PLEK_PUBLIC_URL", "http://localhost:8000"),
        dataforseo_login=env("DATAFORSEO_LOGIN", ""),
        dataforseo_password=env("DATAFORSEO_PASSWORD", ""),
        millionverifier_key=env("MILLIONVERIFIER_API_KEY", ""),
        overture_dir=env("PLEK_OVERTURE_DIR", "data"),
        web_dir=env("PLEK_WEB_DIR", "web/out"),
        resend_api_key=env("RESEND_API_KEY", ""),
        email_from=env("PLEK_EMAIL_FROM", "plek <keys@plek.to>"),
        stripe_secret_key=env("STRIPE_SECRET_KEY", ""),
        stripe_webhook_secret=env("STRIPE_WEBHOOK_SECRET", ""),
        free_credit_micro=int(env("PLEK_FREE_CREDIT_MICRO", "1000000")),
        price_per_place_micro=int(env("PLEK_PRICE_PER_PLACE_MICRO", "2000")),
        price_per_open_place_micro=int(env("PLEK_PRICE_PER_OPEN_PLACE_MICRO", "500")),
        price_per_email_lead_micro=int(env("PLEK_PRICE_PER_EMAIL_LEAD_MICRO", "3000")),
        price_per_verify_micro=int(env("PLEK_PRICE_PER_VERIFY_MICRO", "1000")),
    )

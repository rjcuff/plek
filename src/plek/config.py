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
        price_per_place_micro=int(env("PLEK_PRICE_PER_PLACE_MICRO", "2000")),
        price_per_open_place_micro=int(env("PLEK_PRICE_PER_OPEN_PLACE_MICRO", "500")),
        price_per_email_lead_micro=int(env("PLEK_PRICE_PER_EMAIL_LEAD_MICRO", "3000")),
        price_per_verify_micro=int(env("PLEK_PRICE_PER_VERIFY_MICRO", "1000")),
    )

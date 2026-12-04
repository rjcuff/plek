"""Email verification through MillionVerifier's single-email API.

Docs: https://developer.millionverifier.com/
One GET per email. We turn their result into four plain statuses agents can
act on: valid, catch_all (the server accepts everything, so we can't tell),
invalid, unknown.
"""

import httpx

API_URL = "https://api.millionverifier.com/api/v3/"

# MillionVerifier "result" -> our status
STATUS = {
    "ok": "valid",
    "catch_all": "catch_all",
    "invalid": "invalid",
    "disposable": "invalid",
    "unknown": "unknown",
    "error": "unknown",
}

# Rough cost of one real-time check, used only for our margin log.
# Their real-time API is priced above bulk; adjust once we see our invoice.
UPSTREAM_MICRO_PER_CHECK = 500


class MillionVerifier:
    def __init__(self, api_key: str, client: httpx.Client | None = None):
        self.api_key = api_key
        self.client = client or httpx.Client(timeout=30)

    def verify(self, email: str) -> tuple[str, int]:
        """Return (status, upstream_micro). Never raises: failures are 'unknown'."""
        try:
            response = self.client.get(API_URL, params={"api": self.api_key, "email": email, "timeout": 10})
            response.raise_for_status()
            body = response.json()
        except (httpx.HTTPError, ValueError):
            return "unknown", 0
        if body.get("error"):
            # Bad key or no credits: nothing was checked, so nothing was spent.
            return "unknown", 0
        return STATUS.get(body.get("result"), "unknown"), UPSTREAM_MICRO_PER_CHECK

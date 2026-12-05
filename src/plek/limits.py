"""Simple in-memory rate limits. Enough for one server; swap for Redis if plek ever runs on several."""

import time
from collections import defaultdict, deque
from threading import Lock

REQUESTS_PER_MINUTE = 60  # per account, across REST and MCP
SIGNUPS_PER_IP_PER_DAY = 5  # new accounts, each with free credit
FREE_MAX_LIMIT = 100  # results per call until the account has paid once


class RateLimiter:
    """Allows `max_hits` per `seconds` for each key."""

    def __init__(self, max_hits: int, seconds: float, clock=time.monotonic):
        self.max_hits = max_hits
        self.seconds = seconds
        self.clock = clock
        self.hits: dict[object, deque] = defaultdict(deque)
        self.lock = Lock()

    def hit(self, key) -> bool:
        """Records a hit and returns True, or returns False if the key is over its limit."""
        now = self.clock()
        with self.lock:
            hits = self.hits[key]
            while hits and hits[0] <= now - self.seconds:
                hits.popleft()
            if len(hits) >= self.max_hits:
                return False
            hits.append(now)
            return True


def client_ip(request) -> str:
    """The caller's IP. Fly puts it in Fly-Client-IP; locally it's the socket address."""
    return request.headers.get("fly-client-ip") or (request.client.host if request.client else "unknown")

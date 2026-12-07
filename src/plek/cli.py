"""The `plek` command. Data goes to stdout, the cost line to stderr."""

import argparse
import csv
import getpass
import json
import os
import sys
import time
import webbrowser
from importlib.metadata import version
from pathlib import Path

import httpx

DEFAULT_API_URL = "https://useplek.com"
TOKEN_HEADER = "X-Plek-Token"
MICRO = 1_000_000
# Lead pulls bigger than this run as a background job on the server
# (crawling hundreds of websites takes minutes). The CLI waits for it.
JOB_THRESHOLD = 50
POLL_SECONDS = 5

SEARCH_CSV_COLUMNS = [
    "name", "phone", "website", "address", "city", "region", "postal_code",
    "category", "rating", "review_count", "latitude", "longitude", "google_place_id",
]
NEW_CSV_COLUMNS = ["started", "opens", "name", "owner", "legal_name", "phone", "category", "naics", "address", "city", "region", "postal_code", "source"]
CONTRACT_CSV_COLUMNS = ["latest_award", "name", "total_usd", "awards", "agencies", "latest_description", "category", "naics",
                        "address", "city", "region", "postal_code", "uei", "award_url"]
LEADS_CSV_COLUMNS = [
    "name", "phone", "website", "email", "all_emails", "address", "city", "region",
    "postal_code", "rating", "review_count", "facebook", "instagram", "linkedin",
    "tech", "https", "mobile_ready", "copyright_year", "contact_form", "click_to_call", "domain_registered",
    "owner_name", "owner_title", "npi", "license", "license_holder", "license_expires", "google_place_id",
]


class CliError(Exception):
    """A message for the user and the exit code to leave with."""

    def __init__(self, message: str, code: int = 1):
        super().__init__(message)
        self.code = code


# --- settings -------------------------------------------------------------


def config_path() -> Path:
    config_dir = os.environ.get("PLEK_CONFIG_DIR") or Path.home() / ".config" / "plek"
    return Path(config_dir) / "config.json"


def read_config() -> dict:
    try:
        return json.loads(config_path().read_text())
    except FileNotFoundError:
        return {}


def save_config(api_url: str, token: str) -> None:
    path = config_path()
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    # Create the file as 0600 from the start so the token is never readable by
    # others, even for a moment. chmod as well in case the file already existed.
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump({"api_url": api_url, "token": token}, f, indent=2)
    os.chmod(path, 0o600)


def resolve_settings() -> tuple[str, str | None]:
    """(api_url, token): environment first, then the config file, then defaults."""
    config = read_config()
    api_url = os.environ.get("PLEK_API_URL") or config.get("api_url") or DEFAULT_API_URL
    token = os.environ.get("PLEK_TOKEN") or config.get("token")
    return api_url, token


def make_client(api_url: str, token: str | None) -> httpx.Client:
    headers = {TOKEN_HEADER: token} if token else {}
    # Lead lookups visit websites and verify emails, so allow slow responses.
    return httpx.Client(base_url=api_url, headers=headers, timeout=120)


# --- talking to the API ---------------------------------------------------


def usd(micro: int, places: int = 2) -> str:
    return f"${micro / MICRO:.{places}f}"


def call(client: httpx.Client, path: str, params: dict | None = None, headers: dict | None = None, method: str = "GET", body: dict | None = None) -> dict:
    """Call an API path and return its JSON, or raise CliError with a plain message."""
    try:
        response = client.request(method, path, params=params, headers=headers, json=body)
    except httpx.TransportError as error:
        raise CliError(f"Could not reach {client.base_url}: {error}", 3)

    if response.is_success:
        return response.json()

    try:
        error = response.json()
    except ValueError:
        error = {}
    if not isinstance(error, dict):
        error = {}

    if response.status_code == 401:
        raise CliError("Your key was rejected. Run: plek login", 1)
    if response.status_code == 402:
        needed = usd(error.get("needed_micro", 0), 4)
        left = usd(error.get("balance_micro", 0), 4)
        raise CliError(f"Balance too low ({needed} needed, {left} left). Add credit: plek topup 20", 2)
    if response.status_code == 502:
        raise CliError("The data provider failed; you were not charged.", 3)
    if response.status_code in (403, 422, 429, 503) and error.get("hint"):
        raise CliError(error["hint"], 1)
    if response.status_code == 422:
        raise CliError(f"The API rejected the request: {error.get('detail', error.get('error', response.text))}", 1)
    raise CliError(f"Unexpected response from the API ({response.status_code}): {response.text[:200]}", 1)


def print_cost(result: dict) -> None:
    # Agents look for this exact line to report spend, so keep its format stable.
    cost = usd(result.get("cost_micro", 0), 4)
    balance = usd(result.get("balance_micro", 0), 4)
    print(f"cost {cost} · balance {balance}", file=sys.stderr)


# --- output ---------------------------------------------------------------


def cell(value, width: int) -> str:
    text = "" if value is None else str(value)
    if len(text) > width:
        text = text[: width - 1] + "…"
    return text.ljust(width)


def print_table(places: list[dict], columns: list | None = None) -> None:
    columns = columns or [("name", "name", 32), ("phone", "phone", 16), ("website", "website", 32),
               ("rating", "rating", 6), ("reviews", "review_count", 7)]
    print("  ".join(cell(title, width) for title, _, width in columns).rstrip())
    for place in places:
        print("  ".join(cell(place.get(key), width) for _, key, width in columns).rstrip())


def write_csv(path: str, columns: list[str], rows: list[dict]) -> None:
    with open(path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    print(f"Saved {len(rows)} rows to {path}")


def all_emails(place: dict) -> list[str]:
    """Every email for a lead, plain and verified, without repeats, in order."""
    found = list(place.get("emails") or [])
    found += [entry.get("email") for entry in place.get("verified_emails") or [] if entry.get("email")]
    return list(dict.fromkeys(found))


def best_email(place: dict) -> str:
    # A verified "valid" address beats an unchecked one; otherwise take the first.
    for entry in place.get("verified_emails") or []:
        if entry.get("status") == "valid" and entry.get("email"):
            return entry["email"]
    emails = all_emails(place)
    return emails[0] if emails else ""


def lead_row(place: dict) -> dict:
    socials = place.get("socials") or {}
    return {
        **place,
        "email": best_email(place),
        "all_emails": "; ".join(all_emails(place)),
        "facebook": socials.get("facebook", ""),
        "instagram": socials.get("instagram", ""),
        "linkedin": socials.get("linkedin", ""),
        "tech": "; ".join(place.get("tech") or []),
        **{key: "" if value is None else value for key, value in (place.get("site") or {}).items()},
        "owner_name": ((place.get("npi") or {}).get("official") or {}).get("name") or "",
        "owner_title": ((place.get("npi") or {}).get("official") or {}).get("title") or "",
        "npi": (place.get("npi") or {}).get("number") or "",
        "license": (place.get("license") or {}).get("number") or "",
        "license_holder": (place.get("license") or {}).get("holder") or "",
        "license_expires": (place.get("license") or {}).get("expires") or "",
    }


def show_results(args, result: dict, csv_columns: list[str], to_row=dict) -> None:
    places = result.get("places") or []
    if args.json:
        print(json.dumps(result, indent=2))
    elif args.csv:
        write_csv(args.csv, csv_columns, [to_row(place) for place in places])
    else:
        print_table(places)
    print_cost(result)


# --- commands -------------------------------------------------------------


def cmd_signup(args, client: httpx.Client | None) -> None:
    api_url = args.api_url or resolve_settings()[0]
    client = client or make_client(api_url, None)
    result = call(client, "/v1/signup", method="POST", body={"email": args.email})
    print(f"Your API key is on its way to {result['sent_to']}. Then run: plek login")


def cmd_topup(args, client: httpx.Client) -> None:
    result = call(client, "/v1/topup", method="POST", body={"amount_usd": args.amount})
    print(f"Pay here to add ${result['amount_usd']}: {result['url']}")
    if sys.stdout.isatty() and not args.no_browser:
        webbrowser.open(result["url"])


def cmd_login(args, client: httpx.Client | None) -> None:
    # The key comes by email after `plek signup` (or the sign-up form on the website).
    api_url = args.api_url or resolve_settings()[0]
    token = args.token or getpass.getpass("plek API key: ").strip()
    if not token:
        raise CliError("No key given.", 1)
    client = client or make_client(api_url, token)
    # Send the new key explicitly: an existing client may carry an old one.
    result = call(client, "/v1/balance", headers={TOKEN_HEADER: token})
    save_config(api_url, token)
    print(f"Logged in. Balance {usd(result['balance_micro'])}")


def cmd_rotate(args, client: httpx.Client) -> None:
    # For a leaked key: every key on the account stops working, and a new one goes to its email.
    result = call(client, "/v1/keys/rotate", method="POST", body={})
    print(f"Revoked {result['revoked']} key(s). A new key is on its way to {result['sent_to']}. Then run: plek login")


def cmd_balance(args, client: httpx.Client) -> None:
    result = call(client, "/v1/balance")
    print(f"Balance {usd(result['balance_micro'])}")


def cmd_search(args, client: httpx.Client) -> None:
    params = {"q": args.query, "near": args.near, "limit": args.limit}
    if args.source:
        params["source"] = args.source
    result = call(client, "/v1/places", params)
    show_results(args, result, SEARCH_CSV_COLUMNS)


def cmd_new(args, client: httpx.Client) -> None:
    params = {"near": args.near, "q": args.query or "", "days": args.days, "limit": args.limit}
    result = call(client, "/v1/new-businesses", params)
    rows = result.get("businesses") or []
    if args.json:
        print(json.dumps(result, indent=2))
    elif args.csv:
        write_csv(args.csv, NEW_CSV_COLUMNS, rows)
    else:
        print_table(rows, [("started", "started", 10), ("name", "name", 30), ("owner", "owner", 24), ("category", "category", 30)])
    print_cost(result)


def cmd_contracts(args, client: httpx.Client) -> None:
    params = {"near": args.near, "q": args.query or "", "days": args.days, "limit": args.limit}
    result = call(client, "/v1/contracts", params)
    rows = result.get("businesses") or []
    if args.json:
        print(json.dumps(result, indent=2))
    elif args.csv:
        write_csv(args.csv, CONTRACT_CSV_COLUMNS, [{**row, "agencies": "; ".join(row.get("agencies") or [])} for row in rows])
    else:
        print_table(rows, [("latest_award", "latest", 10), ("name", "name", 32), ("total_usd", "total $", 12), ("awards", "awards", 6)])
    print_cost(result)


def cmd_leads(args, client: httpx.Client) -> None:
    params = {"q": args.query, "near": args.near, "limit": args.limit,
              "verify": "true" if args.verify else "false"}
    if args.source:
        params["source"] = args.source
    if args.limit > JOB_THRESHOLD:
        result = run_leads_job(client, params)
    else:
        result = call(client, "/v1/leads", params)
    show_results(args, result, LEADS_CSV_COLUMNS, lead_row)


def run_leads_job(client: httpx.Client, params: dict, sleep=time.sleep) -> dict:
    """Start a background job for a big pull and wait for it, showing progress on stderr."""
    job = call(client, "/v1/jobs/leads", params, method="POST")
    print(f"Started job {job['job_id']} (up to {usd(job['reserved_micro'], 4)} reserved; unused money is refunded).",
          file=sys.stderr)
    while job["status"] in ("queued", "running"):
        sleep(POLL_SECONDS)
        print(".", end="", file=sys.stderr, flush=True)
        job = call(client, f"/v1/jobs/{job['job_id']}")
    print(file=sys.stderr)
    if job["status"] != "done":
        raise CliError(f"The job failed ({job.get('error')}); your money was refunded.", 3)
    return job["result"]


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="plek", description="Local business data for AI agents.")
    parser.add_argument("--version", action="version", version=f"plek {version('plek')}")
    commands = parser.add_subparsers(dest="command", required=True)

    signup = commands.add_parser("signup", help="get an API key by email ($1 free credit)")
    signup.add_argument("email")
    signup.add_argument("--api-url", help=f"API address (default {DEFAULT_API_URL})")
    signup.set_defaults(run=cmd_signup)

    topup = commands.add_parser("topup", help="add credit with a card (opens a Stripe page)")
    topup.add_argument("amount", type=int, help="US dollars, 5 to 1000")
    topup.add_argument("--no-browser", action="store_true", help="only print the payment link")
    topup.set_defaults(run=cmd_topup)

    login = commands.add_parser("login", help="save your API key")
    login.add_argument("--token", help="API key (plek_...); asked for if left out")
    login.add_argument("--api-url", help=f"API address (default {DEFAULT_API_URL})")
    login.set_defaults(run=cmd_login)

    rotate = commands.add_parser("rotate", help="key leaked? revoke all your keys and email a new one")
    rotate.set_defaults(run=cmd_rotate)

    new = commands.add_parser("new", help="businesses that just opened (any Texas city, LA, SF, Chicago, Seattle)")
    new.add_argument("query", nargs="?", default="", help="optional kind of business, e.g. 'restaurant'")
    new.add_argument("--in", dest="near", required=True, help="city: 'Plano, TX' (any Texas city), 'Los Angeles', 'San Francisco', 'Chicago' or 'Seattle'")
    new.add_argument("--days", type=int, default=30, help="how far back to look (default 30)")
    new.add_argument("--limit", type=int, default=50, help="most results (default 50)")
    new_output = new.add_mutually_exclusive_group()
    new_output.add_argument("--json", action="store_true", help="print the full JSON response")
    new_output.add_argument("--csv", metavar="FILE", help="write results to a CSV file")
    new.set_defaults(run=cmd_new)

    contracts = commands.add_parser("contracts", help="local businesses that won federal contracts")
    contracts.add_argument("query", nargs="?", default="", help="optional kind of business, e.g. 'roofing'")
    contracts.add_argument("--in", dest="near", required=True, help="US city and state, like 'Dallas, TX', or a state")
    contracts.add_argument("--days", type=int, default=180, help="how far back to look (default 180)")
    contracts.add_argument("--limit", type=int, default=50, help="most results (default 50)")
    contracts_output = contracts.add_mutually_exclusive_group()
    contracts_output.add_argument("--json", action="store_true", help="print the full JSON response")
    contracts_output.add_argument("--csv", metavar="FILE", help="write results to a CSV file")
    contracts.set_defaults(run=cmd_contracts)

    balance = commands.add_parser("balance", help="show your balance")
    balance.set_defaults(run=cmd_balance)

    for name, run, limit, help_text in [
        ("search", cmd_search, 20, "find businesses"),
        ("leads", cmd_leads, 50, "find businesses with emails and social links"),
    ]:
        sub = commands.add_parser(name, help=help_text)
        sub.add_argument("query", help="what to look for, e.g. 'dentist'")
        sub.add_argument("--near", required=True, help="where, e.g. 'Phoenix, AZ'")
        sub.add_argument("--limit", type=int, default=limit, help=f"most results (default {limit})")
        sub.add_argument("--source", choices=["google", "open"], default=None,
                         help="google: live Google Maps ($0.002/place); open: open data ($0.0005/place)")
        if name == "leads":
            sub.add_argument("--verify", action="store_true", help="verify the best email (coming soon: returns unknown, free for now)")
        output = sub.add_mutually_exclusive_group()
        output.add_argument("--json", action="store_true", help="print the full JSON response")
        output.add_argument("--csv", metavar="FILE", help="write results to a CSV file")
        sub.set_defaults(run=run)

    return parser


def main(argv: list[str] | None = None, client: httpx.Client | None = None) -> int:
    """Run the CLI. Tests pass `client` (an httpx.Client on a MockTransport)."""
    args = build_parser().parse_args(argv)
    try:
        if args.command in ("login", "signup"):
            args.run(args, client)
        else:
            api_url, token = resolve_settings()
            if not token:
                raise CliError("Not logged in. Run: plek login", 1)
            args.run(args, client or make_client(api_url, token))
    except CliError as error:
        print(error, file=sys.stderr)
        return error.code
    return 0


if __name__ == "__main__":
    sys.exit(main())

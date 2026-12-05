"""Add the sending domain to Resend and print the DNS records it needs. Reads RESEND_API_KEY from the environment.

Run on the server, so the key never leaves it: fly ssh console -C "python scripts/resend_domain.py useplek.com"
"""

import os
import sys

import httpx

API = "https://api.resend.com/domains"


def main(domain: str) -> None:
    key = os.environ.get("RESEND_API_KEY", "")
    if not key:
        sys.exit("RESEND_API_KEY is not set")
    headers = {"Authorization": f"Bearer {key}"}
    with httpx.Client(timeout=20, headers=headers) as client:
        existing = [d for d in client.get(API).raise_for_status().json()["data"] if d["name"] == domain]
        if existing:
            found = client.get(f"{API}/{existing[0]['id']}").raise_for_status().json()
        else:
            found = client.post(API, json={"name": domain}).raise_for_status().json()
        if len(sys.argv) > 2 and sys.argv[2] == "verify":
            client.post(f"{API}/{found['id']}/verify").raise_for_status()
            found = client.get(f"{API}/{found['id']}").raise_for_status().json()
    print(f"{domain}: {found.get('status')}")
    for record in found.get("records", []):
        print(f"{record['type']}\t{record['name']}\t{record['value']}\t{record.get('priority', '')}\t{record.get('status', '')}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "useplek.com")

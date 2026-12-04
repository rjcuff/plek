"""Admin commands until there's a sign-up page and Stripe.

    python -m plek.admin create-account you@example.com --credit 5
    python -m plek.admin add-credit you@example.com 10
"""

import argparse

from sqlmodel import Session, select

from plek import billing
from plek.config import load_settings
from plek.db import create_tables, make_engine
from plek.models import Account


def dollars_to_micro(dollars: float) -> int:
    return round(dollars * 1_000_000)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="plek.admin")
    commands = parser.add_subparsers(dest="command", required=True)

    create = commands.add_parser("create-account", help="make an account and print its API key")
    create.add_argument("email")
    create.add_argument("--credit", type=float, default=0, help="starting credit in USD")

    credit = commands.add_parser("add-credit", help="add USD to an account")
    credit.add_argument("email")
    credit.add_argument("dollars", type=float)

    args = parser.parse_args(argv)
    engine = make_engine(load_settings().database_url)
    create_tables(engine)

    with Session(engine) as db:
        if args.command == "create-account":
            account = billing.create_account(db, args.email, dollars_to_micro(args.credit))
            key = billing.create_api_key(db, account)
            print(f"account {account.id} ({account.email}), balance ${account.balance_micro / 1e6:.2f}")
            print(f"API key (shown once): {key}")
        elif args.command == "add-credit":
            account = db.exec(select(Account).where(Account.email == args.email)).first()
            if account is None:
                raise SystemExit(f"no account for {args.email}")
            balance = billing.add_credit(db, account, dollars_to_micro(args.dollars))
            print(f"{account.email} balance ${balance / 1e6:.2f}")


if __name__ == "__main__":
    main()

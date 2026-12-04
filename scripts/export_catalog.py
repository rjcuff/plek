"""Write the catalog (endpoints, prices, sources) to web/lib/catalog.json.

The Next.js website reads that file at build time, so the prices on the site
come from the same Settings the API charges with. tests/test_site.py fails if
the file is stale: re-run this script after changing a price.

    python scripts/export_catalog.py
"""

import json
from pathlib import Path

from plek.catalog import catalog_json
from plek.config import load_settings

OUT = Path(__file__).resolve().parent.parent / "web" / "lib" / "catalog.json"


def main() -> None:
    OUT.write_text(json.dumps(catalog_json(load_settings()), indent=2) + "\n")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()

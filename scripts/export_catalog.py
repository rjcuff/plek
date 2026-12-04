"""Write the catalog (endpoints, prices, sources) to web/lib/catalog.json."""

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

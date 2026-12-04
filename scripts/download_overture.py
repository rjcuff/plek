"""Download the US slice of Overture Maps once, so plek can query it locally.

    .venv/bin/python scripts/download_overture.py [--release 2026-11-18.0] [--out data]

Writes two files:
- places_us.parquet      every US place, only the columns plek uses,
                         sorted by latitude/longitude so area queries are fast
- localities_us.parquet  US cities/towns/counties with their bounding boxes,
                         used to turn "Phoenix, AZ" into a map area

Querying Overture straight from S3 works but takes about a minute per search.
A local copy answers in well under a second. Re-run this when Overture
publishes a new monthly release.

Licenses: Overture places are CDLA Permissive 2.0 (some rows Apache 2.0 or
other permissive licenses, see each row's `license`). We keep the source and
license columns so attribution stays possible.
"""

import argparse
import time
from pathlib import Path

import duckdb

S3 = "s3://overturemaps-us-west-2/release/{release}/theme={theme}/type={type}/*"


def count(con, path: Path) -> int:
    return con.execute(f"SELECT count(*) FROM '{path}'").fetchone()[0]


def download_places(con, release: str, out: Path) -> None:
    started = time.time()
    places = S3.format(release=release, theme="places", type="place")
    con.sql(f"""
        COPY (
            SELECT
                id,
                names.primary              AS name,
                basic_category             AS category,
                taxonomy.primary           AS taxonomy,
                addresses[1].freeform      AS address,
                addresses[1].locality      AS city,
                addresses[1].region        AS region,
                addresses[1].postcode      AS postal_code,
                phones[1]                  AS phone,
                websites[1]                AS website,
                emails,
                socials,
                confidence,
                operating_status,
                (bbox.xmin + bbox.xmax) / 2 AS longitude,
                (bbox.ymin + bbox.ymax) / 2 AS latitude,
                sources[1].dataset         AS dataset,
                sources[1].license         AS license
            FROM read_parquet('{places}', hive_partitioning = 1)
            WHERE addresses[1].country = 'US'
              AND coalesce(operating_status, 'open') = 'open'
            ORDER BY latitude, longitude
        ) TO '{out / "places_us.parquet"}' (FORMAT parquet, COMPRESSION zstd, ROW_GROUP_SIZE 100000)
    """)
    print(f"places_us.parquet: {count(con, out / 'places_us.parquet'):,} places in {time.time() - started:.0f}s")


def download_localities(con, release: str, out: Path) -> None:
    started = time.time()
    areas = S3.format(release=release, theme="divisions", type="division_area")
    con.sql(f"""
        COPY (
            SELECT
                names.primary AS name,
                subtype,
                region,
                bbox.xmin AS xmin, bbox.xmax AS xmax, bbox.ymin AS ymin, bbox.ymax AS ymax
            FROM read_parquet('{areas}', hive_partitioning = 1)
            WHERE country = 'US'
              AND subtype IN ('locality', 'localadmin', 'county', 'neighborhood', 'borough')
              AND is_land
        ) TO '{out / "localities_us.parquet"}' (FORMAT parquet, COMPRESSION zstd)
    """)
    print(f"localities_us.parquet: {count(con, out / 'localities_us.parquet'):,} areas in {time.time() - started:.0f}s")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--release", default="2026-11-18.0")
    parser.add_argument("--out", default="data")
    parser.add_argument("--skip-places", action="store_true", help="keep an existing places_us.parquet (the big one)")
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    con = duckdb.connect()
    con.sql("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
    if not args.skip_places:
        download_places(con, args.release, out)
    download_localities(con, args.release, out)


if __name__ == "__main__":
    main()

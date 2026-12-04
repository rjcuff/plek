"""Free open places data from Overture Maps, queried locally with DuckDB.

The data comes from scripts/download_overture.py (US only). It costs us
nothing per query, so it's plek's cheap "open" option. Coverage is good for
phones and websites, and about half the rows even carry an email.

Two small problems to solve:
1. "Phoenix, AZ" -> a map area. We look the name up in Overture's own list
   of US cities, towns and counties (localities_us.parquet).
2. "dentist" -> Overture categories like dental_clinic and general_dentistry.
   We compare word stems (dentist, dental, dentistry all become "dent"), and
   also match business names, so "med spa" finds "Glow Med Spa".
"""

import re
from pathlib import Path
from urllib.parse import urlsplit

import duckdb

from plek.places import Place
from plek.sources.dataforseo import SearchResult, SourceError

STATES = {
    "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR", "california": "CA",
    "colorado": "CO", "connecticut": "CT", "delaware": "DE", "district of columbia": "DC",
    "florida": "FL", "georgia": "GA", "hawaii": "HI", "idaho": "ID", "illinois": "IL",
    "indiana": "IN", "iowa": "IA", "kansas": "KS", "kentucky": "KY", "louisiana": "LA",
    "maine": "ME", "maryland": "MD", "massachusetts": "MA", "michigan": "MI", "minnesota": "MN",
    "mississippi": "MS", "missouri": "MO", "montana": "MT", "nebraska": "NE", "nevada": "NV",
    "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
    "north carolina": "NC", "north dakota": "ND", "ohio": "OH", "oklahoma": "OK", "oregon": "OR",
    "pennsylvania": "PA", "rhode island": "RI", "south carolina": "SC", "south dakota": "SD",
    "tennessee": "TN", "texas": "TX", "utah": "UT", "vermont": "VT", "virginia": "VA",
    "washington": "WA", "west virginia": "WV", "wisconsin": "WI", "wyoming": "WY",
}

# Prefer a city over a county or neighborhood with the same name.
SUBTYPE_ORDER = ["locality", "localadmin", "borough", "county", "neighborhood"]

# Longest first, so "dentistry" loses "istry" rather than just "ry".
SUFFIXES = ["istry", "ists", "ers", "ing", "ies", "ist", "als", "ery", "ors", "ian", "er", "al", "es", "or", "ry", "s"]


def stem(word: str) -> str:
    """dentist/dental/dentistry -> dent, roofers/roofing -> roof. Crude on purpose."""
    word = word.lower()
    for suffix in SUFFIXES:
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            return word[: -len(suffix)]
    return word


def words(text: str) -> list[str]:
    return [w for w in re.split(r"[^a-z0-9]+", text.lower()) if w]


# Words that turn a category into a different kind of business: someone
# asking for "dentist" doesn't want dental labs, supply stores or schools.
# Categories with these words only match queries that use one of them.
OFF_TOPIC = {"b2b", "lab", "school", "supply", "supplier", "store", "wholesale", "wholesaler", "equipment",
             "manufacturer", "distributor", "training", "association", "college", "university"}

# Overture's name for a business when people usually say something else.
SYNONYMS = {
    "lawyer": "attorney",
    "lawyers": "attorney",
    "realtor": "real estate agent",
    "realtors": "real estate agent",
    "vet": "veterinarian",
    "mechanic": "automotive repair",
    "doctor": "physician",
}


def word_matches(q: str, c: str, min_prefix: int) -> bool:
    """Does query word q match category word c?

    Same stem counts only if the category word really is a form of a word
    (it changed when stemmed, or it's the query word itself): 'dentistry'
    matches 'dentist', but the plain word 'dent' (as in car dent repair)
    doesn't. A query stem can also start a category word: 'chiropract'
    starts 'chiropractic'.
    """
    q_stem, c_stem = stem(q), stem(c)
    if q_stem == c_stem and (c_stem != c or q == c):
        return True
    # Prefix only into a longer word, so the plain word 'dent' never matches 'dentist'.
    return len(q_stem) >= min_prefix and len(c) > len(q_stem) and c.startswith(q_stem)


def category_matches(query: str, category: str) -> bool:
    """True when every word of the query matches some word of the category.

    'dentist' matches 'general_dentistry'; 'hair salon' matches 'hair_salon'
    but not 'nail_salon'. Short stems ('med') only prefix-match in
    multi-word queries, so 'med spa' finds 'medical_spa' but 'car' alone
    doesn't find 'care'.
    """
    synonym = SYNONYMS.get(query.strip().lower())
    if synonym and category_matches(synonym, category):
        return True

    query_words = words(query)
    category_words = words(category)
    asks_off_topic = any(w in OFF_TOPIC for w in query_words)
    if not asks_off_topic and any(w in OFF_TOPIC for w in category_words):
        return False
    min_prefix = 3 if len(query_words) > 1 else 4
    return all(any(word_matches(q, c, min_prefix) for c in category_words) for q in query_words)


def parse_near(near: str) -> tuple[str, str | None]:
    """'Phoenix, AZ' -> ('phoenix', 'US-AZ'). 'Phoenix' -> ('phoenix', None)."""
    parts = [p.strip() for p in near.split(",") if p.strip()]
    if not parts:
        return "", None
    name = parts[0].lower()
    region = None
    if len(parts) > 1:
        state = parts[1].lower()
        code = STATES.get(state) or (state.upper() if len(state) == 2 else None)
        region = f"US-{code}" if code else None
    return name, region


def clean_website(url: str | None) -> str | None:
    """Drop tracking query strings: '...com/?sc_cid=Facebook...' -> '...com/'."""
    if not url:
        return None
    parts = urlsplit(url if "://" in url else "https://" + url)
    return f"{parts.scheme}://{parts.netloc.lower()}{parts.path or '/'}"


class Overture:
    def __init__(self, data_dir: str | Path):
        data_dir = Path(data_dir)
        self.places_path = str(data_dir / "places_us.parquet")
        self.localities_path = str(data_dir / "localities_us.parquet")
        if not Path(self.places_path).exists() or not Path(self.localities_path).exists():
            raise FileNotFoundError(f"Overture data missing in {data_dir}; run scripts/download_overture.py")
        self._categories: list[str] | None = None

    def connect(self):
        # One connection per call: DuckDB connections aren't meant to be
        # shared between threads, and opening one is cheap.
        return duckdb.connect()

    def categories(self) -> list[str]:
        """Every category name in the data (a few thousand), loaded once."""
        if self._categories is None:
            with self.connect() as con:
                rows = con.execute(
                    "SELECT DISTINCT category FROM read_parquet(?) WHERE category IS NOT NULL "
                    "UNION SELECT DISTINCT taxonomy FROM read_parquet(?) WHERE taxonomy IS NOT NULL",
                    [self.places_path, self.places_path],
                ).fetchall()
            self._categories = sorted(r[0] for r in rows)
        return self._categories

    def find_area(self, near: str) -> tuple[float, float, float, float]:
        """Return (xmin, xmax, ymin, ymax) for a place name, or raise SourceError."""
        name, region = parse_near(near)
        with self.connect() as con:
            rows = con.execute(
                "SELECT subtype, region, xmin, xmax, ymin, ymax FROM read_parquet(?) "
                "WHERE lower(name) = ? AND (? IS NULL OR region = ?)",
                [self.localities_path, name, region, region],
            ).fetchall()
        if not rows:
            raise SourceError(f"couldn't find '{near}'; use 'City, ST', e.g. 'Phoenix, AZ'")

        def rank(row):
            subtype, _, xmin, xmax, ymin, ymax = row
            order = SUBTYPE_ORDER.index(subtype) if subtype in SUBTYPE_ORDER else len(SUBTYPE_ORDER)
            area = (xmax - xmin) * (ymax - ymin)
            return (order, -area)  # best subtype first, then the biggest one

        _, _, xmin, xmax, ymin, ymax = min(rows, key=rank)
        return xmin, xmax, ymin, ymax

    def search(self, query: str, near: str, limit: int) -> SearchResult:
        xmin, xmax, ymin, ymax = self.find_area(near)
        cats = [c for c in self.categories() if category_matches(query, c)]
        with self.connect() as con:
            rows = con.execute(
                f"""
                SELECT name, category, taxonomy, address, city, region, postal_code, phone, website,
                       emails, socials, latitude, longitude, id
                FROM read_parquet(?)
                WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?
                  AND (category IN (SELECT unnest(?::VARCHAR[]))
                       OR taxonomy IN (SELECT unnest(?::VARCHAR[]))
                       OR name ILIKE ?)
                ORDER BY confidence DESC
                LIMIT ?
                """,
                [self.places_path, ymin, ymax, xmin, xmax, cats, cats, f"%{query}%", limit],
            ).fetchall()
        return SearchResult(places=[to_place(row) for row in rows], upstream_micro=0)


def to_place(row) -> Place:
    name, category, taxonomy, address, city, region, postal_code, phone, website, emails, socials, lat, lng, overture_id = row
    return Place(
        name=name or "",
        source="overture",
        address=address,
        city=city,
        region=(region or "").removeprefix("US-") or None,
        postal_code=postal_code,
        country="US",
        phone=phone,
        website=clean_website(website),
        domain=urlsplit(clean_website(website)).netloc.removeprefix("www.") if website else None,
        category=taxonomy or category,
        categories=[c for c in dict.fromkeys([taxonomy, category]) if c],
        # float(): DuckDB may hand back Decimal, which JSON can't encode.
        latitude=float(lat) if lat is not None else None,
        longitude=float(lng) if lng is not None else None,
        overture_id=overture_id,
        emails=[e.lower() for e in (emails or [])],
        social_links=list(socials or []),
    )

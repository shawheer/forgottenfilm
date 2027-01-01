"""Build static movie metadata shards. See README for the two source files."""

import csv
import io
import json
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

destination = Path(__file__).resolve().parents[1] / "public" / "films"
destination.mkdir(parents=True, exist_ok=True)


def title_key(title):
    return "".join(c for c in unicodedata.normalize("NFKD", title).lower() if c.isalnum())


def bucket(key):
    # Same rolling hash as lib/catalogue.ts. Only a small portion ships per ticket.
    n = 0
    for char in key:
        n = (n * 31 + ord(char)) % 64
    return n


# Wikidata SPARQL XML. Omit conflicting mappings.
tomatoes = defaultdict(set)
for _, result in ET.iterparse(sys.argv[2]):
    if result.tag.endswith("}result"):
        row = {binding.attrib["name"]: binding[0].text for binding in result}
        if re.fullmatch(r"m/[a-zA-Z0-9_-]+", row["rt"]):
            tomatoes[row["imdb"]].add(row["rt"][2:])
        result.clear()

films = {}
with ZipFile(sys.argv[1]) as archive, archive.open(archive.namelist()[0]) as stream:
    for row in csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig")):
        if row["status"] != "Released" or float(row["vote_count"] or 0) < 40:
            continue
        year = row["release_date"][:4]
        title = title_key(row["title"])
        if not title or not re.fullmatch(r"(18|19|20)\d{2}", year) or not row["id"].isdigit():
            continue
        imdb = row["imdb_id"] if re.fullmatch(r"tt\d{7,10}", row["imdb_id"]) else ""
        rt = tomatoes.get(imdb, set())
        poster = row["poster_path"]
        path = poster[1:-4] if re.fullmatch(r"/[a-zA-Z0-9]+\.jpg", poster) else ""
        info = [int(row["id"]), imdb, next(iter(rt)) if len(rt) == 1 else "", path]
        key = year + "-" + title
        films[key] = info if films.get(key, info) == info else None

shards = [{} for _ in range(64)]
for key, info in sorted(films.items()):
    if info:
        shards[bucket(key)][key] = info

for i, shard in enumerate(shards):
    with (destination / f"{i}.json").open("w") as out:
        out.write("{\n")
        out.write(",\n".join(
            json.dumps(key, ensure_ascii=False) + ":" + json.dumps(info, separators=(",", ":"))
            for key, info in shard.items()
        ))
        out.write("\n}\n")
print(sum(map(len, shards)), "film entries")

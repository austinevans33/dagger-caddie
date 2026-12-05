#!/usr/bin/env python3
"""Extract only named golf course identities from a pinned OSM XML or PBF."""
import argparse
from hashlib import file_digest
import json
from pathlib import Path

import osmium


class GolfIdentities(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.entries = {}

    def add(self, kind, item):
        name = item.tags.get("name", "").strip()
        if item.tags.get("leisure") != "golf_course" or not name:
            return
        tags = {"name": name, "leisure": "golf_course"}
        for key in ("addr:city", "addr:state", "wikidata"):
            if value := item.tags.get(key):
                tags[key] = value
        self.entries[(kind, item.id)] = {"type": kind, "id": item.id, "tags": tags}

    def node(self, item):
        self.add("node", item)

    def way(self, item):
        self.add("way", item)

    def relation(self, item):
        self.add("relation", item)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("--source", required=True)
    parser.add_argument("--sha256", required=True)
    args = parser.parse_args()
    with args.input.open("rb") as source:
        digest = file_digest(source, "sha256").hexdigest()
    if digest != args.sha256:
        parser.error("OSM input differs from the recorded source pin")
    data = GolfIdentities()
    data.apply_file(str(args.input), filters=[osmium.filter.TagFilter(("leisure", "golf_course"))])
    print(json.dumps({
        "upstream": {"source": args.source, "sha256": digest},
        "elements": [item for _, item in sorted(data.entries.items())],
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()

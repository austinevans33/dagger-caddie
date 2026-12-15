#!/usr/bin/env python3
"""Qualify the exact course-data successor while preserving the Pages origin and backend."""
import argparse
import json
from pathlib import Path
import re
import subprocess
from time import time_ns
from urllib.request import Request, urlopen

STAGED = "61f9e9de0a3a7950ce28f223541cdd12f897b5d8"
# Historical Clubhouse hotfixes are part of the exact successor pin below.
HOTFIX_FILES = frozenset({"app/61f9e9de0a/clubhouse-home.js", "app/61f9e9de0a/clubhouse-home.css"})
LEGACY = "390b501ffd0b923c6b009ca70509e32319b2e032"
# Reviewable successor pin. Every changed runtime byte comes from this immutable source.
SUCCESSOR = "d9bc012add5d3ffddf292eb19351d3a49130c77c"
PRE_RELEASE = "9d2b668c6c0bd460169ed389fa22b41b8f716764"
OPENING_DAY = "c5d891a4f96fcd076d12cff5d67e6ffcddec481a"
KINGDOM_SOURCE = "227f400e0c358c6abda06f70fa5efa17b6e712dd"
GAMEPLAY_SOURCE = "daa3da1216430076328afc918686e6ee3b64c0e0"
HEART_SOURCE = "00b6fa3f70f12d2164df630cf1b87ccb417e6ee7"
NC_BATCH_SOURCE = "f1c1b52b7f30674dcddf0cb9a20ce723e7dc75cf"
NC_BATCH_02_SOURCE = "ec0838e9916214393d05f0b9749a799f851dfc55"
KINGDOM_TWO_SOURCE = "a90d0375beb4877fa36fdabbb6e7a89ba8e87fe2"
KINGDOM_NC_SOURCE = "501a493d6f77b5895702a7354926df93d6050a43"
KINGDOM_ROOMS_AND_ART_SOURCE = "bf1152075f6c5f120450c106b480d080a8b5105e"
LAUNCH_LANE_SOURCE = "133ba2441a4b6f84013524bd7067211892fd1f41"
LAUNCH_LEGEND_SOURCE = "4abb838d9298b411a910d81a5769c64f2eff7b9f"
KINGDOM_LEGACY_SOURCE = "1742a6301262874fb91f36d06416b9be2a1f6014"
VERDAE_SOURCE = "8701933596c6abc0f7861e182a0214e8c187966b"
SUCCESSOR_FILES = frozenset({
    "index.html",
    "yardage-preview.html",
    "ghost-preview.html",
    "app/61f9e9de0a/course-art/shining-rock-northbridge-ma.json",
    "app/61f9e9de0a/founders-verified-scorecards.js",
    "app/61f9e9de0a/hole-sketch.js",
    "app/61f9e9de0a/yardage-live.js",
    "app/61f9e9de0a/money-room.js",
    "app/61f9e9de0a/ghost-partial-archive.js",
})

SUCCESSOR_NEW_FILES = frozenset({"app/61f9e9de0a/course-art/shining-rock-northbridge-ma.json"})

# Exact runtime delta from the integrated, reviewable source commit.
KINGDOM_REPLACEMENTS = frozenset({
    "index.html",
    "ghost-preview.html",
    "app/61f9e9de0a/founders-verified-scorecards.js",
    "app/61f9e9de0a/house-ghost-ledger.js",
    "app/61f9e9de0a/house-ghost-playback.js",
    "app/61f9e9de0a/house-ghost-round.js",
    "app/61f9e9de0a/ledger-settlement.js",
    "app/61f9e9de0a/solo-scorecard.js",
})
KINGDOM_ADDITIONS = frozenset({
    "app/61f9e9de0a/course-factory-acquisition.js",
    "app/61f9e9de0a/course-factory-batch.js",
    "app/61f9e9de0a/round-hole-order.js",
})

GAMEPLAY_REPLACEMENTS = frozenset({
    "index.html",
    "app/61f9e9de0a/ghost-partial-archive.js",
    "app/61f9e9de0a/ledger-settlement.js",
    "app/61f9e9de0a/paper-to-game-prefill.js",
    "app/61f9e9de0a/solo-scorecard-ui.js",
    "app/61f9e9de0a/solo-scorecard.js",
    "app/61f9e9de0a/starters-desk-ui.js",
})

HEART_ADDITIONS = frozenset({
    "app/61f9e9de0a/all-heart-inround.js",
    "app/61f9e9de0a/all-heart-journal.js",
    "app/61f9e9de0a/all-heart-moment-card.js",
    "app/61f9e9de0a/all-heart-moments.js",
    "app/61f9e9de0a/all-heart-receipts.js",
    "app/61f9e9de0a/legendary-adaptations.js",
    "app/61f9e9de0a/matchbook.js",
})
HEART_REPLACEMENT = "app/61f9e9de0a/solo-scorecard-ui.js"

NC_BATCH_CATALOG = "app/61f9e9de0a/north-carolina-course-factory.js"
NC_BATCH_ART = frozenset({
    "app/61f9e9de0a/course-art/the-woods-whispering-pines-nc.json",
    "app/61f9e9de0a/course-art/mill-creek-mebane-nc.json",
    "app/61f9e9de0a/course-art/hillandale-durham-nc.json",
})

NC_BATCH_02_ART = frozenset({
    "app/61f9e9de0a/course-art/greensboro-national-summerfield-nc.json",
    "app/61f9e9de0a/course-art/12-oaks-holly-springs-nc.json",
    "app/61f9e9de0a/course-art/hope-valley-durham-nc.json",
    "app/61f9e9de0a/course-art/country-hills-gibsonville-nc.json",
})

LIVE = "https://austinevans33.github.io/dagger-caddie/"
PREFIX = "app/" + STAGED[:10] + "/"
PAGES = ("index.html", "yardage-preview.html", "ghost-preview.html", "19th-hole.html")
ROOT_ASSETS = ("manifest.json", "firebase-config.js", "profile.json", "dcc-approved-seal.png",
               "dcc-original-emblem.png", "dcc-approved-header-clean.png", "dcc-icon-192.png",
               "dcc-icon-512.png", "dcc-icon-1024.png")
SHARED = ("yardage-book.js", "yardage-selection.js", "round-yardage-transition.js", "house-ghost-trail.js",
          "house-ghost-round.js", "house-ghost-ledger.js", "house-ghost-playback.js", "round-receipt.js")
STAGE_PROJECT = b"dagger-country-club-staging"
EXCLUDED = ("playtest", "functions", "tests", "qa-scorecard", "docs", "scripts", "firebase.json", "firestore.rules")

# Keep browser navigation, PWA assets and storage on the original document URL.
ASSET = re.compile(r"""(?P<head>\b(?:src|href)\s*=\s*|\bfrom\s+|\bimport\s*\(\s*)(?P<quote>['"])(?:\.\.?/)?(?P<file>[\w-]+\.(?:js|css)(?:\?[^'"]*)?)(?P=quote)""")
RYDER = re.compile(rb" \{\n  id:'ryder-fort-bragg-nc',.*?\n \},\n", re.S)


def git(*args):
    return subprocess.check_output(("git", *args))


def object_bytes(ref, path):
    return git("show", f"{ref}:{path}")


def expected_files():
    root_config = object_bytes(LEGACY, "firebase-config.js")
    bundle = {PREFIX + "firebase-config.js": root_config}
    for source in git("ls-tree", "-r", "--name-only", STAGED, "playtest").decode().splitlines():
        path = source.removeprefix("playtest/")
        if path in PAGES:
            html = object_bytes(STAGED, source).decode()
            html = ASSET.sub(lambda m: m["head"] + m["quote"] + "./" + PREFIX + m["file"] + m["quote"], html)
            bundle[path] = html.encode()
        elif path != "firebase-config.js" and (
                ("/" not in path and path.endswith((".js", ".css"))) or
                (path.startswith("course-art/") and path.endswith(".json")) or
                path in ("vendor/qrcode-generator.js", "vendor/qrcode-generator.LICENSE.txt")):
            content = object_bytes(STAGED, source)
            if path == "yardage-live.js":
                assert content.count(b"../yardage-book.js") == 1
                content = content.replace(b"../yardage-book.js", b"./yardage-book.js")
            if path == "founders-verified-scorecards.js":
                content, count = RYDER.subn(b"", content)
                assert count == 1, "Expected exactly one unverified Ryder record"
            bundle[PREFIX + path] = content
    for path in SHARED:
        bundle[PREFIX + path] = object_bytes(STAGED, path)
    bundle[PREFIX + "source-sha.txt"] = (STAGED + "\n").encode()
    # Previously allowed Clubhouse hotfixes are now also pinned and compared byte for byte.
    for path in SUCCESSOR_FILES | HOTFIX_FILES:
        assert path in bundle or path in SUCCESSOR_NEW_FILES, f"Successor cannot introduce an unrelated runtime file: {path}"
        bundle[path] = object_bytes(SUCCESSOR, path)
    for path in (PREFIX + "south-carolina-course-factory.js", PREFIX + "opengolf-catalog.js"):
        assert path in bundle
        bundle[path] = object_bytes(VERDAE_SOURCE, path)
    assert KINGDOM_REPLACEMENTS <= bundle.keys()
    assert KINGDOM_ADDITIONS.isdisjoint(bundle)
    for path in KINGDOM_REPLACEMENTS | KINGDOM_ADDITIONS:
        bundle[path] = object_bytes(KINGDOM_SOURCE, path)
    assert GAMEPLAY_REPLACEMENTS <= bundle.keys()
    for path in GAMEPLAY_REPLACEMENTS:
        bundle[path] = object_bytes(GAMEPLAY_SOURCE, path)
    assert HEART_REPLACEMENT in bundle and HEART_ADDITIONS.isdisjoint(bundle)
    for path in HEART_ADDITIONS | {HEART_REPLACEMENT}:
        bundle[path] = object_bytes(HEART_SOURCE, path)
    assert NC_BATCH_CATALOG in bundle and NC_BATCH_ART.isdisjoint(bundle)
    for path in NC_BATCH_ART | {NC_BATCH_CATALOG}:
        bundle[path] = object_bytes(NC_BATCH_SOURCE, path)
    assert NC_BATCH_02_ART.isdisjoint(bundle)
    for path in NC_BATCH_02_ART | {NC_BATCH_CATALOG}:
        bundle[path] = object_bytes(NC_BATCH_02_SOURCE, path)
    kingdom_two_replacements = {
        NC_BATCH_CATALOG, PREFIX + "all-heart-journal.js", PREFIX + "ai-chat.js",
        PREFIX + "caddy-environment-policy.js", PREFIX + "round-environment.js",
        PREFIX + "shot-record-context.js", PREFIX + "starters-desk-session.js",
        PREFIX + "starters-desk-ui.js",
    }
    measured_dispersion = PREFIX + "measured-shot-dispersion.js"
    assert kingdom_two_replacements <= bundle.keys() and measured_dispersion not in bundle
    for path in kingdom_two_replacements | {measured_dispersion}:
        bundle[path] = object_bytes(KINGDOM_TWO_SOURCE, path)
    bundle[NC_BATCH_CATALOG] = object_bytes(KINGDOM_NC_SOURCE, NC_BATCH_CATALOG)
    room_and_art_updates = {NC_BATCH_CATALOG, PREFIX + "all-heart-journal.js",
        PREFIX + "all-heart-inround.js", PREFIX + "money-room.js"}
    seven_lakes = PREFIX + "course-art/seven-lakes-west-end-nc.json"
    assert room_and_art_updates <= bundle.keys() and seven_lakes not in bundle
    for path in room_and_art_updates | {seven_lakes}:
        bundle[path] = object_bytes(KINGDOM_ROOMS_AND_ART_SOURCE, path)
    replacement = "ghost-preview.html"
    addition = PREFIX + "ghost-mapped-landings.js"
    assert replacement in bundle and addition not in bundle
    for path in (replacement, addition):
        bundle[path] = object_bytes(LAUNCH_LANE_SOURCE, path)
    journal = PREFIX + "all-heart-journal.js"
    assert journal in bundle
    bundle[journal] = object_bytes(LAUNCH_LEGEND_SOURCE, journal)
    legacy_replacements = {"ghost-preview.html", PREFIX + "ghost-mapped-landings.js", PREFIX + "clubhouse-home.js",
        PREFIX + "all-heart-moments.js", PREFIX + "legendary-adaptations.js"}
    legacy_additions = {PREFIX + "trip-championship.js", PREFIX + "trip-championship-ui.js", PREFIX + "trip-treasury.js"}
    assert legacy_replacements <= bundle.keys() and not (legacy_additions & bundle.keys())
    for path in legacy_replacements | legacy_additions:
        bundle[path] = object_bytes(KINGDOM_LEGACY_SOURCE, path)
    ascendant_source = "171201070abfac2d4ea176bf8716373b50a47806"
    for path in (
        'app/61f9e9de0a/ai-chat.js',
        'app/61f9e9de0a/caddy-club-baseline.js',
        'app/61f9e9de0a/founders-verified-scorecards.js',
        'app/61f9e9de0a/pinehurst-course-factory.js',
        'app/61f9e9de0a/ghost-partial-archive.js',
        'app/61f9e9de0a/launch-monitor-import.js',
        'app/61f9e9de0a/measured-shot-dispersion.js',
        'app/61f9e9de0a/north-carolina-course-factory.js',
        'app/61f9e9de0a/south-carolina-course-factory.js',
        'app/61f9e9de0a/trip-championship-ui.js',
        'app/61f9e9de0a/trip-championship.js',
        'app/61f9e9de0a/trip-treasury.js',
        'app/61f9e9de0a/yardage-caddy-handoff.js',
        'yardage-preview.html',
    ):
        bundle[path] = object_bytes(ascendant_source, path)
    invitational_source = "83ce905809b30b884c4cf354875105a588b2afbe"
    for filename in ("trip-architect.js", "trip-championship.js", "trip-championship-ui.js"):
        bundle[PREFIX + filename] = object_bytes(invitational_source, PREFIX + filename)
    royal_source = "5a8a5b233a09498058680883618db4baa109d6f2"
    for path in ("index.html", "royal-standard.css"):
        bundle[path] = object_bytes(royal_source, path)
    planner_source = "621544b65299346b368910a0718989c9698c049b"
    for filename in ("trip-architect.js", "trip-championship-ui.js"):
        bundle[PREFIX + filename] = object_bytes(planner_source, PREFIX + filename)
    bundle[PREFIX + "source-sha.txt"] = (planner_source + "\n").encode()
    bundle[PREFIX + "clubhouse-home.js"] = object_bytes("360fcd5718b15b5e0ea09ce223cdb46e4d127baf", PREFIX + "clubhouse-home.js")
    renaissance_source = "1dfc50e71a41f5a23de8c0d5fc117010f3693ad8"
    for path in (PREFIX + "clubhouse-home.js", "royal-standard.css"):
        bundle[path] = object_bytes(renaissance_source, path)
    performance_source = "d710ca9700df522ef31a36adfb8e5d71f1f8d970"
    for path in (
        "index.html",
        PREFIX + "ai-chat.js",
        PREFIX + "clubhouse-home.js",
        PREFIX + "performance-cockpit.css",
        PREFIX + "solo-scorecard-ui.js",
        PREFIX + "starters-desk-ui.js",
        PREFIX + "trip-architect.js",
        PREFIX + "trip-championship-ui.js",
    ):
        bundle[path] = object_bytes(performance_source, path)
    vanguard_source = "5e212cf6d44cd0611a4b43688f900ce0f4b2e0d2"
    for filename in (
        "clubhouse-home.js",
        "performance-cockpit.css",
        "performance-lab.css",
        "performance-lab.html",
        "performance-lab.js",
    ):
        path = PREFIX + filename
        bundle[path] = object_bytes(vanguard_source, path)
    dual_command_source = "39a7f2b6f5f7421b5e61c6669bbb4d7a36cc99d2"
    for filename in ("performance-analytics.js", "performance-lab.html", "performance-lab.js"):
        path = PREFIX + filename
        bundle[path] = object_bytes(dual_command_source, path)
    recovery_source = "34bce20f0da08070e4706da55768c8a0730df54b"
    for filename in ("launch-monitor-import.js", "money-room.js", "performance-lab.html", "performance-lab.js", "room-recovery.js"):
        path = PREFIX + filename
        bundle[path] = object_bytes(recovery_source, path)
    signature_source = "9c8ed47a38b1d8cbca6bea7f06a0604b63224c73"
    for filename in (
        "clubhouse-home.js", "performance-lab.js", "signature-system.css", "signature-system.js",
        "signature-fairway-640.webp", "signature-fairway-1200.webp",
    ):
        path = PREFIX + filename
        bundle[path] = object_bytes(signature_source, path)
    bundle[PREFIX + "clubhouse-home.js"] = object_bytes("52ff19d369556a70dbd557dc2036c19ba0a9c410", PREFIX + "clubhouse-home.js")
    approved_clubhouse = "96f6bc50ede88bc84e05c74f2dd78f72060b1605"
    clubhouse_additions = {
        PREFIX + filename for filename in (
            "signature-clubhouse.css", "clubhouse-art/greeting.webp",
            "clubhouse-art/round.webp", "clubhouse-art/invitational.webp",
            "clubhouse-art/veteran.webp",
        )
    }
    assert clubhouse_additions.isdisjoint(bundle)
    for path in clubhouse_additions | {PREFIX + "clubhouse-home.js", PREFIX + "signature-system.js"}:
        bundle[path] = object_bytes(approved_clubhouse, path)
    approved_lab = "ad9216432544aec5611c7b120eb9bba3e9f4289e"
    lab_art = PREFIX + "lab-art/greeting.webp"
    assert lab_art not in bundle
    for filename in (
        "clubhouse-home.js", "golfer-profile.js", "launch-monitor-import.js",
        "measured-shot-dispersion.js", "performance-analytics.js", "performance-lab.css",
        "performance-lab.html", "performance-lab.js", "signature-system.js",
        "lab-art/greeting.webp",
    ):
        path = PREFIX + filename
        bundle[path] = object_bytes(approved_lab, path)
    approved_round = "0d9430b8005cbe8d9f7e9a10a85e21aecca3d25b"
    live_round_additions = {
        PREFIX + filename for filename in (
            "signature-live-round.js", "signature-live-round.css",
            "live-round-art/landscape.webp", "live-round-art/engraving.webp",
        )
    }
    assert live_round_additions.isdisjoint(bundle)
    for path in live_round_additions | {PREFIX + "solo-scorecard-ui.js"}:
        bundle[path] = object_bytes(approved_round, path)
    approved_yardage = "d8b48b8ecea5e3f5fb455a27604015e725b0843f"
    yardage_additions = {PREFIX + name for name in ("signature-yardage.css", "signature-yardage-context.js")}
    assert yardage_additions.isdisjoint(bundle)
    yardage_replacements = {
        "yardage-preview.html",
        *(PREFIX + name for name in (
            "all-heart-inround.js", "all-heart-journal.js", "course-location.js",
            "course-weather-cache.js", "hole-sketch.js", "shared-hole-sketch.js", "signature-live-round.js",
        )),
    }
    assert yardage_replacements <= bundle.keys()
    for path in yardage_additions | yardage_replacements:
        bundle[path] = object_bytes(approved_yardage, path)
    approved_ghost = "1e2888d1111b2a64f0e6e6221d08b1e8a7180306"
    ghost_additions = {
        PREFIX + name for name in ("signature-ghost.css", "signature-ghost-results.js", "ghost-art/veteran.webp")
    }
    assert ghost_additions.isdisjoint(bundle)
    for path in ghost_additions | {"ghost-preview.html"}:
        bundle[path] = object_bytes(approved_ghost, path)
    approved_ticket = "84a726c47b1a5845e442de2417b91d5fada4bfe5"
    for path in (
        "index.html", "ghost-preview.html", PREFIX + "signature-live-round.js",
        PREFIX + "signature-ticket.js", PREFIX + "signature-ticket.css",
        PREFIX + "signature-money-clubhouse.webp",
    ):
        bundle[path] = object_bytes(approved_ticket, path)
    ticket_review = "34efd70839490fafb36472e9d4a926a321cfa0bf"
    for name in ("signature-ticket.css", "starters-desk-ui.js"):
        path = PREFIX + name
        bundle[path] = object_bytes(ticket_review, path)
    approved_invitational = "819e2434f2db62f0ee64b5aa228853780d377385"
    invitational_additions = {PREFIX + name for name in (
        "signature-invitational.css", "invitational-art/heritage.webp", "invitational-art/course.webp", "invitational-art/green.webp",
    )}
    assert invitational_additions.isdisjoint(bundle)
    invitational_replacements = {PREFIX + "trip-championship-ui.js", PREFIX + "trip-championship.js"}
    assert invitational_replacements <= bundle.keys()
    for path in invitational_additions | invitational_replacements:
        bundle[path] = object_bytes(approved_invitational, path)
    approved_all_heart = "33b3a46dc0270f4ffb9e5f3100c4293539006c20"
    heart_presentation = {PREFIX + name for name in (
        "all-heart-inround.js", "all-heart-moment-card.js", "legendary-adaptations.js",
        "signature-all-heart.css", "all-heart-art/green.webp", "all-heart-art/heritage.webp",
        "all-heart-art/nicklaus.webp", "all-heart-art/nicklaus-collectible.webp",
    )}
    for path in heart_presentation:
        bundle[path] = object_bytes(approved_all_heart, path)
    signature_release = "0d8d7e20ec2ebffc63b10cf2a2d7d0d5ec72dba1"
    for path in (
        "club-record.html", "ghost-preview.html",
        *(PREFIX + name for name in (
            "clubhouse-home.js", "ledger-simple.js", "money-room.js", "record-art/rival.webp",
            "signature-ghost.css", "signature-money.css", "signature-record.css", "signature-record.js",
            "signature-ticket.css", "signature-ticket.js", "starters-desk-ui.js", "signature-room.js",
            "ghost-art/professional.webp", "ghost-art/gunslinger.webp", "ghost-art/grinder.webp",
            "record-art/member.webp", "record-art/trophy.webp", "record-art/heart.webp",
            "dagger-engravings.js", "signature-live-round.js", "signature-invitational.css", "all-heart-moment-card.js",
        )),
    ):
        bundle[path] = object_bytes(signature_release, path)
    masterpiece = "c01b92d9abf5459f791774d9d50ea88a464b6d0b"
    for path in (
        "index.html", "ghost-preview.html",
        *(PREFIX + name for name in (
            "clubhouse-home.js", "ledger-simple.js", "money-room.js", "starters-desk-ui.js",
            "signature-clubhouse.css", "signature-system.css", "signature-ghost.css",
            "signature-ticket.css", "signature-ticket.js", "masterpiece-grounds.js", "on-course-simple.js",
            "performance-lab.css", "performance-lab.html", "performance-lab.js", "lab-equipment.js",
            "equipment-art/driver.webp", "equipment-art/mini.webp", "equipment-art/fairway.webp",
            "equipment-art/hybrid.webp", "equipment-art/iron.webp", "equipment-art/wedge.webp",
            "equipment-art/putter.webp",
        )),
    ):
        bundle[path] = object_bytes(masterpiece, path)
    equipment_collection = "eff0bbd03eb0c1527a7b17a153e4819aa3575d45"
    for path in (
        "index.html",
        *(PREFIX + name for name in (
            "ai-chat.js", "all-heart-inround.js", "clubhouse-home.js",
            "equipment-collection.js", "golfer-bag-sync.js", "lab-equipment.js",
            "performance-lab.css", "performance-lab.html", "performance-lab.js",
            "signature-system.css", "signature-ticket.js",
        )),
    ):
        bundle[path] = object_bytes(equipment_collection, path)
    masterpiece_consolidation = "7dddb1ef6b317b3260ea308d68a52501bcffcaca"
    for path in (
        "index.html",
        *(PREFIX + name for name in (
            "clubhouse-home.js", "lab-bag-tools.js", "lab-equipment.js", "masterpiece-grounds.js", "ledger-simple.js",
            "performance-lab.css", "performance-lab.html", "performance-lab.js",
            "signature-clubhouse.css", "signature-ticket.js", "starters-desk-ui.js",
        )),
    ):
        bundle[path] = object_bytes(masterpiece_consolidation, path)
    masterpiece_portraits = "a888915ba783d029fa36e566d68b91e3eb0fa1e9"
    for path in (
        "ghost-preview.html",
        *(PREFIX + name for name in ("clubhouse-home.js", "signature-clubhouse.css", "signature-live-round.js")),
    ):
        bundle[path] = object_bytes(masterpiece_portraits, path)
    masterpiece_masthead = "5c27ef8f1ace2b91fc54b90079b7851a970f851f"
    for path in (
        "19th-hole.html",
        "app/61f9e9de0a/clubhouse-home.js",
        "app/61f9e9de0a/golfer-profile.js",
        "app/61f9e9de0a/performance-lab.js",
        "app/61f9e9de0a/signature-record.js",
        "app/61f9e9de0a/signature-system.css",
        "app/61f9e9de0a/signature-system.js",
        "app/61f9e9de0a/starters-desk-ui.js",
        "ghost-preview.html",
        "yardage-preview.html",
    ):
        bundle[path] = object_bytes(masterpiece_masthead, path)
    masterpiece_secondary = "2d5dfd11f39e707a3de13ad0d449b7910969d4e6"
    for path in (
        "app/61f9e9de0a/clubhouse-home.js",
        "app/61f9e9de0a/ledger-simple.js",
        "app/61f9e9de0a/money-room.js",
        "app/61f9e9de0a/signature-clubhouse.css",
        "app/61f9e9de0a/signature-money.css",
        "app/61f9e9de0a/signature-ticket.css",
        "app/61f9e9de0a/starters-desk-ui.js",
    ):
        bundle[path] = object_bytes(masterpiece_secondary, path)
    for name in ("signature-clubhouse.css", "signature-money.css"):
        path = PREFIX + name
        bundle[path] = object_bytes("c461cae59c4b1c7f4e0ad59d1e997ecd35d33799", path)
    bundle[PREFIX + "signature-clubhouse.css"] = object_bytes("56426791d8f74ed3be1fd81b5a3a37f4eadb8cbd", PREFIX + "signature-clubhouse.css")
    secondary_review = "fa1bed1811bde688137312a829ea59a7cb2b4fd6"
    for path in (
        "app/61f9e9de0a/clubhouse-home.js",
        "app/61f9e9de0a/ledger-simple.js",
        "app/61f9e9de0a/money-room.js",
        "app/61f9e9de0a/signature-clubhouse.css",
        "app/61f9e9de0a/signature-money.css",
        "app/61f9e9de0a/signature-ticket.css",
        "app/61f9e9de0a/signature-ticket.js",
    ):
        bundle[path] = object_bytes(secondary_review, path)
    bundle["app/61f9e9de0a/signature-ticket.css"] = object_bytes("a3e7d16ccc7140a5ad9b15107f07d1d37f71d0eb", "app/61f9e9de0a/signature-ticket.css")
    bundle["app/61f9e9de0a/money-room.js"] = object_bytes("7c6c1c3ca65770c300bb3c9c30a6d32e9dc06a3f", "app/61f9e9de0a/money-room.js")
    final_reconstruction = "c88dae67cc125bb83061572baa0a41aa225e0480"
    for path in (
        "app/61f9e9de0a/ledger-simple.js",
        "app/61f9e9de0a/masterpiece-grounds.js",
        "app/61f9e9de0a/signature-money.css",
        "app/61f9e9de0a/signature-room.js",
        "app/61f9e9de0a/signature-system.css",
        "app/61f9e9de0a/signature-system.js",
        "app/61f9e9de0a/signature-ticket.css",
        "app/61f9e9de0a/signature-ticket.js",
        "app/61f9e9de0a/starters-desk-ui.js",
    ):
        bundle[path] = object_bytes(final_reconstruction, path)
    bundle["app/61f9e9de0a/signature-money.css"] = object_bytes("35e1c203edf8bd9c2eb632c797a8cbbbde84c695", "app/61f9e9de0a/signature-money.css")
    bundle["app/61f9e9de0a/signature-money.css"] = object_bytes("2b422457d3ab2bf789fd0a649bec4bd4145c9d6f", "app/61f9e9de0a/signature-money.css")
    visual_source = "54d38d116823f22b92f70033b49f2dd4f3f28be5"
    for path in (
        "index.html", "club-record.html", "ghost-preview.html", "yardage-preview.html", "19th-hole.html",
        *(PREFIX + name for name in (
            "clubhouse-home.js", "golfer-account.js", "ledger-simple.js",
            "performance-lab.html", "performance-lab.js", "signature-invitational.css",
            "signature-record.js", "signature-system.css", "signature-system.js",
            "trip-championship-ui.js", "money-room.js", "signature-yardage.css",
            "signature-live-round.js", "signature-live-round.css", "solo-scorecard-ui.js",
        )),
    ):
        assert path in bundle, f"Unexpected visual runtime file: {path}"
        bundle[path] = object_bytes(visual_source, path)
    for path in (
        "index.html", "tour.html", "yardage-preview.html",
        *(PREFIX + name for name in (
            "ai-chat.js", "clubhouse-home.js", "golfer-account.js", "member-hole-notes.js",
            "on-course-simple.css", "on-course-simple.js", "signature-record.js", "signature-tour.css",
            "signature-tour.js", "signature-yardage.css", "tour-career.js", "tour-scorecard-import.js",
            "tour-trackman-layout.js",
        )),
    ):
        bundle[path] = object_bytes(OPENING_DAY, path)
    # Qualified scorecard signing delta relative to Opening Day.
    for path in (
        "tour.html",
        *(PREFIX + name for name in (
            "signature-system.css", "signature-tour.css", "signature-tour.js",
            "tour-career.js", "tour-career-recovery.js", "tour-scorecard-import.js",
        )),
    ):
        bundle[path] = object_bytes("9392de717a51ff9c6423ee1dc55a93d7538fb995", path)
    tour_release = "b6ffe71c6f08106790ceb361d16ed3bf59125aaf"
    for path in (
        "tour.html",
        *(PREFIX + name for name in (
            "clubhouse-home.js", "signature-clubhouse.css", "signature-system.js",
            "signature-tour.css", "signature-tour.js", "starters-desk-ui.js",
            "tour-career.js", "tour-universe.js", "trip-championship-ui.js",
        )),
    ):
        bundle[path] = object_bytes(tour_release, path)
    for path in git("ls-tree", "-r", "--name-only", tour_release, "--", PREFIX + "tour-art/").decode().splitlines():
        bundle[path] = object_bytes(tour_release, path)
    signature_field = "3aaecec72f7c4260e40b709cd72ff50d2ea1cfe0"
    for path in (
        "tour.html",
        *(PREFIX + name for name in (
            "signature-tour.css", "signature-tour.js", "tour-career.js",
            "tour-roster.js", "tour-universe.js",
        )),
    ):
        bundle[path] = object_bytes(signature_field, path)
    for path in (
        "app/61f9e9de0a/clubhouse-home.js",
        "app/61f9e9de0a/signature-clubhouse.css",
        "app/61f9e9de0a/signature-record.js",
        "app/61f9e9de0a/signature-tour.js",
        "app/61f9e9de0a/tour-career-recovery.js",
        "app/61f9e9de0a/tour-career.js",
        "app/61f9e9de0a/tour-roster.js",
        "app/61f9e9de0a/tour-universe.js",
        "tour.html",
    ):
        bundle[path] = object_bytes("0e8c3573b0cf5de0e0fca2283c3dc63d7f7df20c", path)
    for path in (
        "app/61f9e9de0a/simulator-handicap.js",
        "app/61f9e9de0a/simulator-ratings.js",
        "app/61f9e9de0a/clubhouse-home.js",
        "app/61f9e9de0a/performance-lab.html",
        "app/61f9e9de0a/performance-lab.js",
        "app/61f9e9de0a/signature-clubhouse.css",
        "app/61f9e9de0a/signature-record.js",
        "app/61f9e9de0a/signature-tour.js",
        "app/61f9e9de0a/tour-career.js",
        "app/61f9e9de0a/tour-scorecard-import.js",
        "club-record.html",
        "tour.html",
    ):
        bundle[path] = object_bytes("1797a1fad049c9213b1b55eb28480896a86fdf5f", path)
    # Direct-link pilot assets. Main navigation and Firebase rules stay pinned.
    pilot_source = "9b78a69198e604a9d60242bebf80c63b5cadce21"
    for path in ("shared-tour.html", PREFIX + "signature-shared-tour.js"):
        bundle[path] = object_bytes(pilot_source, path)
    expedition_source = "641e52020ac5f1efde16b6735b746c41c14b2cc3"
    for path in (
        "tour.html", "shared-tour.html", "tour-offline.js", "tour-offline-worker.js",
        *(PREFIX + name for name in (
            "shared-tour-capture.js", "signature-shared-tour.js", "signature-tour.js",
            "tour-career.js", "tour-career-recovery.js", "golfer-account.js",
        )),
    ):
        bundle[path] = object_bytes(expedition_source, path)
    assert all(STAGE_PROJECT not in value for value in bundle.values())
    return bundle


def verify(directory, expected):
    for path, value in expected.items():
        assert (directory / path).read_bytes() == value, f"Bundle differs: {path}"
    actual = {str(path.relative_to(directory)) for path in (directory / PREFIX).rglob("*") if path.is_file()}
    assert actual == {p for p in expected if p.startswith(PREFIX)}, "Unexpected release runtime files"
    for asset in ROOT_ASSETS:
        assert (directory / asset).read_bytes() == object_bytes(LEGACY, asset), f"Legacy asset differs: {asset}"
    assert json.loads((directory / "manifest.json").read_text())["start_url"] == "./index.html"
    assert not any((directory / path).exists() for path in EXCLUDED), "Excluded source is publicly served"
    for file in directory.rglob("*"):
        if file.is_file() and file.suffix in (".js", ".json", ".html", ".css", ".txt"):
            assert STAGE_PROJECT not in file.read_bytes(), f"Staging Firebase reference in {file}"
    print(f"Validated {len(expected)} release files, {len(ROOT_ASSETS)} unchanged launch/config assets and public Firebase separation.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", type=Path, metavar="CHECKOUT")
    mode.add_argument("--check", type=Path, metavar="CHECKOUT")
    mode.add_argument("--verify-site", type=Path, metavar="PAGES_OUTPUT")
    mode.add_argument("--verify-live", action="store_true")
    mode.add_argument("--verify-rollback", action="store_true")
    args = parser.parse_args()
    expected = expected_files()
    if args.write:
        for path, value in expected.items():
            dest = args.write / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(value)
    elif args.check:
        for path, value in expected.items():
            assert (args.check / path).read_bytes() == value, f"Checkout differs: {path}"
        for path in ROOT_ASSETS:
            assert (args.check / path).read_bytes() == object_bytes(LEGACY, path), f"Legacy asset differs: {path}"
    elif args.verify_site:
        verify(args.verify_site, expected)
    else:
        live_paths = {name: object_bytes(LEGACY, name) for name in ROOT_ASSETS}
        if args.verify_rollback:
            baseline_paths = set(git("ls-tree", "-r", "--name-only", PRE_RELEASE).decode().splitlines())
            live_paths.update({path: object_bytes(PRE_RELEASE, path) for path in expected if path in baseline_paths})
            live_paths[""] = live_paths["index.html"]
        else:
            live_paths.update(expected)
            live_paths[""] = expected["index.html"]
        nonce = time_ns()
        for path, value in live_paths.items():
            request = Request(f"{LIVE}{path}?dcc-verify={nonce}", headers={"Cache-Control": "no-cache"})
            with urlopen(request, timeout=20) as response:
                assert response.read(len(value) + 1) == value, f"Live Pages differs: {path or '/'}"
        print(f"Verified {len(live_paths)} hosted assets against the {'rollback' if args.verify_rollback else 'promotion'} bytes.")


if __name__ == "__main__":
    main()

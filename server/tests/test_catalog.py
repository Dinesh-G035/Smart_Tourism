import json

import busy, catalog, official
from tests.test_api import api  # noqa: F401


def test_catalogue_is_complete_and_credited():
    got = json.loads(catalog.FILE.read_text())
    assert len(got) > 300 and len({x["wikidata"] for x in got}) == len(got)
    from app import CATEGORIES
    for x in got:
        assert x["name"] and x["description"] and x["info"].startswith("https://") and x["category"] in CATEGORIES
        assert 8 < x["latitude"] < 13.7 and 76 < x["longitude"] < 80.5
        assert x["district"] in official.DATA["districts"]["counts"], x["district"]
        assert not x["image"] or (x["image"].startswith("https://") and x["credit"]["by"] and x["credit"]["license"])


def test_added_once_without_made_up_numbers(api):
    old = [tuple(r) for r in api.db.execute("SELECT * FROM destinations ORDER BY id")]
    n = catalog.add(api.db)
    assert n > 300 and catalog.add(api.db) == 0
    assert [tuple(r) for r in api.db.execute("SELECT * FROM destinations ORDER BY id LIMIT 5")] == old
    got = api.get("/api/destinations").json["destinations"]
    assert {p["name"] for p in got[:5]} == {"A", "B", "C", "D", "E"}                 # main places stay first
    assert all(not p["forecast"] and p["capacity"] is None for p in got[5:])
    assert api.db.execute("SELECT COUNT(*) FROM visitor_counts").fetchone()[0] == 0


def test_live_check_never_spends_credits_on_the_wider_list(api, monkeypatch):
    monkeypatch.setenv("BESTTIME_KEY", "x"); monkeypatch.setattr(busy.sys, "argv", ["busy.py"]); asked = []
    monkeypatch.setattr(busy, "find", lambda c, d: asked.append(d["name"]) or "")
    catalog.add(api.db)
    busy.main()
    assert asked == ["A", "B", "C", "D", "E"]        # the main places, none of the wider list

import time

import pytest

import busy
import taps
from tests.test_api import api  # noqa: F401

NOW = 1_800_000_000
HERE = {"latitude": 10.001, "longitude": 78.001, "accuracy": 30}
URL = "/api/destinations/1/taps"


def dev(n):
    return f"device-number-{n:04d}"


def tap(api, level="high", n=1, **more):
    return api.post(URL, json={"level": level, "device": dev(n), **HERE, **more})


def said(api):
    return api.get("/api/destinations/1/busy").json["taps"]


def test_no_account_needed_and_nothing_private_kept(api):
    assert said(api) is None                                     # nobody answered: not known, never a guess
    r = tap(api)
    assert r.status_code == 201 and (r.json["taps"]["level"], r.json["taps"]["people"]) == ("high", 1)
    row = dict(api.db.execute("SELECT * FROM busy_taps").fetchone())
    assert set(row) == {"id", "destination_id", "level", "by", "who", "at", "status"}
    assert dev(1) not in str(row) and "10.001" not in str(row)


def test_must_be_at_the_place(api):
    assert tap(api, latitude=10.05).status_code == 403           # 5.5 km away
    assert tap(api, accuracy=50000).status_code == 403           # the phone is only guessing
    for bad in ({"latitude": None}, {"accuracy": None}, {"latitude": "nan"}, {"accuracy": "nan"}, {"level": "full"}, {"device": "x"}, {"device": 5}):
        assert tap(api, **bad).status_code == 400, bad
    assert said(api) is None


def test_second_tap_corrects_the_first(api):
    tap(api, "high"); tap(api, "low")
    assert said(api)["level"] == "low" and said(api)["people"] == 1
    assert api.db.execute("SELECT COUNT(*) FROM busy_taps").fetchone()[0] == 1


def test_one_phone_is_one_voice(api):
    c = api.db
    taps.add(c, 1, "low", "visitor", "a", NOW - 1900); taps.add(c, 1, "high", "visitor", "a", NOW)
    assert c.execute("SELECT COUNT(*) FROM busy_taps").fetchone()[0] == 2
    assert taps.now(c, 1, NOW)["people"] == 1


def test_middle_answer_wins_and_old_answers_drop_out(api):
    c = api.db
    for who, level, ago in (("a", "high", 60), ("b", "low", 300), ("c", "high", 600), ("d", "low", 3000)):
        taps.add(c, 1, level, "visitor", who, NOW - ago)
    r = taps.now(c, 1, NOW)
    assert (r["level"], r["people"], r["agree"]) == ("high", 3, 2)               # "d" is too old to be mixed in
    assert taps.now(c, 1, NOW - 60 + taps.SHOW - 1) and taps.now(c, 1, NOW - 60 + taps.SHOW) is None
    assert taps.now(c, 2, NOW) is None


def test_even_split_believes_the_newest(api):
    taps.add(api.db, 1, "low", "visitor", "a", NOW - 60); taps.add(api.db, 1, "high", "visitor", "b", NOW)
    assert taps.now(api.db, 1, NOW)["level"] == "high"


def test_staff_link_works_anywhere_until_replaced(api):
    assert api.post("/api/admin/staff-links/1", headers=api.tourist).status_code == 403
    assert api.get("/api/admin/staff-links", headers=api.tourist).status_code == 403
    assert api.post("/api/admin/staff-links/1", headers=api.admin).status_code == 201
    code = api.get("/api/admin/staff-links", headers=api.admin).json["links"][0]["code"]
    tap(api, "high", 1); tap(api, "high", 2)
    r = api.post(URL, json={"level": "low", "device": dev(3), "staff": code})
    assert r.status_code == 201 and (r.json["taps"]["level"], r.json["taps"]["by"], r.json["taps"]["people"]) == ("low", "staff", 1)
    assert api.post("/api/destinations/2/taps", json={"level": "low", "device": dev(3), "staff": code}).status_code == 403
    api.post("/api/admin/staff-links/1", headers=api.admin)
    assert api.post(URL, json={"level": "low", "device": dev(4), "staff": code}).status_code == 403
    api.delete("/api/admin/staff-links/1", headers=api.admin)
    assert api.get("/api/admin/staff-links", headers=api.admin).json["links"] == []


def test_admin_removes_a_false_answer(api):
    tap(api)
    row = api.get("/api/admin/reports", headers=api.admin).json["taps"][0]
    assert "who" not in row and row["place"] == "A"
    assert api.patch(f"/api/admin/taps/{row['id']}", json={"status": "removed"}, headers=api.tourist).status_code == 403
    assert api.patch(f"/api/admin/taps/{row['id']}", json={"status": "removed"}, headers=api.admin).status_code == 200
    assert said(api) is None and tap(api).status_code == 409


def test_phone_code_erased_after_a_day_and_flood_stopped(api, monkeypatch):
    taps.add(api.db, 1, "low", "visitor", "a", NOW - 90000); taps.add(api.db, 1, "low", "visitor", "b", NOW)
    assert [r[0] for r in api.db.execute("SELECT who FROM busy_taps ORDER BY id")] == ["", "b"]
    monkeypatch.setattr(taps, "MAX_HOUR", 1)
    with pytest.raises(taps.Refused):
        taps.add(api.db, 1, "low", "visitor", "c", NOW)
    taps.add(api.db, 1, "low", "staff", "d", NOW)                # staff are never blocked


def test_answers_never_reach_counts_and_save_besttime_credits(api, monkeypatch):
    asked = []
    monkeypatch.setattr(busy, "now", lambda *a: asked.append(1))
    said(api); assert asked == [1]
    before = [tuple(r) for r in api.db.execute("SELECT * FROM predictions")]
    tap(api); said(api)
    assert asked == [1]
    assert api.db.execute("SELECT COUNT(*) FROM visitor_counts").fetchone()[0] == 0
    assert before == [tuple(r) for r in api.db.execute("SELECT * FROM predictions")]


def test_map_and_lists_carry_the_answer(api):
    tap(api, "moderate")
    got = {d["name"]: d["now"] for d in api.get("/api/destinations").json["destinations"]}
    assert (got["A"]["level"], got["A"]["people"]) == ("moderate", 1) and got["B"] is None
    api.patch("/api/admin/taps/1", json={"status": "removed"}, headers=api.admin)
    assert api.get("/api/destinations/1").json["destination"]["now"] is None


def test_nearby_is_sorted_and_leaves_out_the_place(api):
    got = api.get("/api/destinations/1").json["nearby"]
    assert "A" not in [p["name"] for p in got] and [p["km"] for p in got] == sorted(p["km"] for p in got) and len(got) == 4

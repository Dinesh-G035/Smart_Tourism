import io
import json
import urllib.error
from datetime import datetime

import pytest

import busy
from tests.test_api import api  # noqa: F401

KEY = "pri_secret"
WEEK = [{"day_info": {"day_int": n}, "day_raw": [n * 10 + h % 10 for h in range(24)]} for n in range(7)]
VENUE = {"venue_id": "ven_1", "venue_name": "Found", "venue_lat": 10.0, "venue_lon": 78.0}
LIVE = {"status": "OK", "analysis": {"venue_forecasted_busyness": 60, "venue_forecast_busyness_available": True, "venue_live_busyness": 85, "venue_live_busyness_available": True}}


@pytest.fixture()
def service(monkeypatch):
    monkeypatch.setenv("BESTTIME_KEY", KEY); monkeypatch.setenv("BESTTIME_DAILY", "2")
    s = {"calls": [], "find": {"status": "OK", "venue_info": VENUE, "analysis": WEEK}, "live": LIVE}

    def urlopen(req, timeout=0):
        s["calls"].append(req.full_url)
        got = s["live" if "/live?" in req.full_url else "find"]
        if isinstance(got, int):
            raise urllib.error.HTTPError(req.full_url, got, "x", {}, io.BytesIO(b"no"))
        return io.BytesIO(json.dumps(got).encode())
    monkeypatch.setattr(busy.urllib.request, "urlopen", urlopen)
    return s


def place(api, n=1):
    return dict(api.db.execute("SELECT * FROM destinations WHERE id=?", (n,)).fetchone())


def test_unknown_place_costs_nothing(api, service):
    assert api.get("/api/destinations/1/busy").json["busy"] is None and not service["calls"]


def test_live_reading_is_shared_and_never_a_visitor_count(api, service):
    assert busy.find(api.db, place(api)) == ""
    for _ in range(3):
        r = api.get("/api/destinations/1/busy")
        assert r.json["busy"]["live"] == 85 and r.json["busy"]["usual"] == 60 and KEY not in r.text
    assert sum("/live?" in c for c in service["calls"]) == 1
    assert api.db.execute("SELECT COUNT(*) FROM visitor_counts").fetchone()[0] == 0


def test_daily_limit_falls_back_to_the_usual_week(api, service):
    for n in (1, 2, 3):
        d = place(api, n); d["latitude"] = 10
        assert busy.find(api.db, d) == ""
    got = [api.get(f"/api/destinations/{n}/busy").json["busy"]["live"] for n in (1, 2, 3)]
    assert got == [85, 85, None]


def test_service_down_is_not_asked_again_and_hides_the_key(api, service):
    busy.find(api.db, place(api)); service["live"] = 500
    for _ in range(2):
        r = api.get("/api/destinations/1/busy")
        assert r.status_code == 200 and r.json["busy"]["live"] is None
    assert sum("/live?" in c for c in service["calls"]) == 1
    for code in (401, 429, 500):
        service["find"] = code
        with pytest.raises((PermissionError, busy.Problem)) as e:
            busy.ask(venue_name="x")
        assert KEY not in str(e.value)


def test_far_match_and_missing_data_are_refused(api, service):
    service["find"] = {**service["find"], "venue_info": {**VENUE, "venue_lat": 13.0}}
    assert "different place" in busy.find(api.db, place(api))
    service["find"] = {"status": "Error", "message": "Not enough data"}
    assert busy.find(api.db, place(api)) == "Not enough data"
    assert api.get("/api/destinations/1/busy").json["busy"] is None


def test_day_starts_at_six():
    week = [d["day_raw"] for d in WEEK]
    assert busy.usual(week, datetime(2026, 12, 29, 6)) == 10          # Tuesday 6 am: first hour of Tuesday
    assert busy.usual(week, datetime(2026, 12, 29, 2)) == 0 * 10 + 20 % 10   # Tuesday 2 am: still Monday
    assert busy.usual(week, datetime(2026, 12, 28, 5)) == 60 + 23 % 10       # Monday 5 am: still Sunday


def test_env_file_is_read(tmp_path, monkeypatch):
    monkeypatch.delenv("BESTTIME_KEY", raising=False)
    monkeypatch.setattr(busy, "__file__", str(tmp_path / "busy.py"))
    (tmp_path / ".env").write_text("# note\nBESTTIME_KEY='abc'\n")
    assert busy.setting("BESTTIME_KEY") == "abc" and busy.setting("ST_NOT_SET_ANYWHERE", "7") == "7"

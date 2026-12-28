import io
import os
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
import pytest
from werkzeug.security import generate_password_hash

import crowd, db, importer
from app import app
from forecasting import level_of

T = date.today()
PLACE = dict(name="A", description="d", category="Temples", district="X", address="a", latitude=10, longitude=78, image="https://x/y.jpg", capacity=100)


@pytest.fixture()
def api():
    (db.INSTANCE / "smart_tourism.db").unlink(missing_ok=True)
    c = db.connect()
    h = generate_password_hash("secret1")
    c.execute("INSERT INTO users(name,email,password_hash,role) VALUES('Ad','ad@x.in',?,'admin')", (h,))
    c.execute("INSERT INTO users(name,email,password_hash) VALUES('To','to@x.in',?)", (h,))
    c.commit()
    cl = app.test_client()
    def tok(e): return {"Authorization": "Bearer " + cl.post("/api/auth/login", json={"email": e, "password": "secret1"}).json["token"]}
    cl.admin, cl.tourist, cl.db = tok("ad@x.in"), tok("to@x.in"), c
    for n, cat, lat, occ in (("A", "Temples", 10, .95), ("B", "Temples", 10.2, .3), ("C", "Historical Places", 10.4, .6), ("D", "Temples", 10.1, .9), ("E", "Beaches", 10.1, .1)):
        assert cl.post("/api/destinations", json={**PLACE, "name": n, "category": cat, "latitude": lat}, headers=cl.admin).status_code == 201
        pid = c.execute("SELECT id FROM destinations WHERE name=?", (n,)).fetchone()[0]
        for k in range(14):
            v = occ if k < 5 else .4
            c.execute("INSERT INTO predictions(destination_id,date,predicted_count,is_sample,created_on) VALUES(?,?,?,0,?)", (pid, str(T + timedelta(days=k)), int(v * 100), str(T)))
        c.commit()          # release the lock before the next request
    return cl


def test_login_and_roles(api):
    assert api.post("/api/auth/login", json={"email": "to@x.in", "password": "bad"}).status_code == 401
    assert api.get("/api/auth/me").status_code == 401
    for u in ("overview", "data", "reports"):
        assert api.get(f"/api/admin/{u}", headers=api.tourist).status_code == 403
    assert api.post("/api/destinations", json=PLACE, headers=api.tourist).status_code == 403
    r = api.post("/api/auth/register", json={"name": "N", "email": "n@x.in", "password": "secret1", "role": "admin", "consent": True})
    assert r.json["user"]["role"] == "tourist"


def test_levels_at_threshold():
    assert [level_of(x, .5, .8) for x in (.49, .5, .79, .8)] == ["low", "moderate", "moderate", "high"]


def test_alternatives_skip_busy_alerted_and_unrelated(api):
    r = api.get(f"/api/destinations/1/alternatives?date={T}").json
    assert [p["name"] for p in r["places"]] == ["B", "C"]          # D is busy, E is unrelated
    assert r["dates"] and all(x["level"] != "high" for x in r["dates"])
    api.post("/api/admin/alerts", json={"destination": 2, "severity": "danger", "message": "Flood"}, headers=api.admin)
    assert [p["name"] for p in api.get(f"/api/destinations/1/alternatives?date={T}").json["places"]] == ["C"]


def test_sos_location_is_off_by_default(api):
    r = api.post("/api/sos", json={"latitude": 10, "longitude": 78}, headers=api.tourist)
    assert r.status_code == 201 and r.json["locationShared"] is False
    assert api.db.execute("SELECT latitude FROM sos_events").fetchone()[0] is None
    api.post("/api/sos", json={"shareLocation": True, "latitude": 10, "longitude": 78}, headers=api.tourist)
    assert [tuple(x) for x in api.db.execute("SELECT latitude,longitude FROM sos_events")] == [(10, 78)]


def test_incident_duplicate_and_review(api):
    j = {"destination": 1, "type": "theft", "details": "=cmd()"}
    assert api.post("/api/incidents", json=j, headers=api.tourist).status_code == 201
    assert api.post("/api/incidents", json=j, headers=api.tourist).status_code == 409
    assert api.patch("/api/admin/incidents/1", json={"status": "resolved"}, headers=api.tourist).status_code == 403
    assert api.patch("/api/admin/incidents/1", json={"status": "resolved"}, headers=api.admin).status_code == 200
    assert "'=cmd()" in api.get("/api/reports/incidents.csv", headers=api.admin).text


def test_feedback_hidden_until_approved(api):
    assert api.post("/api/destinations/1/feedback", json={"area": "transport", "rating": 4, "comment": "ok"}, headers=api.tourist).status_code == 201
    assert api.get("/api/destinations/1").json["cleanliness"] == []
    api.patch("/api/admin/feedback/1", json={"status": "approved"}, headers=api.admin)
    assert api.get("/api/destinations/1").json["cleanliness"][0]["rating"] == 4


def test_csv_rules():
    y = T - timedelta(days=1)
    text = f"destination,date,count\nA,{y},10\nA,{y},11\nA,2026-01-01,-5\nA,2026-01-02,\nZ,2026-01-02,4\nA,{T},4\nA,1/2/26,4\nA,2026-01-05,x\n"
    good, bad = importer.validate(text, [{"id": 1, "name": "A"}])
    assert len(good) == 1
    assert [b["kind"] for b in bad] == ["duplicate day", "negative count", "missing value", "unknown place", "today or future date", "date not YYYY-MM-DD", "count not a whole number"]


def test_import_preview_then_replaces_sample(api):
    api.db.execute("INSERT INTO visitor_counts VALUES(1,'2026-01-01',5,'[Sample]',1,'')"); api.db.commit()
    send = lambda s: api.post("/api/admin/import", data={"file": (io.BytesIO(b"destination,date,count\nA,2026-02-01,9\n"), "a.csv"), "save": s}, headers=api.admin)
    n = lambda: [tuple(r) for r in api.db.execute("SELECT date,count,is_sample FROM visitor_counts")]
    assert send("false").json["accepted"] == 1 and n() == [("2026-01-01", 5, 1)]
    assert send("true").json["saved"] and n() == [("2026-02-01", 9, 0)]


def test_bad_input_is_400_not_500(api):
    assert api.get("/api/destinations?search=(%25").status_code == 200
    assert api.post("/api/destinations", json={**PLACE, "image": "javascript:x"}, headers=api.admin).status_code == 400
    assert api.post("/api/destinations", json={**PLACE, "thetaLow": .9}, headers=api.admin).status_code == 400


def test_photo_credit_is_cleared_when_the_photo_changes(api):
    api.db.execute("UPDATE destinations SET image_credit='{\"by\":\"Someone\"}' WHERE id=1"); api.db.commit()
    url = "/api/destinations/1"
    assert api.put(url, json={"district": "Y"}, headers=api.admin).json["destination"]["imageCredit"] == {"by": "Someone"}
    assert api.put(url, json={"image": "/places/new.jpg"}, headers=api.admin).json["destination"]["imageCredit"] == {}
    assert api.put(url, json={"image": "/places/../x"}, headers=api.admin).status_code == 400


def test_account_needs_consent_and_can_be_exported_and_deleted(api):
    j = {"name": "N", "email": "n@x.in", "password": "secret1"}
    assert api.post("/api/auth/register", json=j).status_code == 400
    r = api.post("/api/auth/register", json={**j, "consent": True}).json
    h = {"Authorization": "Bearer " + r["token"]}
    assert r["user"]["consentAt"]
    api.post("/api/sos", json={"shareLocation": True, "latitude": 10, "longitude": 78}, headers=h)
    api.post("/api/incidents", json={"destination": 1, "type": "theft", "details": "x"}, headers=h)
    e = api.get("/api/users/export", headers=h).json
    assert e["sos"][0]["latitude"] == 10 and e["problems"] and "password" not in str(e).lower()
    assert api.delete("/api/users/me", json={"password": "wrong"}, headers=h).status_code == 403
    assert api.delete("/api/users/me", json={"password": "secret1"}, headers=h).status_code == 200
    assert api.get("/api/auth/me", headers=h).status_code == 401
    assert api.db.execute("SELECT COUNT(*) FROM sos_events").fetchone()[0] == 0
    assert api.db.execute("SELECT user_id FROM incident_reports").fetchone()[0] is None
    assert api.delete("/api/users/me", json={"password": "secret1"}, headers=api.admin).status_code == 400


def test_closing_sos_forgets_the_location(api):
    api.post("/api/sos", json={"shareLocation": True, "latitude": 10, "longitude": 78}, headers=api.tourist)
    api.patch("/api/admin/sos/1", json={"status": "closed"}, headers=api.admin)
    assert tuple(api.db.execute("SELECT latitude,status FROM sos_events").fetchone()) == (None, "closed")


def test_likes_and_home_change_suggestions(api):
    url = f"/api/destinations/1/alternatives?date={T}"
    assert "E" not in [p["name"] for p in api.get(url, headers=api.tourist).json["places"]]
    assert api.put("/api/users/profile", json={"likes": ["Nope"]}, headers=api.tourist).status_code == 400
    api.put("/api/users/profile", json={"likes": ["Beaches"], "home": "Salem"}, headers=api.tourist)
    r = api.get(url, headers=api.tourist).json
    assert r["places"][0]["name"] == "E" and r["places"][0]["why"] == "You like this type" and r["from"] == "Salem"
    assert api.get(url).json["places"][0]["name"] == "B"            # other visitors are not affected


def test_votes_give_top3_and_mrr(api):
    url = "/api/destinations/1/alternatives/vote"
    assert api.post(url, json={"date": str(T), "place": 4, "useful": True}, headers=api.tourist).status_code == 400     # crowded, never shown
    api.post(url, json={"date": str(T), "place": 2, "useful": False}, headers=api.tourist)
    api.post(url, json={"date": str(T), "place": 3, "useful": True}, headers=api.tourist)
    assert api.get("/api/admin/overview", headers=api.admin).json["suggestions"] == {"n": 1, "top3": 1.0, "mrr": .5}


def test_saved_trip_warns_and_swaps(api):
    days = [{"date": str(T), "stops": [5]}, {"date": str(T + timedelta(days=1)), "stops": [1]}]
    t = api.post("/api/trips", json={"days": days, "budget": 9000}, headers=api.tourist).json["trip"]
    stop = t["days"][1]["stops"][0]
    assert stop["problem"] == "Crowded" and stop["swap"]["name"] == "B" and not t["checks"]["crowd"]
    t = api.patch(f"/api/trips/{t['id']}", json={"from": 1, "to": 2}, headers=api.tourist).json["trip"]
    assert t["checks"]["crowd"] and t["days"][1]["stops"][0]["name"] == "B"
    assert api.get("/api/trips", headers=api.admin).json["trips"] == []
    assert api.delete(f"/api/trips/{t['id']}", headers=api.admin).status_code == 404
    assert api.post("/api/trips", json={"days": [{"date": str(T), "stops": [1, 1]}], "budget": 1}, headers=api.tourist).status_code == 400
    api.post("/api/admin/alerts", json={"destination": 2, "severity": "danger", "message": "Flood"}, headers=api.admin)
    assert api.get("/api/trips", headers=api.tourist).json["trips"][0]["days"][1]["stops"][0]["problem"] == "Safety alert"


def test_opening_hours_are_checked(api):
    assert api.put("/api/destinations/1", json={"hours": "9am-5pm"}, headers=api.admin).status_code == 400
    assert api.put("/api/destinations/1", json={"hours": "18:00-09:00"}, headers=api.admin).status_code == 400


def test_places_still_open_when_the_forecast_breaks(api, monkeypatch):
    api.db.execute("UPDATE predictions SET created_on='2020-01-01'"); api.db.commit()
    monkeypatch.setattr("forecasting.refresh_predictions", lambda *a: 1 / 0)
    r = api.get("/api/destinations")
    assert r.status_code == 200 and r.json["count"] == 5
    monkeypatch.setattr("app._retry_at", 0)


def test_admin_adds_events_and_tours(api):
    e = {"date": str(T), "end": str(T + timedelta(days=2)), "name": "Car festival", "kind": "festival", "district": "X"}
    assert api.post("/api/admin/events", json=e, headers=api.tourist).status_code == 403
    assert api.post("/api/admin/events", json=e, headers=api.admin).status_code == 201
    got = api.get("/api/admin/events", headers=api.admin).json["events"]
    assert len(got) == 3 and api.delete(f"/api/admin/events/{got[0]['id']}", headers=api.admin).status_code == 200
    t = {"operator": "Op", "name": "Tour", "price": 500, "days": 1, "start_time": "06:00", "stops": "A, B", "includes": "Lunch", "booking_url": "javascript:x"}
    assert api.post("/api/admin/tours", json=t, headers=api.admin).status_code == 400
    assert api.post("/api/admin/tours", json={**t, "booking_url": "https://op.example/book"}, headers=api.admin).status_code == 201
    assert api.get("/api/tours").json["tours"][0]["stops"] == ["A", "B"]


def test_little_data_gets_the_simple_forecast(api):
    rows = ["destination,date,count"] + [f"C,{T - timedelta(days=n)},{100 + n}" for n in range(1, 21)]
    r = api.post("/api/admin/import", data={"file": (io.BytesIO("\n".join(rows).encode()), "a.csv"), "save": "true"}, headers=api.admin)
    assert r.json["saved"]
    f = api.get("/api/destinations/3").json["destination"]["forecast"]
    assert len(f) == 14 and f[0]["method"] == "last_week" and f[0]["predicted_count"] == 107


def test_old_database_is_upgraded_without_losing_data(tmp_path, monkeypatch):
    import sqlite3
    monkeypatch.setattr(db, "INSTANCE", tmp_path)
    c = sqlite3.connect(tmp_path / "smart_tourism.db")
    c.executescript("CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT);INSERT INTO users(name) VALUES('Kept');CREATE TABLE destinations(id INTEGER PRIMARY KEY,name TEXT);"
                    "INSERT INTO destinations(name) VALUES('Hogenakkal Waterfalls');CREATE TABLE predictions(destination_id INTEGER,date TEXT)")
    c.commit(); c.close()
    c = db.connect()
    assert tuple(c.execute("SELECT name,likes FROM users").fetchone()) == ("Kept", "")
    assert c.execute("SELECT hours FROM destinations").fetchone()[0] == "08:00-17:30"


def test_swap_prefers_a_nearby_place(api):
    # E is liked and calmest but 1,000 km away; B is close
    api.db.execute("UPDATE destinations SET latitude=19 WHERE id=5"); api.db.commit()
    api.put("/api/users/profile", json={"likes": ["Beaches"]}, headers=api.tourist)
    t = api.post("/api/trips", json={"days": [{"date": str(T), "stops": [1]}], "budget": 9000}, headers=api.tourist).json["trip"]
    assert t["days"][0]["stops"][0]["swap"]["name"] == "B"

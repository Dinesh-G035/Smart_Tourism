import json
from datetime import date, timedelta

import db, official, remove_samples
from tests.test_api import PLACE, api  # noqa: F401

HOG = "Hogenakkal Waterfalls"


def add(api, days=800, real=False):
    assert api.post("/api/destinations", json={**PLACE, "name": HOG, "district": "Dharmapuri", "capacity": 15000}, headers=api.admin).status_code == 201
    pid = api.db.execute("SELECT id FROM destinations WHERE name=?", (HOG,)).fetchone()[0]
    api.db.execute("UPDATE destinations SET capacity_is_sample=? WHERE id=?", (int(not real), pid))
    first = date(2024, 12, 28)
    api.db.executemany("INSERT INTO visitor_counts VALUES(?,?,?,'x',?,'')", [(pid, str(first + timedelta(days=n)), 100 + n % 7, int(not real)) for n in range(days)])
    api.db.commit()
    return pid


def test_official_file_adds_up():
    names = {d["name"] for d in json.loads((official.Path(official.__file__).parent / "data/destinations.json").read_text())}
    names |= {x["name"] for x in json.loads((official.Path(official.__file__).parent / "data/catalog.json").read_text())}
    assert set(official.DATA["places"]) <= names
    for p in official.DATA["places"].values():
        assert p["source"] and p["url"].startswith("https://")
        for y in p["years"]:
            assert y["domestic"] is None or y["domestic"] + y["foreign"] == y["count"]


def test_gazette_dates_replace_guesses():
    got = {(d, n) for d, n, *_ in official.calendar(date(2026, 1, 1), date(2026, 12, 31))}
    assert {("2026-01-15", "Pongal"), ("2026-11-08", "Deepavali"), ("2026-04-19", "Chithirai festival"), ("2026-05-28", "Bakrid")} <= got


def test_removing_samples_keeps_everything_real(api):
    pid = add(api, 30)                                                       # a place with made-up days and capacity
    api.db.execute("INSERT INTO visitor_counts VALUES(1,'2026-01-01',5,'ticket desk',0,'')")
    api.db.execute("UPDATE destinations SET capacity=900,capacity_is_sample=0 WHERE id=1")
    api.db.execute("INSERT INTO feedback(destination_id,area,rating,status,is_sample) VALUES(1,'transport',4,'approved',1),(1,'transport',2,'approved',0)")
    api.db.execute("INSERT INTO tour_packages(operator,name,price,days,start_time,stops,includes,is_sample) VALUES('A','Made up',1,1,'06:00','[]','[]',1),('B','Real',1,1,'06:00','[]','[]',0)")
    api.db.execute("INSERT INTO model_runs(status,metrics) VALUES('done','{\"any_sample\": true}'),('done','{\"any_sample\": false}')"); api.db.commit()
    users = api.db.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    gone = remove_samples.clean(api.db)
    one = lambda q: [tuple(r) for r in api.db.execute(q)]
    assert gone["visitor_counts"] == 30 and one("SELECT destination_id,count FROM visitor_counts") == [(1, 5)]
    assert one(f"SELECT capacity,capacity_is_sample FROM destinations WHERE id={pid}") == [(None, 0)] and one("SELECT capacity FROM destinations WHERE id=1") == [(900,)]
    assert one("SELECT rating FROM feedback") == [(2,)] and one("SELECT name FROM tour_packages") == [("Real",)] and len(one("SELECT id FROM model_runs")) == 1
    assert one("SELECT COUNT(*) FROM users") == [(users,)] and not any(remove_samples.clean(api.db).values())


def test_real_counts_capacity_and_added_events_are_untouched(api):
    pid = add(api, 400, real=True)
    api.db.execute("INSERT INTO calendar_events(date,name,kind,district) VALUES('2027-01-20','Our own fair','festival','Dharmapuri')")
    old = [tuple(r) for r in api.db.execute("SELECT * FROM visitor_counts ORDER BY date")]
    official.apply(api.db)
    assert [tuple(r) for r in api.db.execute("SELECT * FROM visitor_counts ORDER BY date")] == old
    assert api.db.execute("SELECT capacity FROM destinations WHERE id=?", (pid,)).fetchone()[0] == 15000
    assert api.db.execute("SELECT COUNT(*) FROM calendar_events WHERE name='Our own fair'").fetchone()[0] == 1


def test_place_page_and_state_totals_show_the_source(api):
    pid = add(api); official.apply(api.db)
    got = api.get(f"/api/destinations/{pid}").json["official"]
    assert [r["period"] for r in got if r["scope"] == "place"] == ["2023", "2024", "2025"] and all(r["url"] for r in got)
    assert api.get("/api/state").json["years"][-1]["domestic"] == 362978487

"""The trip planner: answers in, the best trips out."""
from datetime import timedelta

import pytest

import crowd
import trip
from test_api import T, api                       # noqa: F401  (the same five places and forecasts)

FAR = T + timedelta(days=40)                      # past the forecast, so the calendar decides
WEEKDAY = FAR + timedelta(days=(7 - FAR.weekday()) % 7)            # a Monday


@pytest.fixture()
def ask(api):
    def send(expect=200, **k):
        j = {"from": "Madurai", "to": "", "date": str(WEEKDAY), "time": "06:00", "days": 2, "budget": 9000, "crowd": "some", "by": "own", "people": 2, **k}
        r = api.post("/api/planner", json={a: b for a, b in j.items() if b is not None})
        assert r.status_code == expect, r.json
        return r.json
    return send


stops = lambda t: [s for d in t["days"] for s in d["stops"]]
names = lambda t: [s["name"] for s in stops(t)]


def test_a_trip_is_built_from_the_answers(ask):
    t = ask()["trips"][0]
    assert names(t) and t["cost"]["total"] == sum(t["cost"][k] for k in ("travel", "stay", "food", "entry")) and t["cost"]["nights"] == 1
    assert t["journey"]["minutes"] > 0 and t["from"] == "Madurai" and len(t["dates"]) == 14
    for d in t["days"]:                                                         # nothing overlaps
        spans = sorted((m["start"], m["end"]) for m in [*d["moves"], *d["stops"]])
        assert all(a[1] <= b[0] for a, b in zip(spans, spans[1:])), spans


def test_bad_answers_are_refused(ask):
    for bad in ({"from": "Atlantis"}, {"to": "Atlantis"}, {"date": "zz"}, {"time": "25:00"}, {"time": None}, {"days": 9}, {"days": 0},
                {"budget": -1}, {"crowd": "x"}, {"by": "boat"}, {"people": 0}, {"date": str(T - timedelta(days=1))}, {"places": ["x"]}):
        ask(400, **bad)
    ask(404, to="place:999"); ask(404, to="place:x")


def test_visits_stay_inside_opening_hours_and_closed_days(ask, api):
    api.db.execute("UPDATE destinations SET hours='14:00-18:00',closed_days=? WHERE id=1", (str(WEEKDAY.weekday()),)); api.db.commit()
    t = ask(to="place:1")["trips"][0]
    d, s = next((d, s) for d in t["days"] for s in d["stops"] if s["name"] == "A")
    assert d["date"] == str(WEEKDAY + timedelta(days=1)) and s["arrive"] >= "14:00" and s["hours_known"]


def test_places_with_an_alert_are_never_suggested(ask, api):
    api.post("/api/admin/alerts", json={"destination": 2, "severity": "danger", "message": "Flood"}, headers=api.admin)
    assert all("B" not in names(t) for t in ask()["trips"])
    r = ask(to="place:2")
    assert r["alert"] and not r["trips"]


def test_the_forecast_is_used_before_a_guess(ask):
    r = ask(date=str(T + timedelta(days=1)), days=1, to="place:1", crowd="any")
    s = next(s for s in stops(r["trips"][0]) if s["name"] == "A")
    assert s["crowd"]["source"] == "forecast" and s["crowd"]["level"] == "high" and s["problem"] == "Crowded" and not r["trips"][0]["checks"]["crowd"]
    assert {s["crowd"]["source"] for s in stops(ask()["trips"][0])} == {"guess"}


def test_quiet_travellers_are_kept_away_from_crowded_places(ask):
    t = ask(date=str(T + timedelta(days=1)), days=1, crowd="quiet")["trips"][0]
    assert not {"A", "D"} & set(names(t))                                        # both are 90% full or more


def test_too_far_says_how_many_days_it_needs(ask, api):
    api.db.execute("UPDATE destinations SET latitude=17 WHERE id=5"); api.db.commit()
    r = ask(to="place:5", days=1)
    assert not r["trips"] and r["needs"] and r["needs"] > 1


def test_leaving_at_night_saves_a_hotel(ask, api):
    api.db.execute("UPDATE destinations SET latitude=14 WHERE id=5"); api.db.commit()
    t = ask(to="place:5", time="21:00", days=3, by="bus")["trips"][0]
    assert not t["days"][0]["stops"] and t["days"][1]["stops"] and t["cost"]["nights"] == 1


def test_cost_is_shared_and_over_budget_is_said(ask):
    alone, four = ask(by="taxi", people=1)["trips"][0]["cost"], ask(by="taxi", people=4)["trips"][0]["cost"]
    assert four["travel"] < alone["travel"] / 3 and four["stay"] == alone["stay"] / 2
    r = ask(budget=1000)
    assert not r["trips"][0]["checks"]["budget"] and r["fits"] == 1
    assert ask(room=0)["trips"][0]["cost"]["stay"] == 0


def test_swapped_stops_stay_away_and_kept_places_stay(ask):
    t = ask()["trips"][0]; gone = stops(t)[0]["id"]
    again = ask(skip=[gone], places=[s["id"] for s in stops(t)[1:]])["trips"][0]
    assert gone not in [s["id"] for s in stops(again)] and {s["id"] for s in stops(t)[1:]} <= {s["id"] for s in stops(again)}


def test_a_holiday_makes_the_day_busy_and_a_calmer_date_is_marked(ask, api):
    for n in (0, 1):
        api.db.execute("INSERT INTO calendar_events(date,name,kind) VALUES(?,'Car festival','festival')", (str(WEEKDAY + timedelta(days=n)),))
    api.db.commit()
    t = ask()["trips"][0]
    assert t["days"][0]["why"] == "Car festival" and t["days"][0]["busy"] >= .9
    best = [d for d in t["dates"] if d["best"]]
    assert len(best) == 1 and best[0]["level"] == "low"


def test_a_planned_trip_is_kept_with_its_answers(ask, api):
    t = ask()["trips"][0]
    a = {"from": "Madurai", "to": "", "date": str(WEEKDAY), "time": "06:00", "days": 2, "budget": 9000, "crowd": "some", "by": "own", "people": 2}
    r = api.post("/api/trips", json={"ask": a, "budget": 9000, "days": [{"date": d["date"], "stops": [s["id"] for s in d["stops"]]} for d in t["days"]]}, headers=api.tourist)
    assert r.status_code == 201, r.json
    kept = r.json["trip"]
    assert names(kept) == names(t) and kept["cost"] == t["cost"] and [s["arrive"] for s in stops(kept)] == [s["arrive"] for s in stops(t)]


def test_temples_without_known_hours_are_not_visited_at_midday():
    assert trip.slot({"hours": "", "category": "Temples"}, 11 * 60 + 30) == 16 * 60          # many temples close at midday
    assert trip.slot({"hours": "06:00-10:00", "category": "Temples"}, 9 * 60) is None
    assert set(trip.CITIES) >= set(crowd.CITIES)


def test_around_matches_the_full_plan(ask, api):
    """The quick look and the full plan must show the same trip at the same price."""
    j = {"from": "Madurai", "to": "", "date": str(WEEKDAY), "time": "06:00", "days": 2, "budget": 9000, "crowd": "some", "by": "own", "people": 2}
    got = api.post("/api/planner/around", json=j).json["options"]
    assert got and len({o["title"] for o in got}) == len(got)
    for o in got[:3]:
        t = ask(pick=o["seed"])["trips"][0]
        assert t["seed"] == o["seed"] and t["cost"]["total"] == o["price"] and [s["id"] for s in stops(t)] == [s["id"] for s in o["stops"]]
    assert api.post("/api/planner/around", json={**j, "days": 9}).status_code == 400
    road = sum(m["km"] for d in t["days"] for m in d["moves"] if m["kind"] == "travel")
    assert abs(t["cost"]["km"] - road) <= 1                                      # the way home is paid for once


def test_no_trip_starts_in_the_past(ask, monkeypatch):
    import app

    class Evening(app.datetime):
        @classmethod
        def now(cls, tz=None):
            return cls(T.year, T.month, T.day, 17, 0, tzinfo=tz)
    monkeypatch.setattr(app, "datetime", Evening)
    ask(400, date=str(T), time="06:00", days=1)
    ask(date=str(T), time="18:00", days=2)


def test_lunch_and_full_days(ask):
    for t in ask(days=3)["trips"]:
        for d in t["days"]:
            eat = [m for m in d["moves"] if m["kind"] == "meal"]
            assert len(eat) <= 1 and all(11.5 * 60 <= m["start"] <= 15.5 * 60 for m in eat)
            assert eat or not any(m["kind"] == "free" and m["start"] <= 12.5 * 60 and m["end"] >= 13.5 * 60 for m in d["moves"])      # never a long wait at noon without lunch


def test_sunset_and_same_sight():
    chennai = {"latitude": 13.05, "longitude": 80.28}
    assert abs(trip.sunset(chennai, "2027-01-05") - (17 * 60 + 55)) <= 4 and abs(trip.sunset(chennai, "2027-06-21") - (18 * 60 + 38)) <= 4
    at = lambda n, la, lo: {"name": n, "latitude": la, "longitude": lo, "district": "Tiruchirappalli"}
    assert trip.same_sight(at("Srirangam", 10.863, 78.69), at("Ranganathaswamy Temple, Srirangam", 10.8625, 78.70))
    assert not trip.same_sight(at("Srirangam", 10.863, 78.69), at("Tiruchirappalli Rock Fort", 10.828, 78.697))


def test_real_hours_are_added_once_and_never_replace_yours(api):
    import facts
    k, p = next(iter(facts.DATA["hours"].items()))
    api.db.execute("UPDATE destinations SET wikidata=?,hours='',opening_info='' WHERE id=1", (k,)); api.db.execute("UPDATE destinations SET wikidata=?,hours='10:00-11:00' WHERE id=2", (list(facts.DATA["hours"])[1],)); api.db.commit()
    assert facts.load(api.db)[0] == 1 and facts.load(api.db)[0] == 0
    assert api.db.execute("SELECT hours FROM destinations WHERE id=1").fetchone()[0] == p["hours"] and api.db.execute("SELECT hours FROM destinations WHERE id=2").fetchone()[0] == "10:00-11:00"
    assert facts.say({"hours": "06:00-12:00,16:30-20:00", "closed": "1", "source": "X, Y"}) == "6 am – 12 pm, 4:30 pm – 8 pm. Closed on Tuesdays (X)"


def test_long_drive_stops_for_lunch():
    class W:
        ask, home = {"time": 300}, None
    walk = trip.Walk(W, "2027-01-08", 2); H = 60
    assert walk.on_road(0, 5 * H, 11 * H) == trip.MEAL and walk.on_road(1, trip.DAY + 9 * H, 8 * H) == trip.MEAL
    assert walk.on_road(0, 5 * H, 5 * H) == 0            # there by 10: lunch comes later
    assert walk.on_road(0, 21 * H, 9 * H) == 0           # a night drive
    walk.moves[0].append({"kind": "meal", "start": 0, "end": 0})
    assert walk.on_road(0, 5 * H, 11 * H) == 0           # one lunch a day


def test_a_district_you_asked_for_is_where_the_trip_is(ask, api):
    planned = 0
    for d in api.db.execute("SELECT DISTINCT district FROM destinations").fetchall():
        for t in ask(**{"from": "Chennai"}, to=d[0], days=3, budget=30000, by="own")["trips"][:1]:
            assert t["title"] == d[0]; planned += 1
    assert planned


# ---------- order and nearby ----------
def travel(w, walk):
    ids = [s["id"] for d in walk.days for s in d]; ends = [w.home, *(w.dests[i] for i in ids), w.home]
    return sum(w.leg(a, b)[1] for a, b in zip(ends, ends[1:]))


def world(api, **k):
    return trip.World(api.db, {"from": "Madurai", "to": "", "date": str(WEEKDAY), "time": 360, "days": 3, "budget": 30000, "crowd": "any", "by": "own", "people": 2, "room": 1700, "likes": [], "places": [], "skip": [], "pick": None, **k})


def test_tidy_puts_near_places_next_to_each_other(api):
    """Four places on a straight line north of the start, given in a zigzag, come back in one sweep."""
    w = world(api, days=2)
    for n, i in enumerate((1, 2, 3, 4)):
        w.dests[i].update(name=f"Spot {'abcd'[n]}", wikidata=f"T{i}", district="Madurai", category="Nature", hours="", closed_days="", latitude=9.92 + .35 * (n + 1), longitude=78.12, featured=0)
        w.fame[i] = .5
    zigzag, late = trip.follow(w, str(WEEKDAY), [[1, 4], [2, 3]])
    assert not late
    got = trip.tidy(w, zigzag, 1, [], set())
    ids = [s["id"] for d in got.days for s in d]
    assert sorted(ids) == [1, 2, 3, 4] and travel(w, got) < travel(w, zigzag) * .85 and trip.worth(w, got) > trip.worth(w, zigzag)
    assert ids in ([1, 2, 3, 4], [4, 3, 2, 1]) or travel(w, got) <= 2 * w.leg(w.home, w.dests[4])[1] * 1.1


def test_tidy_keeps_what_you_chose_and_ignores_the_budget(ask, api):
    r = ask(places=[1, 2], days=3, budget=30000)["trips"][0]
    assert {1, 2} <= {s["id"] for d in r["days"] for s in d["stops"]}
    order = lambda b: [[s["id"] for s in d["stops"]] for d in ask(places=[1, 2], days=3, budget=b)["trips"][0]["days"]]
    assert order(100) == order(90000)


def test_nearby_lists_other_places_with_distance_and_crowd(ask, api):
    t = ask(days=1)["trips"][0]
    trip_days = [{"date": d["date"], "stops": [s["id"] for s in d["stops"]]} for d in t["days"]]
    body = {"from": "Madurai", "to": "", "date": str(WEEKDAY), "time": "06:00", "days": 1, "budget": 9000, "crowd": "quiet", "by": "own", "people": 2}
    r = api.post("/api/planner/nearby", json={**body, "trip": trip_days})
    assert r.status_code == 200
    used = {s for d in trip_days for s in d["stops"]}
    for p in r.json["places"]:
        assert p["id"] not in used and p["km"] >= 0 and p["more"] >= 5 and p["crowd"]["level"] in ("low", "moderate", "high")
    assert [p["score"] for p in r.json["places"]] == sorted((p["score"] for p in r.json["places"]), reverse=True)
    assert api.post("/api/planner/nearby", json={**body, "trip": "x"}).status_code == 400


def test_wrong_positions_are_corrected_once_and_yours_are_kept(api):
    import facts
    (k, p), (k2, p2) = list(facts.DATA["positions"].items())[:2]
    api.db.execute("UPDATE destinations SET wikidata=?,latitude=?,longitude=? WHERE id=1", (k, *p["old"])); api.db.execute("UPDATE destinations SET wikidata=?,latitude=10.5,longitude=78.5 WHERE id=2", (k2,)); api.db.commit()
    assert facts.load(api.db)[2] == 1 and facts.load(api.db)[2] == 0
    assert tuple(api.db.execute("SELECT latitude,longitude FROM destinations WHERE id=1").fetchone()) == tuple(p["at"])
    assert tuple(api.db.execute("SELECT latitude,longitude FROM destinations WHERE id=2").fetchone()) == (10.5, 78.5)


@pytest.fixture()
def two_areas(api):
    """A, B and C in Chennai; D and E around Salem."""
    for i, area, lat, lon in ((1, "Chennai", 13.03, 80.27), (2, "Chennai", 13.08, 80.28), (3, "Chennai", 13.00, 80.20), (4, "Salem", 11.77, 78.21), (5, "Salem", 11.80, 77.80)):
        api.db.execute("UPDATE destinations SET district=?,latitude=?,longitude=? WHERE id=?", (area, lat, lon, i))
    api.db.commit()


def test_the_new_destination_beats_places_left_from_an_earlier_plan(ask, two_areas):
    """Chennai was asked for, but old places from around Salem were still in the address: the trip stayed at home."""
    for left in ({}, {"places": [4]}, {"places": [4, 5]}, {"pick": 4}, {"places": [5], "pick": 4}):
        for to in ("Chennai", "place:1"):
            t = ask(to=to, days=3, budget=30000, by="bus", **{"from": "Salem"}, **left)["trips"][0]
            assert t["title"] == "Chennai" and sum(s["district"] == "Chennai" for s in stops(t)) >= 2, (left, to, names(t))
            assert to == "Chennai" or 1 in [s["id"] for s in stops(t)]


def test_too_far_for_the_days_says_how_many_it_needs(ask, two_areas):
    """Never a trip to somewhere else, and the number of days it names must work."""
    far = {"to": "Chennai", "budget": 30000, "by": "bus", "from": "Coimbatore", "time": "14:00"}
    got = ask(days=1, **far)
    assert not got["trips"] and got["needs"] > 1
    assert ask(days=got["needs"], **far)["trips"][0]["title"] == "Chennai"
    if got["needs"] > 2:
        assert not ask(days=got["needs"] - 1, **far)["trips"]


def test_no_day_is_left_empty_when_there_is_something_to_see(ask, two_areas):
    t = ask(to="Chennai", days=2, budget=30000, by="own", **{"from": "Salem"})["trips"][0]
    assert all(d["stops"] for d in t["days"])

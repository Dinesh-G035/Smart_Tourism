"""The trip planner: from, to, date, time, days, budget and crowd go in, the best trips come out.

Every place is scored on what is really known about it, and the day is walked through minute by minute with real
road times. Nothing here is a visitor count. Where no forecast exists the crowd is a guess from the calendar and
from how well known the place is, and it is always sent as source "guess".
"""
import json
import math
import re
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

import numpy as np

import crowd
import db
import openmeteo

DATA = Path(__file__).parent / "data"
CITIES = crowd.CITIES
DAY = 24 * 60
START, LAST_STOP, HOME_BY = 8 * 60, 19 * 60 + 30, 23 * 60     # days begin at 8:00, visits end by 19:30, home by 23:00
MEAL, MAX_STOPS, MAX_DAYS = 45, 4, 7
STAY = {"Temples": 75, "Historical Places": 90, "Cultural Places": 90, "Hill Stations": 180, "Nature": 105, "Beaches": 105, "Wildlife": 180, "Festivals/Events": 120}
# used only when a place has no opening hours of its own; the screen then says "check hours"
USUAL_HOURS = {"Temples": "06:30-12:00,16:00-20:00", "Historical Places": "09:00-17:30", "Cultural Places": "09:30-17:30", "Wildlife": "08:00-17:00"}
OUTDOORS = "06:00-18:30"
# 0 to 1: how much a visitor wants to avoid people
CROWD = {"quiet": 1.6, "some": .7, "any": .1}
# prices per person unless said otherwise; sources in docs/TRIP_PLANNER.md
PRICE = {"bus_km": 1.0, "local_day": 100, "taxi_km": 14, "taxi_day": 500, "taxi_min_km": 250, "own_km": 7, "room": 1700, "food_day": 400}
SEATS = 4
FULL_DAY = 16 * 60 + 30                # keep adding stops until about here, so nobody pays for an empty afternoon
COMMON = {"temple", "kovil", "church", "museum", "beach", "falls", "waterfalls", "sanctuary", "national", "government", "swamy", "perumal", "murugan", "amman", "mariamman", "shiva", "palace", "monuments"}
SAME_KM = .8                          # closer than this it is part of the stop before
STAR = .9
TIRED = (1, 1, .7, .5)                # the third and fourth stop of a day add less
FAR = {1: 180, 2: 330, 3: 480}       # longest journey each way, in minutes, when the app chooses where to go
TIDY = 12                            # how many trips are worked out in full
BETWEEN = .4                         # what an hour on the road between two stops takes off a trip
DETOUR = 40                          # a place is on the way when it adds at most about this many minutes
HOP = 100                            # longest journey between two stops, in minutes


# ---------- what is known ----------
@lru_cache(1)
def roads():
    """Road km and minutes by car between places and cities (OpenStreetMap). Missing pairs are NaN."""
    f = DATA / "roads.npz"
    if not f.exists():
        return {}, None, None
    z = np.load(f)
    clean = lambda a: np.where(a == 65535, np.nan, a.astype("float32"))
    return {k: n for n, k in enumerate(z["keys"].tolist())}, clean(z["km10"]) / 10, clean(z["minutes"])


@lru_cache(1)
def interest_data():
    f = DATA / "interest.json"
    return json.loads(f.read_text(encoding="utf-8"))["views"] if f.exists() else {}


@lru_cache(1)
def climate_data():
    f = DATA / "climate.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"spots": [], "height": {}}


def key(p):
    return p.get("road") or p["wikidata"] or p["name"]


def leg(a, b, by):
    """(km, minutes) by road. A bus is slower than a car and has to be waited for."""
    at, km, mins = roads()
    i, j = at.get(key(a)), at.get(key(b))
    d = t = math.nan
    if i is not None and j is not None:
        d, t = float(km[i, j]), float(mins[i, j])
    if math.isnan(d):                                  # a place added later, or a pair too far apart to be in the table
        d = crowd.km(a, b)                             # both numbers are the middle of the 230,000 pairs we do have
        d, t = d * 1.25, d * 1.25 / (55 if d < 20 else 62 if d < 50 else 70) * 60
    return d, round(t * 1.4 + 20 if by == "bus" else t * 1.2 + 5)


def interest(p):
    """0 to 1: how much people look the place up on Wikipedia."""
    v = interest_data().get(p["wikidata"] or p["name"]) or 0
    return min(max((math.log10(v + 10) - 2.5) / 3, 0), 1)


def height(p):
    """Metres above the sea. Hills are much cooler than the plains beside them."""
    return climate_data()["height"].get(p["wikidata"] or p["name"])


def normals(p):
    """Usual weather by month at the closest measured spot of similar height."""
    spots, h = climate_data()["spots"], height(p)
    away = lambda s: crowd.km(p, {"latitude": s[0], "longitude": s[1]}) + (abs(s[2] - h) * .2 if h is not None else 0)
    return min(spots, key=away) if spots else None


def pressure(day, district, events):
    """(0 to 1, reason): how busy a day usually is for travel. Weekends, holidays and festivals."""
    d = date.fromisoformat(day)
    n = {4: .4, 5: .7, 6: .75}.get(d.weekday(), .25)
    why = {5: "Saturday", 6: "Sunday"}.get(d.weekday(), "")
    for e in events.get(day, ()):
        if e["district"] and e["district"] != district:
            continue
        if e["kind"] == "school":
            n, why = min(n + .15, 1), why or "School holidays"
    big = [e for e in events.get(day, ()) if e["kind"] != "school" and e["district"] in (None, district)]
    return (max(n, .9), big[0]["name"]) if big else (n, why)


class World:
    """One request's view of the places, the calendar and the forecasts."""

    def __init__(self, con, ask):
        self.ask, self.by = ask, ask["by"]
        self.dests, fc = crowd.forecasts(con)
        self.fc = {(i, x["date"]): x for i, v in fc.items() for x in v}
        self.bad = crowd.blocked(con)
        self.week = {r["destination_id"]: json.loads(r["week"]) for r in db.rows(con, "SELECT destination_id,week FROM busy_venues WHERE week IS NOT NULL")}
        self.events = {}
        for e in db.rows(con, "SELECT date,name,kind,district FROM calendar_events WHERE date>=?", (str(date.today() - timedelta(days=1)),)):
            self.events.setdefault(e["date"], []).append(e)
        c = CITIES.get(ask["from"])
        self.home = c and {"latitude": c[0], "longitude": c[1], "road": "@" + ask["from"], "name": ask["from"], "wikidata": ""}
        self.fame = {i: interest(d) for i, d in self.dests.items()}
        self._legs, self._days, self._busy, self._usual = {}, {}, {}, {}

    def leg(self, a, b):
        if not a or not b:
            return 0, 0
        k = (a["name"], a["latitude"], b["name"], b["latitude"])
        got = self._legs.get(k)
        if got is None:
            got = self._legs[k] = leg(a, b, self.by)
        return got

    def day(self, start, n):
        got = self._days.get((start, n))
        if got is None:
            got = self._days[start, n] = str(date.fromisoformat(start) + timedelta(days=n))
        return got

    def pressure(self, day, district):
        got = self._busy.get((day, district))
        if got is None:
            got = self._busy[day, district] = pressure(day, district, self.events)
        return got

    def normals(self, i):
        if i not in self._usual:
            self._usual[i] = normals(self.dests[i])
        return self._usual[i]

    def crowd(self, i, day, minute):
        """{share 0 to 1, level, source, why}. The forecast first, then what is usual at this hour, then a guess."""
        f = self.fc.get((i, day))
        if f and f["level"]:
            return {"share": min(f["occupancy"], 1.2), "level": f["level"], "source": "forecast", "why": "", "is_sample": f["is_sample"]}
        d = self.dests[i]
        p, why = self.pressure(day, d["district"])
        share, source = .45 * self.fame[i] + p * (.22 + .33 * self.fame[i]), "guess"      # a famous place is never empty, a busy day fills every place
        if i in self.week:
            wd, h = date.fromisoformat(day).weekday(), minute // 60
            row = self.week[i][(wd - 1) % 7 if h < 6 else wd]           # BestTime days start at 6 am
            here = [row[(h + k - 6) % 24] for k in (0, 1)]
            share, source = .5 * share + .5 * max(here) / 100, "hours"
        return {"share": share, "level": level(share), "source": source, "why": why}


def sunset(p, day):
    """Minutes after midnight, Indian time. Worked out from the sun's position, right to a few minutes."""
    n = date.fromisoformat(day).timetuple().tm_yday
    b = 2 * math.pi * (n - 81) / 364
    clock_off = 9.87 * math.sin(2 * b) - 7.53 * math.cos(b) - 1.5 * math.sin(b)              # the sun runs fast or slow through the year
    tilt, lat = math.radians(23.44) * math.sin(b), math.radians(p["latitude"])
    half = math.degrees(math.acos((math.sin(math.radians(-.833)) - math.sin(lat) * math.sin(tilt)) / (math.cos(lat) * math.cos(tilt)))) * 4
    return round(12 * 60 - clock_off + 4 * (82.5 - p["longitude"]) + half)


def words(name):
    return {x for x in re.findall(r"[a-z]{5,}", name.lower())} - COMMON


def same_sight(a, b):
    """The same thing twice: next door, or a town and the temple it is named after."""
    d = crowd.km(a, b)
    return d < SAME_KM or d < 2.5 and bool((words(a["name"]) & words(b["name"])) - words(a["district"]))


# ---------- one visit ----------
@lru_cache(512)
def windows(hours):
    return crowd.windows({"hours": hours})


def opening(d):
    return windows(d["hours"] or USUAL_HOURS.get(d["category"], OUTDOORS))


def slot(d, t):
    """The first minute of the day at or after t when a whole visit fits. None if there is none."""
    stay = STAY[d["category"]]
    return next((max(t, a) for a, b in opening(d) if max(t, a) + stay <= min(b, LAST_STOP + 30)), None)


def appeal(w, i, start, seen):
    """How much one visit offers this traveller, whatever the crowd."""
    d = w.dests[i]
    g = .15 + 1.1 * w.fame[i] + (.15 if d["featured"] else 0)
    if d["district"] == w.ask["to"]:
        g += .2                                       # where the traveller asked to go counts more than a stop on the way
    if w.ask["likes"]:
        g += .9 if d["category"] in w.ask["likes"] else .2 if crowd.RELATED[d["category"]] & set(w.ask["likes"]) else -.3
    elif d["category"] in seen:
        g -= .15 * seen.count(d["category"])              # some variety
    if d["category"] == "Beaches":
        g += .1 if start >= 15 * 60 or start <= 9 * 60 else -.2      # not in the midday sun
    return g


def gain(w, i, day, start, seen):
    """How good one visit is on that day and hour. Higher is better."""
    return appeal(w, i, start, seen) - CROWD[w.ask["crowd"]] * (w.crowd(i, day, start)["share"] - .12)      # .12: about the calmest a place gets


class Walk:
    """Moves through the trip minute by minute. Used to choose stops, and to lay out stops already chosen."""

    def __init__(self, w, start, days):
        self.w, self.start, self.n = w, start, days
        self.t, self.here = w.ask["time"], w.home       # minutes since midnight of the first day
        self.days = [[] for _ in range(days)]
        self.moves, self.first = [[] for _ in range(days)], None

    def options(self, i, n, strict=True):
        """The visit to place i on day n: (leave, arrive, start, end, km, minutes), or None when it cannot work."""
        w, d = self.w, self.w.dests[i]
        km, mins = w.leg(self.here, d) if self.here else (0, 0)
        leave = max(self.t, n * DAY + START) if self.days_done() else self.t
        arrive = leave + mins + self.on_road(n, leave, mins)
        stay = STAY[d["category"]]
        if arrive == leave + mins and self.lunch(n, arrive, stay):
            arrive += MEAL
        if arrive >= (n + 1) * DAY:
            return None
        ready = max(arrive - n * DAY, START)
        s = slot(d, ready)
        if s is None or crowd.closed_on(d, w.day(self.start, n)):
            return None
        if d["category"] == "Beaches":                   # wait a little when that means seeing the sun go down
            glow = sunset(d, w.day(self.start, n)) - stay + 20
            if 0 < glow - s <= 75 and any(a <= glow and glow + stay <= b for a, b in opening(d)):
                s = glow
        end = n * DAY + s + stay
        if strict and w.home and end + (back := w.leg(d, w.home)[1]) + self.on_road(n, end, back) > (self.n - 1) * DAY + HOME_BY:
            return None
        return leave, arrive, n * DAY + s, end, km, mins

    def days_done(self):
        return self.first is not None

    def on_road(self, n, leave, mins):
        """Minutes for lunch on the way, when a long drive takes up the whole of lunch time."""
        a, b = leave - n * DAY, leave - n * DAY + mins
        return MEAL if 0 <= a <= 13 * 60 and 14 * 60 + 30 < b < DAY and not any(m["kind"] == "meal" or m.get("lunch") for m in self.moves[n]) else 0

    def lunch(self, n, t, stay=0):
        """Is it time to eat before the next visit? Also when the visit would run past two."""
        t -= n * DAY
        return (12 * 60 <= t <= 15 * 60 + 30 or 11 * 60 + 30 <= t < 12 * 60 and t + stay > 14 * 60) and not any(m["kind"] == "meal" or m.get("lunch") for m in self.moves[n])

    def eat(self, n):
        """Lunch after the last stop of a day, when there was no time for it before."""
        if self.days[n] and self.days[n][-1]["end"] is not None and self.lunch(n, n * DAY + self.days[n][-1]["end"]):
            a = self.days[n][-1]["end"]
            self.moves[n].append({"kind": "meal", "start": a, "end": a + MEAL}); self.t = max(self.t, n * DAY + a + MEAL)

    def pause(self, n, a, b):
        """A long wait before a place opens: lunch if nobody has eaten yet, and the rest is free time."""
        noon = max(a, 12 * 60 + 30 if a < 11 * 60 + 45 else 12 * 60)
        eat = noon <= 15 * 60 + 30 and noon + MEAL <= b and not any(m["kind"] == "meal" or m.get("lunch") for m in self.moves[n])
        for x, y in ([(a, noon), (noon + MEAL, b)] if eat else [(a, b)]):
            if y - x >= 45:
                self.moves[n].append({"kind": "free", "start": x, "end": y})
        if eat:
            self.moves[n].append({"kind": "meal", "start": noon, "end": noon + MEAL})
            self.moves[n].sort(key=lambda m: m["start"])

    def add(self, i, n, v):
        leave, arrive, s, end, km, mins = v
        if self.here:
            rest = self.on_road(n, leave, mins)
            a = {"kind": "travel", "start": leave, "end": leave + mins + rest, "km": round(km), "to": i, **({"lunch": rest} if rest else {})}
            for k in range(self.n):                      # a night journey is drawn on both days
                lo, hi = max(a["start"], k * DAY), min(a["end"], (k + 1) * DAY)
                if hi > lo:
                    self.moves[k].append({**a, "start": lo - k * DAY, "end": hi - k * DAY})
            if arrive > a["end"] + 1:
                self.moves[n].append({"kind": "meal", "start": a["end"] - n * DAY, "end": arrive - n * DAY})
        if self.first is not None:
            self.pause(n, arrive - n * DAY, s - n * DAY)
        self.first = self.first if self.first is not None else arrive
        self.days[n].append({"id": i, "start": s - n * DAY, "end": end - n * DAY})
        self.t, self.here = end, self.w.dests[i]


def choose(w, start, days, seed, pool, must):
    """Fill the days greedily: always the best next stop for the time it takes to get there."""
    walk, left, seen, quiet = Walk(w, start, days), [i for i in pool if i not in w.ask["skip"]], [], w.ask["crowd"] == "quiet"
    for n in range(days):
        while len(walk.days[n]) < MAX_STOPS:
            best, early = None, walk.t - n * DAY < FULL_DAY - 60
            # an empty day is worse than a longer drive or one more temple, so the limits give way for the first stop of a day
            for i, hop in [(i, HOP) for i in left] + [(i, 240) for i in left]:
                if hop > HOP and (best or walk.days[n]):
                    break
                v = walk.options(i, n)
                if not v:
                    continue
                leave, arrive, s, end, km, mins = v
                if i not in must and (walk.days_done() and mins > hop or any(same_sight(w.dests[i], w.dests[x["id"]]) for d in walk.days for x in d)):
                    continue
                waste = (s - leave) if walk.days_done() else 0
                if appeal(w, i, s - n * DAY, seen) < (-9 if hop > HOP else 0 if early or not walk.days[n] else .35) and i not in must and i != seed:      # better a modest stop than an empty day
                    continue
                if quiet and i not in must and i != seed and walk.days[n] and w.crowd(i, w.day(start, n), s - n * DAY)["level"] == "high":
                    continue                                    # rather a calmer place, or a break, than a crowd
                g = gain(w, i, w.day(start, n), s - n * DAY, seen)
                g += 10 * (i in must) + 3 * (i == seed or i in w.ask["places"][:1]) - waste / 60 * .3
                if best is None or g > best[0]:
                    best = (g, i, v)
            if not best or (best[0] < .1 and not early and len(walk.days[n]) >= 2):
                break
            walk.add(best[1], n, best[2]); left.remove(best[1]); seen.append(w.dests[best[1]]["category"])
        walk.eat(n)
    return walk


def on_the_way(w, seed, most=14):
    """Well known places a short detour off the road from home to where the trip is centred."""
    if not w.home:
        return []
    c = w.dests[seed]; straight = w.leg(w.home, c)[1]
    if straight < 120:
        return []
    out = []
    for i, d in w.dests.items():
        if i in w.bad or w.fame[i] < .3 or crowd.km(w.home, d) < 25 or crowd.km(w.home, d) + crowd.km(d, c) > 1.25 * crowd.km(w.home, c):
            continue
        a, b = w.leg(w.home, d)[1], w.leg(d, c)[1]
        if a + b - straight <= DETOUR + (20 if w.by == "bus" else 5):          # stopping once more also means one more wait
            out.append(i)
    return sorted(out, key=lambda i: -appeal(w, i, 10 * 60, []))[:most]


def tidy(w, walk, seed, pool, must):
    """Put a whole trip in a sensible order. choose() picks one stop after another and never looks back, so here
    stops are moved, exchanged and turned round across all days, and a stop may be replaced by a better one that is
    closer or on the way. A change is kept only when the trip gets better: less road, calmer hours, better places."""
    lists = [[s["id"] for s in d] for d in walk.days]
    flat = [i for d in lists for i in d]
    if len(flat) < 2:
        return walk
    keep, area, quiet = must | {seed}, face(w, flat)[0], w.ask["crowd"] == "quiet"
    full = lambda x: [n for n, d in enumerate(x) if d]
    days_used = len(full(lists))
    inside = lambda ids: sum(w.dests[i]["district"] == w.ask["to"] for i in ids)
    core = min(inside(flat), len(flat) // 2)                        # going to Chennai stays mostly Chennai

    def road(x):
        ids = [i for d in x for i in d]; ends = [w.home, *(w.dests[i] for i in ids), w.home]
        return sum(w.leg(a, b)[1] for a, b in zip(ends, ends[1:]) if a and b)

    def packed(wk):
        return sum(1 for n, d in enumerate(wk.days) for s in d if w.crowd(s["id"], w.day(wk.start, n), s["start"])["level"] == "high" and s["id"] not in keep)

    def score(x):
        wk, late = follow(w, walk.start, x, strict=True)
        return (None, -99) if late else (wk, worth(w, wk, money=False))

    def changes(x):
        where = [(n, k) for n, d in enumerate(x) for k in range(len(d))]
        copy = lambda: [list(d) for d in x]
        for n, k in where:                                          # move one stop
            for m in range(len(x)):
                for j in range(len(x[m]) + 1):
                    if m == n and j in (k, k + 1) or m != n and len(x[m]) >= MAX_STOPS:
                        continue
                    y = copy(); i = y[n].pop(k); y[m].insert(j - (m == n and j > k), i); yield y
        for a in range(len(where)):
            for b in range(a + 1, len(where)):
                (n, k), (m, j) = where[a], where[b]
                y = copy(); y[n][k], y[m][j] = y[m][j], y[n][k]; yield y        # exchange two
                if b - a > 1:                                       # turn a stretch round
                    ids = [i for d in x for i in d]; ids[a:b + 1] = reversed(ids[a:b + 1])
                    it = iter(ids); yield [[next(it) for _ in d] for d in x]
        for a in range(len(x)):                                     # exchange two whole days
            for b in range(a + 1, len(x)):
                y = copy(); y[a], y[b] = y[b], y[a]; yield y
                y = copy(); y.insert(b, y.pop(a)); yield y

    def newcomers(x):
        used = [i for d in x for i in d]
        for i in pool:
            if i in used or i in w.ask["skip"]:
                continue
            clash = [u for u in used if same_sight(w.dests[i], w.dests[u])]
            for n, d in enumerate(x):
                for k in range(len(d) + 1):
                    if not clash and len(d) < MAX_STOPS:
                        y = [list(e) for e in x]; y[n].insert(k, i); yield y
                    if k < len(d) and d[k] not in keep and clash in ([], [d[k]]):
                        y = [list(e) for e in x]; y[n][k] = i; yield y

    now, best = score(lists)
    if now is None:                                                 # should not happen: the trip was laid out by the same rules
        return walk
    start, crush = lists, packed(now)
    fun = {i: appeal(w, i, 10 * 60, []) for i in pool}
    for turn in range(80):
        better = None
        had = {i for d in lists for i in d}
        for source, most in ((changes, 70), (newcomers, 110)):
            # the likely ones first: short on the road, with a place worth seeing, and no day left empty
            rank = lambda y: road(y) / 60 * .35 - sum(fun.get(i, 0) for d in y for i in d if i not in had) - 1.2 * len(full(y))
            tries = sorted(((rank(y), n, y) for n, y in enumerate(source(lists))), key=lambda t: t[:2])
            for _, _, y in tries[:most]:
                ids = [i for d in y for i in d]
                if face(w, ids)[0] != area or len(full(y)) < days_used or inside(ids) < core:
                    continue
                wk, v = score(y)
                if wk and v > best + .02 and (not quiet or packed(wk) <= crush):
                    better, best = (wk, y), v
            if better:
                break
        if not better:
            break
        now, lists = better; crush = min(crush, packed(now))
    return now


def follow(w, start, lists, strict=False):
    """Lay out stops that are already decided, such as a saved trip."""
    walk = Walk(w, start, len(lists)); late = set()
    for n, ids in enumerate(lists):
        for i in ids:
            v = walk.options(i, n, strict=strict)
            if v:
                walk.add(i, n, v)
            else:
                late.add(i); walk.days[n].append({"id": i, "start": None, "end": None})
        walk.eat(n)
    return walk, late


# ---------- cost ----------
def cost(w, walk, by, home_km):
    a, people = w.ask, w.ask["people"]
    ids = [s["id"] for d in walk.days for s in d]
    km = sum(m["km"] for m in unique_moves(walk)) + home_km
    n = walk.n
    nights = sum(1 for k in range(n - 1) if not (walk.first is None or walk.first >= (k + 1) * DAY + 4 * 60))
    if by == "bus":
        travel = km * PRICE["bus_km"] + n * PRICE["local_day"]
    else:
        cars = math.ceil(people / SEATS)
        each = max(km, n * PRICE["taxi_min_km"]) * PRICE["taxi_km"] + n * PRICE["taxi_day"] if by == "taxi" else km * PRICE["own_km"]
        travel = cars * each / people
    stay = nights * a["room"] * math.ceil(people / 2) / people
    food, entry = n * PRICE["food_day"], sum(w.dests[i]["entry_cost"] or 0 for i in ids)
    parts = {"travel": travel, "stay": stay, "food": food, "entry": entry}
    parts = {k: int(round(v / 10) * 10) for k, v in parts.items()}
    return {**parts, "total": sum(parts.values()), "nights": nights, "km": round(km),
            "entry_unknown": sum(1 for i in ids if not w.dests[i]["entry_cost"] and not w.dests[i]["entry_fee"])}


def unique_moves(walk):
    """Each journey to a stop once, even when midnight cuts it in two."""
    seen = set()
    for d in walk.moves:
        for m in d:
            if m["kind"] == "travel" and m["to"] is not None and m["to"] not in seen:      # the way home is added by cost()
                seen.add(m["to"]); yield m


# ---------- the whole trip ----------
def spot_of(p):
    return {"latitude": p["latitude"], "longitude": p["longitude"], "elevation": height(p)}


def weather(w, spots, start):
    """One place per day. The forecast where there is one, otherwise what is usual in that month."""
    out = []
    for n, p in enumerate(spots):
        live, usual = openmeteo.ahead(spot_of(p)), normals(p)
        day = w.day(start, n); m = int(day[5:7]) - 1
        if day in live:
            out.append({"tmax": live[day][0], "rain": live[day][1], "source": "forecast"})
        else:
            out.append({"tmax": round(usual[4][m]), "rain": usual[5][m], "source": "usual"} if usual else None)
    return out


def finish(w, walk, late=()):
    """Turn a walk into what the screen needs: stops, journeys, cost, crowd, weather and rule checks."""
    start, n = walk.start, walk.n
    ids = [s["id"] for d in walk.days for s in d]
    last = w.dests[ids[-1]]
    home_km, home_min = w.leg(last, w.home) if w.home else (0, 0)
    back = None
    if w.home:
        # leave straight after the last visit, or the next morning if days are left over
        leave = walk.t if walk.t >= (n - 1) * DAY else (n - 1) * DAY + START
        k = n - 1; rest = walk.on_road(k, leave, home_min)
        back = {"start": leave, "end": leave + home_min + rest}
        walk.moves[k].append({"kind": "travel", "start": leave - k * DAY, "end": min(back["end"] - k * DAY, DAY), "km": round(home_km), "to": None, **({"lunch": rest} if rest else {})})
    days, levels = [], []
    spots, here = [], ids[0]
    for d in walk.days:
        here = d[0]["id"] if d else here
        spots.append(w.dests[here])
    wx = weather(w, spots, start)
    for k, stops in enumerate(walk.days):
        day = w.day(start, k); p, why = pressure(day, last["district"], w.events)
        got = []
        for s in stops:
            d = w.dests[s["id"]]; c = w.crowd(s["id"], day, s["start"] if s["start"] is not None else 11 * 60)
            f = w.fc.get((s["id"], day))
            problem = "Safety alert" if s["id"] in w.bad else "Closed" if crowd.closed_on(d, day) else "Not enough time" if s["id"] in late else "Crowded" if c["source"] == "forecast" and c["level"] == "high" else ""
            levels.append(c["share"])
            got.append({"id": s["id"], "name": d["name"], "image": d["image"], "category": d["category"], "district": d["district"], "opening": d["opening_info"], "hours_known": bool(d["hours"]),
                        "start": s["start"], "end": s["end"], "arrive": clock(s["start"]), "crowd": c, "forecast": f, "problem": problem, "entry": d["entry_cost"] or 0, "latitude": d["latitude"], "longitude": d["longitude"]})
            if d["category"] == "Beaches" and s["end"] is not None and s["start"] < (dusk := sunset(d, day)) <= s["end"] + 10:
                got[-1]["sunset"] = dusk
        days.append({"date": day, "busy": round(p, 2), "why": why, "weather": wx[k], "stops": got, "moves": walk.moves[k]})
    prices = {by: cost(w, walk, by, home_km) for by in ("bus", "taxi", "own")}
    share = sum(levels) / len(levels)
    first = w.leg(w.home, w.dests[ids[0]]) if w.home else (0, 0)
    area, top = face(w, ids)
    stops = [s for d in days for s in d["stops"]]
    return {"title": area, "cover": top, "from": w.ask["from"], "start": start, "days": days, "km": prices[w.by]["km"],
            "journey": {"minutes": round(first[1]), "km": round(first[0]), "back": round(home_min), "home": clock(back["end"] % DAY) if back else ""},
            "cost": prices[w.by], "prices": prices, "by": w.by, "people": w.ask["people"], "room": w.ask["room"], "budget": w.ask["budget"],
            "crowd": {"share": round(share, 2), "level": level(share), "source": "forecast" if all(s["crowd"]["source"] == "forecast" for s in stops) else "guess"},
            "checks": {"budget": prices[w.by]["total"] <= w.ask["budget"], "crowd": not any(s["problem"] == "Crowded" for s in stops), "safety": not any(s["problem"] == "Safety alert" for s in stops),
                       "hours": not any(s["problem"] in ("Closed", "Not enough time") for s in stops)}}


def clock(m):
    return "" if m is None else f"{int(m) // 60 % 24:02d}:{int(m) % 60:02d}"


def worth(w, walk, money=True):
    """One number to compare trips: good stops, minus a long journey, bad weather and going over budget."""
    ids = [s["id"] for d in walk.days for s in d]
    if not ids:
        return -99
    seen, total, star = [], 0, 0
    for n, d in enumerate(walk.days):
        for s, part in zip(d, TIRED):
            star = max(star, appeal(w, s["id"], s["start"], []))
            total += part * gain(w, s["id"], w.day(walk.start, n), s["start"], seen); seen.append(w.dests[s["id"]]["category"])
        if not d:
            total -= 1.2                                        # an empty day
        elif n < walk.n - 1:
            total -= max(0, FULL_DAY - d[-1]["end"]) / 60 * .2  # an afternoon with nothing to do
    if walk.first and 30 <= walk.first % DAY < 4 * 60 + 30:
        total -= 1.5                                            # nobody wants to arrive at three in the morning
    total += STAR * star                                        # a trip is remembered for its best place
    home_km, home_min = w.leg(w.dests[ids[-1]], w.home) if w.home else (0, 0)
    out = w.leg(w.home, w.dests[ids[0]])[1] if w.home else 0
    total -= (out + home_min) / 60 * .24
    if w.home and walk.n > 1 and sum(crowd.km(w.home, w.dests[i]) < 25 for i in ids) * 2 >= len(ids):
        total -= 1.5                                            # people with days to spare want to leave their own city
    u = w.normals(ids[0])
    if u:
        m = int(walk.start[5:7]) - 1
        total -= walk.n * (u[5][m] / 100 * .8 + max(0, u[4][m] - 33) * .08)
    total -= sum(w.leg(w.dests[a], w.dests[b])[1] for a, b in zip(ids, ids[1:])) / 60 * BETWEEN
    total -= sum(m["end"] - m["start"] for d in walk.moves for m in d if m["kind"] == "free") / 60 * .25        # waiting for a gate to open
    if not money:                                               # the order of the stops must not depend on the budget
        return total
    over = cost(w, walk, w.by, home_km)["total"] - w.ask["budget"]
    return total - (2 + over / 1000 if over > 0 else 0)


def dates(w, trip, lists):
    """The same trip started on nearby days: how busy those days are, and rain. The calmest dry start is marked."""
    first = max(date.today(), date.fromisoformat(trip["start"]) - timedelta(days=3))
    area, out = w.dests[next(i for d in lists for i in d)], []
    for k in range(14):
        day = str(first + timedelta(days=k))
        span = [pressure(w.day(day, n), area["district"], w.events) for n in range(len(lists))]
        rain = [x["rain"] for x in weather(w, [area] * len(lists), day) if x]
        busy, wet = sum(p for p, _ in span) / len(span), max(rain) if rain else None
        out.append({"date": day, "busy": round(busy, 2), "why": next((y for p, y in sorted(span, key=lambda x: -x[0]) if y), ""), "rain": wet, "score": busy + (wet or 0) / 100 * .5})
    best = min(out, key=lambda x: x["score"])
    mine = next((x for x in out if x["date"] == trip["start"]), None)
    better = mine is None or mine["score"] - best["score"] > .08
    for x in out:
        x["best"] = x is best and better
        x["level"] = "low" if x["busy"] < .4 else "moderate" if x["busy"] < .62 else "high"
        del x["score"]
    return out


def months(spot):
    u = normals(spot)
    return [{"tmax": t, "rain": r, "good": t <= 33 and r <= 30} for t, r in zip(u[4], u[5])] if u else []


def seeds_for(w):
    """Where the trip could be centred, and which places it may use."""
    a = w.ask
    usable = [i for i, d in w.dests.items() if i not in w.bad and i not in a["skip"] and (d["category"] != "Festivals/Events" or i in a["places"])]
    rank = sorted(usable, key=lambda i: -(w.fame[i] + .15 * w.dests[i]["featured"] + (.8 if w.dests[i]["category"] in a["likes"] else 0)))
    if a["to"].startswith("place:"):                            # where to go always decides, never places left from an earlier plan
        i = int(a["to"][6:])
        return [i if i in usable else None], usable
    if a["to"]:
        there = [i for i in rank if w.dests[i]["district"] == a["to"]]
        return list(dict.fromkeys([*(i for i in a["places"] if i in there), *there]))[:8], usable
    if a["places"]:
        return [next((i for i in a["places"] if i in usable), None)], usable
    far = FAR.get(a["days"], 660)
    night = a["time"] >= 19 * 60                                # leaving in the evening: travel while asleep
    near = 25 if a["days"] > 1 else 10                          # a trip leaves town
    return [i for i in rank if near <= crowd.km(w.home, w.dests[i]) and w.leg(w.home, w.dests[i])[1] <= far + 180 * night][:45], usable


def search(w, quick=False):
    """Every trip worth comparing: [(worth, walk, the place it was built around)], best first. `quick` only finds out if there is one."""
    ask = w.ask
    seeds, usable = seeds_for(w)
    if ask.get("pick") in usable and ask["pick"] not in seeds and not ask["places"] and not ask["to"]:
        seeds = [ask["pick"], *seeds]
    chosen, must = set(ask["places"]) & set(usable), set()
    if ask["to"].startswith("place:"):
        must |= {int(ask["to"][6:])} & set(usable)
    found = []
    for seed in seeds:
        if seed is None:
            continue
        c, reach = w.dests[seed], 35 + 20 * min(ask["days"], 4)
        near = [i for i in usable if crowd.km(c, w.dests[i]) <= reach]
        if ask["to"] and w.home and crowd.km(w.home, c) > 40:            # going somewhere: do not fill the trip with places at home
            near = [i for i in near if crowd.km(w.home, w.dests[i]) > 25]
        near = sorted(near, key=lambda i: -(w.fame[i] + (.4 if w.dests[i]["category"] in ask["likes"] else 0) - crowd.km(c, w.dests[i]) / 200))[:26]
        way = on_the_way(w, seed) if chosen and ask["to"] else []
        mine = must | {i for i in chosen if not ask["to"] or crowd.km(c, w.dests[i]) <= reach + 30 or i in way}       # not one from another part of the state
        walk = choose(w, ask["date"], ask["days"], seed, list(dict.fromkeys([seed, *mine, *near])), mine)
        if any(walk.days):
            found.append((worth(w, walk), walk, seed, near, mine))
    if ask["to"]:                                                   # a trip that misses what was asked for is no answer: say how many days it needs
        ids = lambda x: [s["id"] for d in x[1].days for s in d]
        found = [x for x in found if (must <= set(ids(x)) if must else face(w, ids(x))[0] == ask["to"])]
    if not found and chosen and ask["to"]:                           # the added places left no time for the place asked for
        w.ask = {**ask, "places": []}
        return search(w, quick)
    if quick:
        return found, seeds
    found.sort(key=lambda x: (x[2] != ask.get("pick"), -x[0]))       # the trip the traveller chose stays first
    best, areas = [], {}
    for _, walk, seed, near, mine in found:                                 # put the promising ones in order, at most two for each area
        area = face(w, [s["id"] for d in walk.days for s in d])[0]
        if len(best) >= TIDY or areas.get(area, 0) >= (TIDY if ask["to"] else 2):
            continue
        areas[area] = areas.get(area, 0) + 1
        walk = tidy(w, walk, seed, list(dict.fromkeys([*near, *on_the_way(w, seed)])), mine)
        best.append((worth(w, walk), walk, seed))
    found = sorted(best, key=lambda x: (x[2] != ask.get("pick"), -x[0]))
    return found, seeds


def days_needed(w, seeds):
    """Nothing fits: how many days it would take. None when more days do not help."""
    a = w.ask
    if a["days"] < MAX_DAYS and seeds and seeds[0] is not None:
        try:
            for n in range(a["days"] + 1, MAX_DAYS + 1):
                w.ask = {**a, "days": n}
                if search(w, quick=True)[0]:                         # the same search as the trip itself, so the number is one that works
                    return n
        finally:
            w.ask = a


def alerted(w):
    to = w.ask["to"]
    return to.startswith("place:") and int(to[6:]) in w.bad


def around(con, ask, limit=7):
    """A quick look at where these answers could lead: one trip per area with its journey and price. The budget is
    left out on purpose, so the screen can move the budget without asking again."""
    w = World(con, {**ask, "budget": 10 ** 9})
    found, seeds = search(w)
    out = []
    for score, walk, seed in found:
        ids = [s["id"] for d in walk.days for s in d]
        area, top = face(w, ids)
        if any(area == o["title"] or len(set(ids) & {s["id"] for s in o["stops"]}) > .34 * min(len(ids), len(o["stops"])) for o in out):
            continue
        km, mins = w.leg(w.home, w.dests[ids[0]]) if w.home else (0, 0)
        levels = [w.crowd(s["id"], w.day(walk.start, n), s["start"])["share"] for n, d in enumerate(walk.days) for s in d]
        share = sum(levels) / len(levels)
        price = cost(w, walk, w.by, w.leg(w.dests[ids[-1]], w.home)[0] if w.home else 0)
        out.append({"seed": seed, "title": area, "cover": top, "minutes": round(mins), "km": round(km), "price": price["total"], "level": level(share),
                    "latitude": w.dests[top]["latitude"], "longitude": w.dests[top]["longitude"],
                    "stops": [{k: w.dests[i][k] for k in ("id", "name", "image", "category")} for i in ids]})
        if len(out) == limit:
            break
    return {"options": out, "needs": None if out else days_needed(w, seeds), "alert": alerted(w)}


def face(w, ids):
    """(district, place) that stand for a trip. The photo always comes from the district in the title."""
    areas = [w.dests[i]["district"] for i in ids]
    area = w.ask["to"] if w.ask["to"] in areas else max(dict.fromkeys(areas), key=areas.count)      # where the traveller asked to go names the trip
    return area, max((i for i in ids if w.dests[i]["district"] == area), key=lambda i: (w.dests[i]["featured"], w.fame[i]))


def level(share):
    return "high" if share >= .62 else "moderate" if share >= .38 else "low"


def suggest(con, ask, limit=4):
    """The best trips for these answers, best first. `needs` says how many days are missing when nothing fits."""
    w = World(con, ask)
    found, seeds = search(w)
    kept = []
    for _, walk, seed in found:                                       # the others must be real alternatives
        order = [s["id"] for d in walk.days for s in d]
        ids, area = set(order), face(w, order)[0]
        if all(len(ids & k) <= .34 * min(len(ids), len(k)) for _, k, *_ in kept) and (ask["to"] or area not in [x[3] for x in kept]):
            kept.append((walk, ids, seed, area))
        if len(kept) == limit:
            break
    trips = []
    openmeteo.warm([spot_of(w.dests[d[0]["id"]]) for walk, *_ in kept for d in walk.days if d])
    for walk, ids, seed, _ in kept:
        t = finish(w, walk)
        t["seed"] = seed
        t["left_out"] = [{"id": i, "name": w.dests[i]["name"], "why": "Safety alert" if i in w.bad else "No time"} for i in {*ask["places"], *([int(ask["to"][6:])] if ask["to"].startswith("place:") else [])} if i not in ids and i in w.dests]
        lists = [[s["id"] for s in d] for d in walk.days]
        t["dates"], t["months"] = dates(w, t, lists), months(w.dests[next(iter(i for d in lists for i in d))])
        trips.append(t)
    needs = None if trips else days_needed(w, seeds)
    fits = None                                                 # over budget: how many days the money does cover
    if trips and not any(t["checks"]["budget"] for t in trips):
        for n in range(ask["days"] - 1, 0, -1):
            tries = [choose(w, ask["date"], n, s, [s], {s}) for s in seeds[:12] if s is not None]
            if any(any(x.days) and cost(w, x, w.by, w.leg(x.here, w.home)[0])["total"] <= ask["budget"] for x in tries):
                fits = n
                break
    return {"trips": trips, "needs": needs, "fits": fits, "alert": alerted(w)}


def nearby(con, ask, days, limit=30):
    """Places close to a trip that are not in it. days: [(date, [ids])]. For each one: the closest stop, how much
    longer the drive gets, and how busy it usually is at that time. Best first."""
    w = World(con, ask)
    stops = [(i, d) for d, ids in days for i in ids if i in w.dests]
    used = {i for i, _ in stops}
    chain = [w.home, *(w.dests[i] for i, _ in stops), w.home]
    legs = [(a, b, w.leg(a, b)[1]) for a, b in zip(chain, chain[1:]) if a and b]
    out = []
    for i, d in w.dests.items():
        if i in used or i in w.bad or d["category"] == "Festivals/Events" or not stops:
            continue
        far, s, day = min((crowd.km(d, w.dests[s]), s, day) for s, day in stops)
        if far > 60 or any(same_sight(d, w.dests[u]) for u in used) or crowd.closed_on(d, day):
            continue
        more = min(w.leg(a, d)[1] + w.leg(d, b)[1] - t for a, b, t in legs)
        at = slot(d, 10 * 60)
        if more > 90 or at is None:
            continue
        c = w.crowd(i, day, at)
        g = appeal(w, i, at, []) - max(CROWD[ask["crowd"]], .5) * c["share"] - more / 60 * .5
        out.append({"id": i, "name": d["name"], "image": d["image"], "category": d["category"], "district": d["district"], "crowd": c, "share": round(c["share"], 3), "km": round(w.leg(w.dests[s], d)[0], 1), "from": w.dests[s]["name"],
                    "more": max(5, round(more / 5) * 5), "score": round(g, 3), "latitude": d["latitude"], "longitude": d["longitude"], "hours_known": bool(d["hours"])})
    return sorted(out, key=lambda x: -x["score"])[:limit]


def review(con, ask, days):
    """A saved trip, checked again today. days: [(date, [ids])]. Each problem stop gets one replacement."""
    w = World(con, ask)
    start, end = date.fromisoformat(days[0][0]), date.fromisoformat(days[-1][0])
    lists = [[] for _ in range((end - start).days + 1)]
    for d, ids in days:
        lists[(date.fromisoformat(d) - start).days] = [i for i in ids if i in w.dests]
    if not any(lists):
        return None
    walk, late = follow(w, str(start), lists)
    t = finish(w, walk, late)
    used = {i for d in lists for i in d}
    for d in t["days"]:
        for s in d["stops"]:
            if s["problem"]:
                s["swap"] = swap(w, s, d["date"], used)
    return t


def swap(w, s, day, used):
    d, best = w.dests[s["id"]], None
    for i, x in w.dests.items():
        if i in used or i in w.bad or crowd.closed_on(x, day) or x["category"] == "Festivals/Events" or crowd.km(d, x) > 40:
            continue
        at = slot(x, s["start"] if s["start"] is not None else START)
        c = at is not None and w.crowd(i, day, at)
        if not c or c["level"] == "high":
            continue
        g = gain(w, i, day, at, []) + .3 * (x["category"] == d["category"]) - crowd.km(d, x) / 60
        if best is None or g > best[0]:
            best = (g, {"id": i, "name": x["name"], "km": round(crowd.km(d, x)), "crowd": c, "why": "Same type of place" if x["category"] == d["category"] else "Close by"})
    return best and best[1]

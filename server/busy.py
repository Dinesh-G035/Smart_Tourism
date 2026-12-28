"""How busy a place is right now, from BestTime.app. Only the names and addresses of places are sent.

Busyness is a percentage of the place's OWN busiest hour. It is not a number of people, so it is
never saved as a visitor count and never used to train the LSTM.

    python busy.py            find the places that have visitor counts on BestTime (2 credits per place found, 1 if not)
    python busy.py --again    also repeat the places already checked
"""
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

import crowd
import db

URL = "https://besttime.app/api/v1/forecasts"
IST = timezone(timedelta(hours=5, minutes=30))
KEEP = 30 * 60           # reuse a live reading for 30 minutes
MAX_KM = 15              # a match further away than this is a different place
NAMES = {  # our name covers more than one spot: ask for the spot people actually visit
    "Brihadisvara": "Brihadisvara Temple", "Group of Monuments": "Shore Temple", "Nilgiri": "Ooty Boat House",
    "Kodaikanal": "Coaker's Walk", "Dhanushkodi": "Dhanushkodi Beach", "Mudumalai": "Mudumalai Tiger Reserve", "Marina": "Marina Beach",
    "Hogenakkal": "Hogenakkal Water Falls", "Kanyakumari": "Vivekananda Rock Memorial", "Chettinad": "Chettinad Palace",
    "Courtallam": "Courtallam Main Falls", "Anamalai": "Anamalai Tiger Reserve"}
ADDRESS = {"Nilgiri": "Ooty, Tamil Nadu", "Kodaikanal": "Kodaikanal, Tamil Nadu", "Hogenakkal": "Hogenakkal, Tamil Nadu"}     # shorter addresses that BestTime finds
_lock = threading.Lock()


class Problem(Exception):
    pass


def setting(name, default=""):
    if name in os.environ:
        return os.environ[name].strip()
    path = Path(__file__).parent / ".env"
    for line in path.read_text(encoding="utf-8").splitlines() if path.exists() else []:
        k, _, v = line.partition("=")
        if k.strip() == name:
            return v.strip().strip("'\"") or default
    return default


def ask(path="", timeout=60, **params):
    """One API call. Errors never contain the address, because the key is part of it."""
    q = urllib.parse.urlencode({"api_key_private": setting("BESTTIME_KEY"), **params})
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{URL}{path}?{q}", method="POST"), timeout=timeout) as r:
            got = json.load(r)
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise PermissionError("BestTime refused the key") from None
        if e.code in (402, 429):
            raise PermissionError("BestTime's limit is reached, or the credits are used up") from None
        try:
            got = json.load(e)
        except ValueError:
            raise Problem(f"BestTime error {e.code}") from None
    except (OSError, ValueError):
        raise Problem("BestTime did not answer") from None
    if not isinstance(got, dict) or got.get("status") != "OK":
        text = str(got.get("message") or "No data for this place") if isinstance(got, dict) else "Unexpected answer"
        key = setting("BESTTIME_KEY")
        raise Problem((text.replace(key, "...") if key else text)[:200])
    return got


def find(con, d):
    """Look one place up and remember its usual week. Returns the problem, or an empty text."""
    ours = not d["wikidata"]                     # NAMES and ADDRESS are for the main places only
    name = next((v for k, v in NAMES.items() if ours and d["name"].startswith(k)), d["name"])
    where = next((v for k, v in ADDRESS.items() if ours and d["name"].startswith(k)), d["address"])
    venue, week, problem = {}, None, ""
    try:
        got = ask(venue_name=name, venue_address=where + ", India")
        venue = got["venue_info"]
        km = crowd.km(d, {"latitude": float(venue["venue_lat"]), "longitude": float(venue.get("venue_lon", venue.get("venue_lng")))})
        if km > MAX_KM:
            problem = f"Found a different place {km:.0f} km away"
        else:
            days = {x["day_info"]["day_int"]: x["day_raw"] for x in got["analysis"]}
            week = [days[n] for n in range(7)]
            if any(len(x) != 24 for x in week):
                week, problem = None, "The usual week is incomplete"
    except Problem as e:
        problem = str(e)
    except (KeyError, TypeError, ValueError):
        week, problem = None, "Unexpected answer"
    ok = week is not None and not problem
    con.execute("INSERT OR REPLACE INTO busy_venues VALUES(?,?,?,?,?,?)", (d["id"], venue.get("venue_id") if ok else None, venue.get("venue_name"),
                json.dumps(week) if ok else None, problem, datetime.now(IST).isoformat(timespec="minutes")))
    con.commit()
    return problem


def usual(week, at):
    """BestTime days run from 6 am to 6 am, so 2 am on Tuesday belongs to Monday."""
    t = at - timedelta(hours=6)
    return week[t.weekday()][t.hour]


def now(con, pid, at=None):
    """Live busyness, or what is usual at this hour. None when BestTime does not know the place."""
    v = db.one(con, "SELECT * FROM busy_venues WHERE destination_id=? AND venue_id IS NOT NULL", (pid,))
    if not v:
        return None
    at = at or datetime.now(IST)
    stamp, midnight = int(at.timestamp()), int(at.replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
    latest = lambda: db.one(con, "SELECT * FROM busy_readings WHERE destination_id=? AND at>? ORDER BY id DESC", (pid, stamp - KEEP))
    r = latest()
    if not r and setting("BESTTIME_KEY"):
        with _lock:                              # two visitors at once must not pay twice
            r = latest()
            used = db.one(con, "SELECT COUNT(*) n FROM busy_readings WHERE at>=?", (midnight,))["n"]
            if not r and used < int(setting("BESTTIME_DAILY", "20")):
                live = typical = None
                try:
                    a = ask("/live", 8, venue_id=v["venue_id"])["analysis"]
                    live = int(a["venue_live_busyness"]) if a.get("venue_live_busyness_available") else None
                    typical = int(a["venue_forecasted_busyness"]) if a.get("venue_forecast_busyness_available") else None
                except (Problem, PermissionError, KeyError, TypeError, ValueError):
                    pass                         # still stored, so a failing service is not asked on every page view
                con.execute("DELETE FROM busy_readings WHERE at<?", (midnight,))
                con.execute("INSERT INTO busy_readings(destination_id,live,usual,at) VALUES(?,?,?,?)", (pid, live, typical, stamp))
                con.commit()
                r = latest()
    base = r["usual"] if r and r["usual"] is not None else usual(json.loads(v["week"]), at)
    live = r["live"] if r else None
    t = at - timedelta(hours=6)                  # the row and column of "now" in the week, which starts at 6 am
    return {"week": json.loads(v["week"]), "day": t.weekday(), "slot": t.hour, "live": live, "usual": base, "venue": v["venue_name"], "at": datetime.fromtimestamp(r["at"], IST).isoformat() if live is not None else None}


def main():
    if not setting("BESTTIME_KEY"):
        sys.exit("No key yet. Copy .env.example to .env and put your BestTime private key in it.")
    con = db.connect()
    skip = set() if "--again" in sys.argv else {r["destination_id"] for r in db.rows(con, "SELECT destination_id FROM busy_venues")}
    for d in db.rows(con, "SELECT * FROM destinations WHERE wikidata='' ORDER BY id"):
        if d["id"] in skip:
            continue
        try:
            problem = find(con, d)
        except PermissionError as e:
            sys.exit(f"Stopped: {e}")
        print(f"{'NO ' if problem else 'YES'}  {d['name']}{': ' + problem if problem else ''}", flush=True)
        time.sleep(.2)
    n = db.one(con, "SELECT COUNT(*) n,COUNT(venue_id) ok FROM busy_venues")
    print(f"\nBestTime knows {n['ok']} of the {n['n']} places checked.")


if __name__ == "__main__":
    main()

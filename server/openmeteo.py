"""Real daily weather from Open-Meteo (CC BY 4.0). Only the place's coordinates are sent."""
import json
import os
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import db


def daily(dest, first, last, timeout=30):
    q = urllib.parse.urlencode({"latitude": dest["latitude"], "longitude": dest["longitude"], "start_date": first, "end_date": last,
                                "daily": "temperature_2m_mean,precipitation_sum", "timezone": "Asia/Kolkata"})
    with urllib.request.urlopen("https://archive-api.open-meteo.com/v1/archive?" + q, timeout=timeout) as r:
        d = json.load(r)["daily"]
    return [(a, t, p) for a, t, p in zip(d["time"], d["temperature_2m_mean"], d["precipitation_sum"]) if t is not None]


def update(con):
    """Fetch the days missing since the last stored weather. Returns the names of places that failed."""
    last, jobs, failed = date.today() - timedelta(days=1), [], []
    for d in db.rows(con, """SELECT d.*,(SELECT MAX(date) FROM weather_records WHERE destination_id=d.id) w,
            (SELECT MIN(date) FROM visitor_counts WHERE destination_id=d.id) c, (SELECT MIN(date) FROM weather_records WHERE destination_id=d.id) f FROM destinations d"""):
        if not d["c"]:
            continue
        start = date.fromisoformat(d["w"]) + timedelta(days=1) if d["w"] and d["f"] <= d["c"] else date.fromisoformat(d["c"])
        if start <= last:
            jobs.append((d, start))

    def fetch(job):
        try:
            return daily(job[0], job[1], last, 15)
        except Exception:
            return None
    with ThreadPoolExecutor(4) as pool:
        got = list(pool.map(fetch, jobs))
    for (d, _), rows in zip(jobs, got):
        if rows is None:
            failed.append(d["name"]); continue
        con.executemany("INSERT OR REPLACE INTO weather_records VALUES(?,?,?,?,'Open-Meteo')", [(d["id"], *r) for r in rows])
    con.commit()
    return failed


_ahead = {}                  # {(lat, lon): (fetched at, {date: (warmest °C, chance of rain %)})}


def ahead(spot):
    """The forecast for the next 16 days near a place. Kept for three hours. Empty when the service does not answer."""
    k = (round(spot["latitude"], 1), round(spot["longitude"], 1))
    at, got = _ahead.get(k, (0, {}))
    if time.time() - at < (3 * 3600 if got else 300) or os.environ.get("WEATHER") == "off":
        return got
    q = urllib.parse.urlencode({"latitude": k[0], "longitude": k[1], "daily": "temperature_2m_max,precipitation_probability_max", "forecast_days": 16, "timezone": "Asia/Kolkata",
                                **({"elevation": spot["elevation"]} if spot.get("elevation") else {})})
    try:
        with urllib.request.urlopen("https://api.open-meteo.com/v1/forecast?" + q, timeout=4) as r:
            d = json.load(r)["daily"]
        got = {a: (round(t), p) for a, t, p in zip(d["time"], d["temperature_2m_max"], d["precipitation_probability_max"]) if t is not None and p is not None}
    except (OSError, ValueError, KeyError):
        got = {}
    _ahead[k] = (time.time(), got)
    return got


def warm(spots):
    """Ask for several places at once, so a trip does not wait for them one by one."""
    todo = {(round(s["latitude"], 1), round(s["longitude"], 1)): s for s in spots}
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(ahead, todo.values()))

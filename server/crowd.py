"""Crowd level, distances, opening hours and alternatives (Algorithm 2)."""
from datetime import date
from math import asin, cos, radians, sin, sqrt

import json
import re
from pathlib import Path

import db
from forecasting import level_of

A1, A2, A3 = 0.5, 0.3, 0.2          # equation 7 weights; to be tuned with users
MAX_KM = 600
RELATED = {
    "Temples": {"Historical Places", "Cultural Places", "Festivals/Events"},
    "Historical Places": {"Temples", "Cultural Places"},
    "Cultural Places": {"Historical Places", "Temples", "Festivals/Events"},
    "Festivals/Events": {"Temples", "Cultural Places"},
    "Hill Stations": {"Nature", "Wildlife"},
    "Nature": {"Hill Stations", "Wildlife", "Beaches"},
    "Wildlife": {"Nature", "Hill Stations"},
    "Beaches": {"Nature"},
}
ROAD = 1.3                          # road km for each straight-line km, where the real road distance is not known
CITIES = json.loads((Path(__file__).parent / "data/cities.json").read_text(encoding="utf-8"))       # start cities
HOURS = re.compile(r"^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$")


def km(a, b):
    la1, lo1, la2, lo2 = map(radians, (a["latitude"], a["longitude"], b["latitude"], b["longitude"]))
    h = sin((la2 - la1) / 2) ** 2 + cos(la1) * cos(la2) * sin((lo2 - lo1) / 2) ** 2
    return 12742 * asin(sqrt(h))


def day_view(dest, p):
    cap = dest["capacity"]
    ratio = p["predicted_count"] / cap if cap else None
    return {"date": p["date"], "predicted_count": p["predicted_count"], "occupancy": ratio,
            "level": level_of(ratio, dest["theta_low"], dest["theta_high"]) if cap else None,
            "is_sample": bool(p["is_sample"] or dest["capacity_is_sample"]), "method": p["method"]}


def forecasts(con):
    dests = {d["id"]: d for d in db.rows(con, "SELECT * FROM destinations")}
    out = {}
    for p in db.rows(con, "SELECT * FROM predictions WHERE date>=? ORDER BY date", (str(date.today()),)):
        out.setdefault(p["destination_id"], []).append(day_view(dests[p["destination_id"]], p))
    return dests, out


def blocked(con):
    """Places with an active safety alert. 'info' notices do not block."""
    return {r["destination_id"] for r in db.rows(con, "SELECT destination_id FROM alerts WHERE active=1 AND severity<>'info'")}


def preference(category, target_category, likes):
    """R in equation 7, from 0 to 1: how alike the places are, and whether the tourist likes this type."""
    alike = 1.0 if category == target_category else 0.6 if category in RELATED.get(target_category, ()) else 0.3
    return 0.5 * alike + 0.5 * (category in likes) if likes else alike


def alternatives(con, target_id, day, likes=(), home="", skip=(), limit=5):
    dests, fc = forecasts(con)
    target, bad = dests[target_id], blocked(con)
    here = dict(zip(("latitude", "longitude"), CITIES[home])) if home in CITIES else target
    chosen = next((x for x in fc.get(target_id, []) if x["date"] == day), None)
    ranked = []
    for i, d in dests.items():
        related = d["category"] == target["category"] or d["category"] in RELATED.get(target["category"], ())
        if i == target_id or i in bad or i in skip or not (related or d["category"] in likes) or closed_on(d, day):
            continue
        f = next((x for x in fc.get(i, []) if x["date"] == day), None)
        if not f or f["level"] in (None, "high"):
            continue
        dist, match = km(here, d), preference(d["category"], target["category"], likes)
        why = "You like this type" if d["category"] in likes else "Same type of place" if d["category"] == target["category"] else "Similar place"
        ranked.append({"id": i, "score": round(A1 * match - A2 * min(f["occupancy"], 1.5) - A3 * min(dist / MAX_KM, 1), 4), "km": round(dist), "why": why, **f})
    ranked.sort(key=lambda r: -r["score"])
    dates = [x for x in fc.get(target_id, []) if x["date"] != day and x["level"] not in (None, "high") and not closed_on(target, x["date"])
             and chosen and x["occupancy"] < chosen["occupancy"] - .05] if target_id not in bad else []
    dates = sorted(sorted(dates, key=lambda x: x["occupancy"])[:3], key=lambda x: x["date"])
    return {"places": [{**r, "name": dests[r["id"]]["name"], "image": dests[r["id"]]["image"], "category": dests[r["id"]]["category"],
                        "district": dests[r["id"]]["district"]} for r in ranked[:limit]], "dates": dates, "from": home if home in CITIES else target["name"]}


def closed_on(dest, day):
    return str(date.fromisoformat(day).weekday()) in (dest["closed_days"] or "").split(",")


def windows(dest):
    """'05:00-12:30,16:00-21:30' -> minutes. Unknown hours are treated as open all day."""
    out = []
    for part in (dest["hours"] or "").split(","):
        if HOURS.match(part.strip()):
            a, b = ((int(t[:2]) * 60 + int(t[3:])) for t in part.strip().split("-"))
            out.append((a, b))
    return out or [(0, 24 * 60)]

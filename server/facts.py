"""Real opening hours with their source, better photos, and corrected map positions and districts (data/facts.json).

Positions were compared with OpenStreetMap, Wikipedia and the district borders. Only empty hours are filled, and a photo,
a position or a district changes only when it is still the known wrong one, so nothing an admin typed is lost.

    python facts.py      put them into an existing database (a backup is made first)
"""
import json
import sqlite3
from datetime import date
from pathlib import Path

import db

DATA = json.loads((Path(__file__).parent / "data/facts.json").read_text(encoding="utf-8"))
DAYS = ("Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays")


def clock(t):
    h, m = int(t[:2]), t[3:]
    return f"{h % 12 or 12}{'' if m == '00' else ':' + m} {'am' if h < 12 else 'pm'}"


def say(p):
    """'06:00-12:00,16:00-20:00' -> '6 am – 12 pm, 4 pm – 8 pm. Closed on Tuesdays (source)'"""
    text = "All day" if p["hours"] == "00:00-23:59" else ", ".join(" – ".join(clock(t) for t in part.split("-")) for part in p["hours"].split(","))
    shut = " and ".join(DAYS[int(d)] for d in p["closed"].split(",") if d)
    return f"{text}{'. Closed on ' + shut if shut else ''} ({p['source'].split(',')[0]})"


def load(con):
    """How many places got hours, a better photo, a corrected position and a corrected district."""
    n = m = moved = named = 0
    for d in db.rows(con, "SELECT id,name,wikidata,hours,opening_info,image,latitude,longitude,district,address FROM destinations"):
        key = d["wikidata"] or d["name"]
        p, pic = DATA["hours"].get(key), DATA["photos"].get(key)
        if p and not d["hours"] and not d["opening_info"]:
            con.execute("UPDATE destinations SET hours=?,closed_days=?,opening_info=?,info_url=COALESCE(NULLIF(info_url,''),?) WHERE id=?", (p["hours"], p["closed"], say(p), p["url"], d["id"])); n += 1
        if pic and d["image"] == pic["old"]:
            con.execute("UPDATE destinations SET image=?,images=?,image_credit=? WHERE id=?", (pic["image"], json.dumps([pic["image"]]), json.dumps(pic["credit"]), d["id"])); m += 1
        at, area = DATA["positions"].get(key), DATA["districts"].get(key)
        if at and abs(d["latitude"] - at["old"][0]) < 1e-4 and abs(d["longitude"] - at["old"][1]) < 1e-4:
            con.execute("UPDATE destinations SET latitude=?,longitude=? WHERE id=?", (*at["at"], d["id"])); moved += 1
        if area and d["district"] == area["old"]:
            con.execute("UPDATE destinations SET district=?,address=? WHERE id=?", (area["district"], d["address"].replace(area["old"] + " district", area["district"] + " district"), d["id"])); named += 1
    con.commit()
    return n, m, moved, named


if __name__ == "__main__":
    con = db.connect()
    copy = db.INSTANCE / f"backup-{date.today()}-before-positions.db"
    if not copy.exists():
        with sqlite3.connect(copy) as out:
            con.backup(out)
        print("Backup:", copy)
    print("Hours added to %d places, better photos for %d, positions corrected for %d, districts for %d." % load(con))

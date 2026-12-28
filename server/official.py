"""Real official figures (data/official.json): yearly visitor counts, holidays and festival dates, each with its source.

No Tamil Nadu site was found that publishes DAILY counts, so none are stored here.

    python official.py      put the official figures into an existing database (a backup is made first)
"""
import json
import sqlite3
import sys
from datetime import date, timedelta
from pathlib import Path

import db

DATA = json.loads((Path(__file__).parent / "data/official.json").read_text(encoding="utf-8"))
OLD_NAMES = ["New Year's Day", "Republic Day", "Tamil New Year", "May Day", "Independence Day", "Gandhi Jayanti", "Christmas", "Pongal", "Pongal holidays", "Deepavali",
             "Vinayagar Chaturthi", "Ayudha Puja", "Summer school holidays", "Quarterly school holidays", "Half-yearly school holidays", "[Sample dates] Chithirai festival"]


def calendar(first, last):
    """(date, name, kind, district) rows between two dates."""
    c, out = DATA["calendar"], []
    for h in c["holidays"]:
        out.append((h["date"], h["name"], "public", None))
        if h["festival"]:
            out.append((h["date"], h["name"], "festival", None))
    for kind, group in (("festival", c["festivals"]), ("school", c["school"])):
        for g in group:
            a, b = date.fromisoformat(g["first"]), date.fromisoformat(g["last"])
            out += [(str(a + timedelta(days=n)), g["name"], kind, g.get("district")) for n in range((b - a).days + 1)]
    return [e for e in out if str(first) <= e[0] <= str(last)]


def load_counts(con):
    con.execute("DELETE FROM official_counts")
    dist = DATA["districts"]
    for d in db.rows(con, "SELECT id,name,district FROM destinations"):
        p = DATA["places"].get(d["name"])
        for y in p["years"] if p else []:
            con.execute("INSERT INTO official_counts VALUES(?,'place',?,?,?,?,?,?,?)", (d["id"], y["period"], p["what"], y["domestic"], y["foreign"], y["count"], p["source"], p["url"]))
        c = dist["counts"].get(d["district"])
        if c:
            con.execute("INSERT INTO official_counts VALUES(?,'district',?,?,?,?,?,?,?)", (d["id"], dist["period"], f"{d['district']} district", c["domestic"], c["foreign"], c["count"], dist["source"], dist["url"]))


def apply(con):
    """Bring an existing database up to date. Accounts, trips, reports, real counts and added events stay as they are."""
    names = OLD_NAMES + sorted({h["name"] for h in DATA["calendar"]["holidays"]} | {"Chithirai festival"})
    marks = ",".join("?" * len(names))
    con.execute(f"DELETE FROM calendar_events WHERE name IN({marks})", names)
    events = calendar(date(2024, 12, 1), date(2027, 12, 31))
    con.executemany("INSERT INTO calendar_events(date,name,kind,district) VALUES(?,?,?,?)", events)
    load_counts(con)
    con.commit()


def main():
    path = db.INSTANCE / "smart_tourism.db"
    if not path.exists():
        sys.exit("No database yet. Run: python seed.py")
    con = db.connect()
    backup = path.with_name(f"backup-{date.today()}-before-official.db")
    if not backup.exists():
        with sqlite3.connect(backup) as out:
            con.backup(out)
    apply(con)
    print("Official figures and holidays updated.")


if __name__ == "__main__":
    main()

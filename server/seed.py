"""Fill an empty database: places, calendar, official yearly totals and real weather. No visitor counts are made up.

    python seed.py            first run
    python seed.py --reset    delete everything and start again
    python seed.py --if-empty   fill only an empty database, for Docker
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path

from werkzeug.security import generate_password_hash

import db
import catalog
import facts
import official
from openmeteo import daily as weather

# usual entry cost for one person in rupees, taken from each place's entry fee text; used in trip budgets
COST = {"Group of Monuments": 40, "Nilgiri": 205, "Kodaikanal": 150, "Mudumalai": 380, "Hogenakkal": 190, "Kanyakumari": 70, "Chettinad": 100, "Anamalai": 150}


def main():
    path = db.INSTANCE / "smart_tourism.db"
    if "--reset" in sys.argv:
        for f in ("smart_tourism.db", "model.pt"):
            (db.INSTANCE / f).unlink(missing_ok=True)
    con = db.connect()
    if con.execute("SELECT COUNT(*) FROM destinations").fetchone()[0]:      # an empty file, left by a run that stopped, is simply filled
        sys.exit(0 if "--if-empty" in sys.argv else f"{path} already has data. Use --reset to delete it and start again.")
    today = date.today(); last = today - timedelta(days=1); first = today - timedelta(days=730)
    events = official.calendar(first, date(today.year + 1, 12, 31))
    con.executemany("INSERT INTO calendar_events(date,name,kind,district) VALUES(?,?,?,?)", events)
    dests = json.loads((Path(__file__).parent / "data/destinations.json").read_text(encoding="utf-8"))

    def fetch(d):
        try:
            return weather(d, first, last)
        except Exception as e:
            print(f"  no weather for {d['name']}: {e}")
            return []
    with ThreadPoolExecutor(4) as pool:
        all_weather = list(pool.map(fetch, dests))
    for d, wx in zip(dests, all_weather):
        cost = next((v for k, v in COST.items() if d["name"].startswith(k)), 0)
        pid = con.execute("""INSERT INTO destinations(name,description,category,district,address,latitude,longitude,image,image_credit,images,facilities,opening_info,
            best_time,entry_fee,featured,entry_cost,hours) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (d["name"], d["description"], d["category"], d["district"], d["address"], d["latitude"], d["longitude"], d["image"], json.dumps(d["imageCredit"], ensure_ascii=False), json.dumps(d["images"]),
             json.dumps(d["facilities"]), d["openingInfo"], d["bestTimeToVisit"], d["entryFee"], int(d["featured"]), cost, d["hours"])).lastrowid
        con.executemany("INSERT INTO weather_records VALUES(?,?,?,?,'Open-Meteo')", [(pid, *w) for w in wx])
        print(f"  {d['name']}: {len(wx)} weather days")
    con.execute("INSERT INTO users(name,email,phone,password_hash,role) VALUES('Admin','admin@smarttourism.com','',?,'admin')", (generate_password_hash("admin123"),))
    uid = con.execute("INSERT INTO users(name,email,phone,password_hash) VALUES('Priya Sundaram','tourist@smarttourism.com','',?)", (generate_password_hash("tourist123"),)).lastrowid
    con.executemany("INSERT INTO favorites VALUES(?,?)", [(uid, 1), (uid, 4), (uid, 10)])
    print(f"  {catalog.add(con)} more places from Wikidata")
    official.load_counts(con)
    facts.load(con)
    con.commit()
    print("Ready. Forecasts start once daily visitor counts are uploaded in Admin, Data.")


if __name__ == "__main__":
    main()

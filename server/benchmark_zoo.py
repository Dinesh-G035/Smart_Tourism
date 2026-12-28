"""Check the LSTM on REAL daily counts: Korkeasaari Zoo, Helsinki, 2017-2019 (City of Helsinki, CC BY 4.0).

This shows whether the method works on real visitors. It says nothing about accuracy in Tamil Nadu.
Usage: python benchmark_zoo.py   (writes data/benchmark_zoo.json)
"""
import io
import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

import numpy as np
import openpyxl
import pandas as pd

import forecasting
from seed import weather

URLS = {2017: "https://www.hel.fi/static/avoindata/Korkeasaari/Korkeasaari_kavijatilasto_2017.xlsx",
        2018: "https://www.hel.fi/hel2/tietokeskus/data/helsinki/Korkeasaari/Kavijatilasto_2018.xlsx",
        2019: "https://www.hel.fi/hel2/tietokeskus/data/helsinki/Korkeasaari/Kavijatilasto_2019.xlsx"}
WEEKDAY = ["ma", "ti", "ke", "to", "pe", "la", "su"]
FIXED = ["01-01", "01-06", "05-01", "12-06", "12-24", "12-25", "12-26"]
MOVING = ["2017-04-14", "2017-04-16", "2017-04-17", "2017-05-25", "2017-06-23", "2017-06-24", "2018-03-30", "2018-04-01", "2018-04-02",
          "2018-05-10", "2018-06-22", "2018-06-23", "2019-04-19", "2019-04-21", "2019-04-22", "2019-05-30", "2019-06-21", "2019-06-22"]


def read_year(year):
    with urllib.request.urlopen(URLS[year], timeout=40) as r:
        book = openpyxl.load_workbook(io.BytesIO(r.read()), read_only=True, data_only=True)
    out = {}
    for month, sheet in enumerate(book.worksheets[:12], 1):
        for row in sheet.iter_rows(max_col=4, values_only=True):
            if isinstance(row[0], (int, float)) and isinstance(row[1], str) and isinstance(row[3], (int, float)):
                d = date(year, month, int(row[0]))
                assert WEEKDAY[d.weekday()] == row[1].strip().lower(), f"weekday mismatch on {d}"
                out[d] = int(row[3])
    return out


def main():
    with ThreadPoolExecutor(4) as pool:
        years = [pool.submit(read_year, y) for y in URLS]
        wx = pool.submit(weather, {"latitude": 60.175, "longitude": 24.985}, date(2017, 1, 1), date(2019, 12, 31))
        counts = {k: v for y in years for k, v in y.result().items()}
        wx = pd.DataFrame(wx.result(), columns=["date", "temperature", "rainfall"])
    f = pd.Series(counts); f.index = pd.to_datetime(f.index)
    f = f.sort_index().asfreq("D").to_frame("count")
    print("days", len(f), "missing", int(f["count"].isna().sum()), "zero", int((f["count"] == 0).sum()))
    f["observed"] = f["count"].notna(); f["count"] = f["count"].ffill()
    wx["date"] = pd.to_datetime(wx["date"]); f = f.join(wx.set_index("date"))
    f["rainfall"] = np.log1p(f["rainfall"])
    ev = [{"date": f"{y}-{d}", "kind": "public", "district": None} for y in URLS for d in FIXED] + [{"date": d, "kind": "public", "district": None} for d in MOVING]
    ev += [{"date": str(d.date()), "kind": "school", "district": None} for y in URLS for d in pd.date_range(f"{y}-06-04", f"{y}-08-09")]
    dest = {"id": 1, "district": "Helsinki", "capacity": None, "theta_low": .5, "theta_high": .8}
    runs = [forecasting.fit({1: {"dest": dest, "frame": f, "sample": False}}, ev, epochs=80, seed=s)[2] for s in (1, 2, 3)]
    m = sorted(runs, key=lambda r: r["lstm"]["mae"])[1]        # the median run, not the best one
    keep = {k: m[k] for k in ("lstm", "last_week", "last_year", "by_horizon", "period", "test_period", "observations")}
    keep["mae_of_each_run"] = [round(r["lstm"]["mae"], 1) for r in runs]
    keep["name"], keep["source"] = "Helsinki Zoo, Finland", "Korkeasaari Zoo daily visitors, City of Helsinki, CC BY 4.0"
    (Path(__file__).parent / "data/benchmark_zoo.json").write_text(json.dumps(keep, indent=1))
    print(json.dumps(keep, indent=1))


if __name__ == "__main__":
    main()

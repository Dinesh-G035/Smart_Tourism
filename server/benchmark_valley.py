"""Check the LSTM on REAL daily counts of a nature site: Jiuzhaigou Valley, China, 2013-01-01 to 2017-06-30.

Data: figshare, doi 10.6084/m9.figshare.29095091. The page states no licence, so the file is downloaded
when this runs and only the test results are kept here.
Usage: python benchmark_valley.py   (writes data/benchmark_valley.json)
"""
import csv
import io
import json
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd

import forecasting
from openmeteo import daily as weather

URL = "https://ndownloader.figshare.com/files/54632195"


def run(args):
    frame, events, seed = args
    dest = {"id": 1, "district": "Jiuzhaigou", "capacity": None, "theta_low": .5, "theta_high": .8}
    return forecasting.fit({1: {"dest": dest, "frame": frame, "sample": False}}, events, epochs=80, seed=seed)[2]


def main():
    with urllib.request.urlopen(URL, timeout=40) as r:
        rows = list(csv.DictReader(io.StringIO(r.read().decode("utf-8-sig"))))
    days = [datetime.strptime(r["date"], "%Y/%m/%d") for r in rows]
    f = pd.DataFrame({"count": [int(float(r["arrival"])) for r in rows]}, index=pd.DatetimeIndex(days)).asfreq("D")
    assert f["count"].notna().all(), "missing days"
    wx = pd.DataFrame(weather({"latitude": 33.2, "longitude": 103.9}, days[0].date(), days[-1].date()), columns=["date", "temperature", "rainfall"])
    wx["date"] = pd.to_datetime(wx["date"]); f = f.join(wx.set_index("date"))
    f["observed"], f["rainfall"] = True, np.log1p(f["rainfall"])
    events = [{"date": str(d.date()), "kind": "public", "district": None} for d, r in zip(days, rows) if r["holiday"] == "1"]
    with ProcessPoolExecutor(3) as pool:
        runs = list(pool.map(run, [(f, events, s) for s in (1, 2, 3)]))
    m = sorted(runs, key=lambda r: r["lstm"]["mae"])[1]        # the median run, not the best one
    keep = {k: m[k] for k in ("lstm", "last_week", "last_year", "by_horizon", "period", "test_period", "observations")}
    keep["mae_of_each_run"] = [round(r["lstm"]["mae"], 1) for r in runs]
    keep["name"], keep["source"] = "Jiuzhaigou Valley, China", "Jiuzhaigou Valley daily visitors, figshare 29095091"
    (Path(__file__).parent / "data/benchmark_valley.json").write_text(json.dumps(keep, indent=1))
    print(json.dumps(keep, indent=1))


if __name__ == "__main__":
    main()

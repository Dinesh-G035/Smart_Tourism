import os, sys, tempfile
from datetime import date, timedelta
from pathlib import Path
os.environ.setdefault("SMART_TOURISM_DATA", tempfile.mkdtemp())
sys.path.insert(0, str(Path(__file__).parent.parent))
import numpy as np, pandas as pd
import forecasting as fc

DEST = {"id": 1, "district": "X", "capacity": 200, "theta_low": .5, "theta_high": .8}


def series(tail=None):
    ix = pd.date_range("2025-01-01", periods=400)
    n = np.where(ix.day_of_week >= 5, 160, 80).astype(float)
    if tail:
        n[-tail:] *= 50
    return {1: {"dest": DEST, "sample": False, "frame": pd.DataFrame({"count": n, "observed": True, "temperature": 25.0, "rainfall": 0.0}, index=ix)}}


def test_learns_weekly_pattern_and_reports_all_baselines():
    _, _, m = fc.fit(series(), [], epochs=25)
    assert m["lstm"]["mape"] < 15 and m["last_week"]["mape"] == 0 and set(m["by_horizon"]) == {"1", "7", "14"}


def test_scaling_never_sees_the_test_period():
    _, meta, _ = fc.fit(series(tail=20), [], epochs=1)
    assert meta["scale"]["1"]["max"] == 160


def test_calendar_is_shifted_to_the_day_being_predicted():
    c = fc.calendar_features(pd.date_range("2026-01-01", periods=3), [{"date": "2026-01-02", "kind": "public", "district": None}], "X")
    assert c[:, 6].tolist() == [0, 1, 0]


def test_mape_skips_zero_days():
    e = fc.errors([0, 100], [5, 90])
    assert e["mape"] == 10 and e["zeros_skipped"] == 1 and e["mae"] == 7.5


def test_forecast_is_never_below_zero(tmp_path, monkeypatch):
    import db
    import forecasting
    monkeypatch.setattr(db, "INSTANCE", tmp_path)
    con = db.connect()
    con.execute("INSERT INTO destinations(id,name,description,category,district,address,latitude,longitude,image) VALUES(1,'A','d','Temples','X','a',10,78,'https://x/y.jpg')")
    today = date.today()
    con.executemany("INSERT INTO visitor_counts(destination_id,date,count,source) VALUES(1,?,?,'t')", [(str(today - timedelta(days=n)), 100 + n % 7) for n in range(1, 201)])
    meta = {"ids": [1], "scale": {"1": {"min": 0, "max": 200}}, "temp_mean": 27, "temp_std": 1, "rain_max": 1, "climate": {"1": {str(m): [0, 0] for m in range(1, 13)}}}
    monkeypatch.setattr(forecasting, "load", lambda: (object(), meta))
    monkeypatch.setattr(forecasting, "_rollout", lambda *a: np.full((1, 14), -3.0))      # a model that predicts minus 600
    forecasting.refresh_predictions(con)
    got = [r[0] for r in con.execute("SELECT predicted_count FROM predictions")]
    assert got == [0] * 14

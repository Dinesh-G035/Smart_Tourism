"""How many past days should the LSTM read? Chosen on validation data only (report section 5.4.1).

    python choose_window.py        compares 7, 14 and 28 days, three runs each. Saves nothing to the database.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from statistics import mean


def run(job):
    window, seed = job
    import db
    import forecasting
    forecasting.WINDOW = window
    con = db.connect()
    _, _, m = forecasting.fit(forecasting.load_series(con), db.rows(con, "SELECT * FROM calendar_events"), seed=seed)
    return window, m["val_mse"]


if __name__ == "__main__":
    jobs = [(w, s) for w in (7, 14, 28) for s in (7, 8, 9)]
    with ProcessPoolExecutor(3) as pool:
        got = list(pool.map(run, jobs))
    for w in (7, 14, 28):
        v = [e for k, e in got if k == w]
        print(f"{w:>2} days: validation error {mean(v):.5f}  (runs {min(v):.5f} to {max(v):.5f})")

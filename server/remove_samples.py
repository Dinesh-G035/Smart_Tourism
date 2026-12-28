"""Delete every made-up number from an existing database. Accounts, trips, reports, real counts and official totals stay.

    python remove_samples.py     a backup is made first
"""
import json
import shutil
import sqlite3
import sys
from datetime import date

import db
import forecasting


def clean(con):
    """Returns how many rows of each kind were removed."""
    gone = {t: con.execute(f"DELETE FROM {t} WHERE is_sample=1").rowcount for t in ("visitor_counts", "tour_packages", "feedback", "predictions")}
    gone["capacities"] = con.execute("UPDATE destinations SET capacity=NULL,capacity_is_sample=0,capacity_source='' WHERE capacity_is_sample=1").rowcount
    runs = [r["id"] for r in db.rows(con, "SELECT id,metrics FROM model_runs") if r["metrics"] and json.loads(r["metrics"]).get("any_sample")]
    con.executemany("DELETE FROM model_runs WHERE id=?", [(i,) for i in runs])        # accuracy measured on made-up days
    gone["model_runs"] = len(runs)
    con.commit()
    return gone


def main():
    path = db.INSTANCE / "smart_tourism.db"
    if not path.exists():
        sys.exit("No database yet. Run: python seed.py")
    con, stem = db.connect(), f"backup-{date.today()}-before-removing-samples"
    if not path.with_name(stem + ".db").exists():
        with sqlite3.connect(path.with_name(stem + ".db")) as out:
            con.backup(out)
    _, meta = forecasting.load()
    gone = clean(con)
    if meta and any(meta.get("sample", {}).values()):                                  # a model that learned from made-up days
        shutil.move(db.INSTANCE / "model.pt", path.with_name(stem + "-model.pt"))
        gone["model"] = 1
    forecasting.refresh_predictions(con)
    print("Removed:", gone)


if __name__ == "__main__":
    main()

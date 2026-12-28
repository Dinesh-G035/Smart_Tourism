"""LSTM visitor forecasting (paper section V-C, equations 1-5).

Each timestep holds the scaled visitor count and weather of day t plus the calendar of
day t+1, which is known in advance. The network predicts the count of day t+1. Longer
forecasts feed each prediction back in. Scaling is fitted on the training period only.
"""
import json
from datetime import date, timedelta

import numpy as np
import pandas as pd
import torch
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support
from torch import nn

import db

WINDOW = 14          # days of history the LSTM sees
HORIZON = 14         # days shown in the app
MIN_DAYS = 180       # fewer real days than this: use the simple method instead of the LSTM
SIMPLE_DAYS = 14     # fewer than this: no forecast at all
MAX_GAP = 30         # newest record older than this: data is out of date
LEVELS = ["low", "moderate", "high"]
THREADS = 2          # the network is tiny; more threads only add overhead


class VisitorLSTM(nn.Module):
    def __init__(self, n_features, hidden=48):
        super().__init__()
        self.lstm = nn.LSTM(n_features, hidden, batch_first=True)
        self.out = nn.Linear(hidden, 1)

    def forward(self, x):
        h, _ = self.lstm(x)
        return self.out(h[:, -1]).squeeze(-1)


def level_of(ratio, low, high):
    return LEVELS[0] if ratio < low else LEVELS[1] if ratio < high else LEVELS[2]


def calendar_features(days, events, district):
    """days: DatetimeIndex -> array [n, 9]"""
    flags = {"public": set(), "festival": set(), "school": set()}
    for e in events:
        if e["district"] in (None, "", district):
            flags[e["kind"]].add(e["date"])
    iso = days.strftime("%Y-%m-%d")
    dow, doy = days.day_of_week.to_numpy(), days.day_of_year.to_numpy()
    return np.column_stack([
        np.sin(2 * np.pi * dow / 7), np.cos(2 * np.pi * dow / 7),
        np.sin(2 * np.pi * doy / 365.25), np.cos(2 * np.pi * doy / 365.25),
        dow == 5, dow == 6,
        [d in flags["public"] for d in iso],
        [d in flags["festival"] for d in iso],
        [d in flags["school"] for d in iso],
    ]).astype(np.float32)


def load_series(con):
    """Continuous daily frame per destination. Short gaps are interpolated, using past values only."""
    out = {}
    for d in db.rows(con, "SELECT * FROM destinations"):
        c = pd.DataFrame(db.rows(con, "SELECT date,count,is_sample FROM visitor_counts WHERE destination_id=? ORDER BY date", (d["id"],)))
        if len(c) < MIN_DAYS:
            continue
        c["date"] = pd.to_datetime(c["date"])
        sample = bool(c["is_sample"].max())
        c = c.set_index("date")[["count"]].asfreq("D")
        c["observed"] = c["count"].notna()
        c["count"] = c["count"].ffill(limit=7)
        if c["count"].isna().any():            # long hole: keep only what follows it
            c = c[c.index > c.index[c["count"].isna()].max()]
        if len(c) < MIN_DAYS:
            continue
        w = pd.DataFrame(db.rows(con, "SELECT date,temperature,rainfall FROM weather_records WHERE destination_id=?", (d["id"],)),
                         columns=["date", "temperature", "rainfall"])
        w["date"] = pd.to_datetime(w["date"])
        c = c.join(w.set_index("date"))
        c["temperature"] = c["temperature"].astype(float).ffill().fillna(27.0)
        c["rainfall"] = np.log1p(c["rainfall"].astype(float).fillna(0.0))
        out[d["id"]] = {"dest": d, "frame": c, "sample": sample}
    return out


def _inputs(count, temp, rain, cal_next, onehot):
    n = len(count)
    return np.column_stack([count, temp, rain, cal_next, np.repeat(onehot[None], n, 0)]).astype(np.float32)


def _scale(meta, dest_id, frame):
    s = meta["scale"][str(dest_id)]
    return ((frame["count"].to_numpy() - s["min"]) / (s["max"] - s["min"]),
            (frame["temperature"].to_numpy() - meta["temp_mean"]) / meta["temp_std"],
            frame["rainfall"].to_numpy() / meta["rain_max"])


def _rollout(model, windows, future_cal, future_wx):
    """windows [b,W,f]; future_cal [b,H,9] = calendar of target day+1; future_wx [b,H,2]. Returns [b,H] scaled."""
    x, preds = torch.tensor(windows), []
    with torch.no_grad():
        for h in range(future_cal.shape[1]):
            p = model(x)
            preds.append(p)
            step = x[:, -1].clone()
            step[:, 0] = p
            step[:, 1:3] = torch.tensor(future_wx[:, h])
            step[:, 3:12] = torch.tensor(future_cal[:, h])
            x = torch.cat([x[:, 1:], step[:, None]], 1)
    return torch.stack(preds, 1).numpy()


def errors(y, p):
    y, p = np.asarray(y, float), np.asarray(p, float)
    nz = y > 0
    return {"mae": float(np.abs(y - p).mean()), "rmse": float(np.sqrt(((y - p) ** 2).mean())),
            "mape": float((np.abs(y - p)[nz] / y[nz]).mean() * 100), "n": int(len(y)), "zeros_skipped": int((~nz).sum())}


def fit(series, events, epochs=60, seed=7):
    """series: {id: {'dest','frame','sample'}}. Returns (model, meta, metrics)."""
    torch.set_num_threads(THREADS)       # the limit counts per thread, so set it where the work runs
    torch.manual_seed(seed); np.random.seed(seed)
    ids = sorted(series)
    first = min(s["frame"].index[0] for s in series.values())
    last = max(s["frame"].index[-1] for s in series.values())
    span = (last - first).days
    train_end, val_end = first + timedelta(days=int(span * .7)), first + timedelta(days=int(span * .85))

    ids = [i for i in ids if (series[i]["frame"].index <= train_end).sum() > WINDOW * 3]
    if not ids:
        raise ValueError("Not enough history before the training cut-off")
    pool = pd.concat([series[i]["frame"][lambda f: f.index <= train_end] for i in ids])
    meta = {"ids": ids, "scale": {}, "temp_mean": float(pool["temperature"].mean()), "temp_std": float(pool["temperature"].std() or 1),
            "rain_max": float(pool["rainfall"].max() or 1), "climate": {}, "sample": {str(i): bool(series[i]["sample"]) for i in ids}}
    X, Y, D, who = [], [], [], []
    prepared = {}
    for k, i in enumerate(ids):
        f = series[i]["frame"]; tr = f[f.index <= train_end]
        lo, hi = float(tr["count"].min()), float(tr["count"].max())
        meta["scale"][str(i)] = {"min": lo, "max": max(hi, lo + 1)}
        cnt, tmp, rn = _scale(meta, i, f)
        tm = f.index <= train_end
        clim = {}
        for m in range(1, 13):
            pick = tm & (f.index.month == m)
            pick = pick if pick.any() else tm
            clim[str(m)] = [float(tmp[pick].mean()), float(rn[pick].mean())]
        meta["climate"][str(i)] = clim
        onehot = np.eye(len(ids), dtype=np.float32)[k]
        cal = calendar_features(pd.date_range(f.index[0], periods=len(f) + 1), events, series[i]["dest"]["district"])
        feats = _inputs(cnt, tmp, rn, cal[1:], onehot)
        prepared[i] = (f, feats, cal)
        obs = f["observed"].to_numpy()
        for t in range(WINDOW, len(f)):
            if obs[t]:
                X.append(feats[t - WINDOW:t]); Y.append(cnt[t]); D.append(f.index[t]); who.append(i)
    X, Y, D, who = np.stack(X), np.array(Y, np.float32), pd.DatetimeIndex(D), np.array(who)
    tr, va, te = D <= train_end, (D > train_end) & (D <= val_end), D > val_end
    if va.sum() < 20 or te.sum() < 20:
        raise ValueError("Not enough recent history to test the model")

    model = VisitorLSTM(X.shape[2])
    opt = torch.optim.Adam(model.parameters(), lr=3e-3, weight_decay=1e-5)
    loss_fn, best, best_state, wait = nn.MSELoss(), 1e9, None, 0
    xt, yt, xv, yv = map(torch.tensor, (X[tr], Y[tr], X[va], Y[va]))
    for epoch in range(epochs):
        model.train()
        for b in torch.randperm(len(xt)).split(128):
            opt.zero_grad(); loss_fn(model(xt[b]), yt[b]).backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0); opt.step()
        model.eval()
        with torch.no_grad():
            v = loss_fn(model(xv), yv).item()
        if v < best - 1e-6:
            best, best_state, wait = v, {k: t.clone() for k, t in model.state_dict().items()}, 0
        else:
            wait += 1
            if wait >= 10:
                break
    model.load_state_dict(best_state); model.eval()

    # --- test period: never used for fitting or early stopping
    with torch.no_grad():
        ps = model(torch.tensor(X[te])).numpy()
    lo = np.array([meta["scale"][str(i)]["min"] for i in who[te]]); hi = np.array([meta["scale"][str(i)]["max"] for i in who[te]])
    pred, true = np.maximum(ps * (hi - lo) + lo, 0), Y[te] * (hi - lo) + lo

    def lagged(n):
        got = [series[i]["frame"]["count"].get(d - timedelta(days=n), np.nan) for i, d in zip(who[te], D[te])]
        return np.array(got, float)
    lag7, lag364 = lagged(7), lagged(364)
    metrics = {"lstm": errors(true, pred), "last_week": errors(true[~np.isnan(lag7)], lag7[~np.isnan(lag7)]),
               "last_year": errors(true[~np.isnan(lag364)], lag364[~np.isnan(lag364)]) if (~np.isnan(lag364)).any() else None}
    metrics["compared_on_same_days"] = bool(not np.isnan(lag7).any() and not np.isnan(lag364).any())

    by_h = {h: ([], []) for h in (1, 7, HORIZON)}
    for i in ids:                         # accuracy when several days ahead
        f, feats, cal = prepared[i]
        starts = [t for t in range(WINDOW, len(f) - HORIZON + 1) if f.index[t] > val_end]
        if not starts:
            continue
        clim = meta["climate"][str(i)]
        fc = np.stack([cal[t + 1:t + 1 + HORIZON] for t in starts])
        fw = np.stack([[clim[str(d.month)] for d in f.index[t:t + HORIZON]] for t in starts]).astype(np.float32)
        r = _rollout(model, np.stack([feats[t - WINDOW:t] for t in starts]), fc, fw)
        s = meta["scale"][str(i)]
        r = np.maximum(r * (s["max"] - s["min"]) + s["min"], 0)
        for h, (a, b) in by_h.items():
            a += [f["count"].iloc[t + h - 1] for t in starts]; b += list(r[:, h - 1])
    metrics["by_horizon"] = {str(h): errors(a, b) for h, (a, b) in by_h.items() if a}

    caps = {i: series[i]["dest"] for i in ids}
    keep = [j for j, i in enumerate(who[te]) if caps[i].get("capacity")]
    if keep:
        lv = lambda v, i: level_of(v / caps[i]["capacity"], caps[i]["theta_low"], caps[i]["theta_high"])
        t_l = [lv(true[j], who[te][j]) for j in keep]; p_l = [lv(pred[j], who[te][j]) for j in keep]
        p, r, f1, n = precision_recall_fscore_support(t_l, p_l, labels=LEVELS, average=None, zero_division=0)
        metrics["crowd_level"] = {"macro_f1": float(f1.mean()),
                                  "per_level": {lv: {"precision": float(p[j]), "recall": float(r[j]), "f1": float(f1[j]), "n": int(n[j])} for j, lv in enumerate(LEVELS)},
                                  "confusion": confusion_matrix(t_l, p_l, labels=LEVELS).tolist()}
    metrics["trace"] = {str(i): [{"date": str(d.date()), "actual": int(round(a)), "predicted": int(round(p))}
                                 for w, d, a, p in zip(who[te], D[te], true, pred) if w == i][-60:] for i in ids}
    metrics.update(places=len(ids), observations=int(len(Y)), epochs=epoch + 1, window=WINDOW, val_mse=best,
                   period=[str(first.date()), str(last.date())], test_period=[str((val_end + timedelta(days=1)).date()), str(last.date())],
                   any_sample=any(series[i]["sample"] for i in ids))
    return model, meta, metrics


def save(model, meta):
    tmp = db.INSTANCE / "model.tmp"
    torch.save({"state": model.state_dict(), "meta": json.dumps(meta), "n": model.lstm.input_size}, tmp)
    tmp.replace(db.INSTANCE / "model.pt")


def load():
    path = db.INSTANCE / "model.pt"
    if not path.exists():
        return None, None
    blob = torch.load(path, weights_only=True)
    model = VisitorLSTM(blob["n"]); model.load_state_dict(blob["state"]); model.eval()
    return model, json.loads(blob["meta"])


def refresh_predictions(con, today=None):
    """Recompute the next HORIZON days for every place the model knows."""
    torch.set_num_threads(THREADS)
    today = today or date.today()
    model, meta = load()
    meta = meta or {"ids": []}
    series, events, made = load_series(con), db.rows(con, "SELECT * FROM calendar_events"), 0
    con.execute("DELETE FROM predictions")
    for k, i in enumerate(meta["ids"]):
        if i not in series or series[i]["sample"] != meta.get("sample", {}).get(str(i), series[i]["sample"]):
            continue                                         # real counts replaced sample ones: train again first
        f, dest = series[i]["frame"], series[i]["dest"]
        gap = (today - f.index[-1].date()).days - 1          # unrecorded days before today
        if gap > MAX_GAP:
            continue
        steps = max(gap, 0) + HORIZON
        start = f.index[-1] + timedelta(days=1)
        cnt, tmp, rn = _scale(meta, i, f.iloc[-WINDOW:])
        cal = calendar_features(pd.date_range(f.index[-WINDOW], periods=WINDOW + steps + 1), events, dest["district"])
        x = _inputs(cnt, tmp, rn, cal[1:WINDOW + 1], np.eye(len(meta["ids"]), dtype=np.float32)[k])
        days = pd.date_range(start, periods=steps)
        wx = np.array([[meta["climate"][str(i)][str(d.month)] for d in days]], np.float32)
        r = _rollout(model, x[None], cal[None, WINDOW + 1:WINDOW + 1 + steps], wx)[0]
        s = meta["scale"][str(i)]
        for d, v in zip(days, r):
            if d.date() >= today:
                n = max(0, int(round(float(v) * (s["max"] - s["min"]) + s["min"])))   # Algorithm 1, step 4
                con.execute("INSERT INTO predictions(destination_id,date,predicted_count,is_sample,created_on) VALUES(?,?,?,?,?)", (i, str(d.date()), n, int(series[i]["sample"]), str(today)))
        made += 1
    made += simple_predictions(con, today)
    con.commit()
    return made


def simple_predictions(con, today):
    """Same day last week, for places the LSTM could not cover (too little history, or not trained yet)."""
    made = 0
    for d in db.rows(con, "SELECT id FROM destinations WHERE id NOT IN(SELECT destination_id FROM predictions)"):
        got = {r["date"]: r for r in db.rows(con, "SELECT date,count,is_sample FROM visitor_counts WHERE destination_id=? AND date>=?", (d["id"], str(today - timedelta(days=MAX_GAP))))}
        if len(got) < SIMPLE_DAYS:
            continue
        for n in range(HORIZON):
            day = today + timedelta(days=n)
            past = next((got[str(day - timedelta(days=k))] for k in range(7, MAX_GAP + HORIZON, 7) if str(day - timedelta(days=k)) in got), None)
            if past:
                con.execute("INSERT INTO predictions VALUES(?,?,?,?,?,'last_week')", (d["id"], str(day), past["count"], past["is_sample"], str(today)))
        made += 1
    return made


def train(con):
    run = con.execute("INSERT INTO model_runs(status) VALUES('running')").lastrowid
    con.commit()
    try:
        series = load_series(con)
        if not series:
            raise ValueError(f"No place has {MIN_DAYS} days of visitor counts yet")
        model, meta, metrics = fit(series, db.rows(con, "SELECT * FROM calendar_events"))
        save(model, meta)
        refresh_predictions(con)
        con.execute("UPDATE model_runs SET status='done',metrics=? WHERE id=?", (json.dumps(metrics), run))
        con.commit()
        return metrics
    except Exception as e:
        con.rollback()
        con.execute("UPDATE model_runs SET status='failed',error=? WHERE id=?", (str(e), run))
        con.commit()
        raise

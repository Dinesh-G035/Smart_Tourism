"""Visitor-count CSV validation: missing, negative, duplicate, future and outlier rows."""
import csv
import io
from datetime import date
from statistics import median


def validate(text, dests, today=None):
    """CSV columns: destination,date,count[,source]. Returns (good_rows, problems)."""
    today = today or date.today()
    names = {d["name"].strip().lower(): d["id"] for d in dests} | {str(d["id"]): d["id"] for d in dests}
    reader = csv.DictReader(io.StringIO(text.lstrip("\ufeff")))
    head = {(h or "").strip().lower() for h in reader.fieldnames or []}
    if not {"destination", "date", "count"} <= head:
        raise ValueError("The file needs the columns: destination, date, count")
    good, problems, seen = [], [], set()

    def bad(line, kind):
        problems.append({"line": line, "kind": kind})
    for raw in reader:
        line = reader.line_num
        r = {(k or "").strip().lower(): (v or "").strip() for k, v in raw.items() if not isinstance(v, list)}
        if not r.get("destination") or not r.get("date") or not r.get("count"):
            bad(line, "missing value"); continue
        dest = names.get(r["destination"].lower())
        if not dest:
            bad(line, "unknown place"); continue
        try:
            day = date.fromisoformat(r["date"])
        except ValueError:
            bad(line, "date not YYYY-MM-DD"); continue
        try:
            n = int(r["count"].replace(",", ""))
        except ValueError:
            bad(line, "count not a whole number"); continue
        if n < 0:
            bad(line, "negative count"); continue
        if day >= today:
            bad(line, "today or future date"); continue
        if (dest, day) in seen:
            bad(line, "duplicate day"); continue
        seen.add((dest, day))
        good.append({"destination_id": dest, "date": str(day), "count": n, "source": r.get("source") or "CSV upload", "flag": "", "line": line})
    by = {}
    for g in good:
        by.setdefault(g["destination_id"], []).append(g)
    for group in by.values():
        mid = median(g["count"] for g in group)
        for g in group:
            if len(group) >= 14 and mid > 0 and g["count"] > 8 * mid:
                g["flag"] = "outlier"          # kept, but marked: festivals can be real
    return good, problems

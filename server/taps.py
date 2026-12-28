""""How busy is it now?": one-tap answers from visitors and staff at a place.

An answer is a level (low, moderate, high). It is not a number of people, so it is never saved as a
visitor count and never used to train the LSTM. No account, name or location is stored with it.
"""
import hashlib
import time
from datetime import datetime, timezone

import crowd
import db

LEVELS = ("low", "moderate", "high")
SHOW = 2 * 3600          # an answer is shown for two hours
AGAIN = 30 * 60          # within 30 minutes, a second tap from one phone corrects the first
TOGETHER = 30 * 60       # answers this close to the newest one are read together
MAX_HOUR = 200           # new answers for one place in an hour, so nobody can flood it
NEAR_KM = {"Hill Stations": 10, "Wildlife": 15, "Nature": 5, "Beaches": 5}      # wide places; 2 km for the rest
MAX_ERROR_M = 2000       # a phone that is less sure than this cannot show it is at the place


class Refused(Exception):
    def __init__(self, message, code=400):
        self.message, self.code = message, code


def phone(device, secret):
    """A code for the phone's random id. It cannot be turned back, and it is erased after a day."""
    return hashlib.sha256(f"{secret}:{device}".encode()).hexdigest()[:32]


def check_near(d, lat, lng, error_m):
    if error_m > MAX_ERROR_M:
        raise Refused("Your phone is not sure where you are. Turn on precise location and try again", 403)
    if crowd.km(d, {"latitude": lat, "longitude": lng}) > NEAR_KM.get(d["category"], 2) + error_m / 1000:
        raise Refused("You can only answer while you are at this place", 403)


def staff_place(con, code):
    r = db.one(con, "SELECT destination_id FROM staff_links WHERE code=?", (code,))
    return r["destination_id"] if r else None


def add(con, pid, level, by, who, at=None):
    at = int(at or time.time())
    con.execute("UPDATE busy_taps SET who='' WHERE at<? AND who<>''", (at - 86400,))
    old = db.one(con, "SELECT * FROM busy_taps WHERE destination_id=? AND who=? AND at>? ORDER BY id DESC", (pid, who, at - AGAIN))
    if old and old["status"] == "removed":
        raise Refused("Your last answer was removed. Try again later", 409)
    if old:
        con.execute("UPDATE busy_taps SET level=?,by=?,at=? WHERE id=?", (level, by, at, old["id"]))
    else:
        if by == "visitor" and db.one(con, "SELECT COUNT(*) n FROM busy_taps WHERE destination_id=? AND by='visitor' AND at>?", (pid, at - 3600))["n"] >= MAX_HOUR:
            raise Refused("Many people answered already. Thank you", 429)
        con.execute("INSERT INTO busy_taps(destination_id,level,by,who,at) VALUES(?,?,?,?,?)", (pid, level, by, who, at))
    con.commit()


def now(con, pid, at=None):
    """What people at the place say, or None. The newest staff answer wins; otherwise the middle answer of the visitors."""
    at = int(at or time.time())
    seen, latest = set(), []
    for r in db.rows(con, "SELECT * FROM busy_taps WHERE destination_id=? AND status='shown' AND at>? ORDER BY at DESC,id DESC", (pid, at - SHOW)):
        if r["who"] not in seen:                 # one phone, one voice
            seen.add(r["who"]); latest.append(r)
    if not latest:
        return None
    group = [r for r in latest if r["at"] >= latest[0]["at"] - TOGETHER]
    staff = next((r for r in group if r["by"] == "staff"), None)
    if staff:
        level, newest, n = staff["level"], staff["at"], 1
    else:
        ranks = sorted(LEVELS.index(r["level"]) for r in group)
        low, high = ranks[(len(ranks) - 1) // 2], ranks[len(ranks) // 2]
        level = LEVELS[low] if low == high else group[0]["level"]        # an even split: believe the newest
        newest, n = group[0]["at"], len(group)
    return {"level": level, "by": "staff" if staff else "visitor", "people": n,
            "agree": 1 if staff else sum(r["level"] == level for r in group),
            "at": datetime.fromtimestamp(newest, timezone.utc).isoformat()}


def everywhere(con, at=None):
    """The same answer for every place that has one, for the map and the lists."""
    at = int(at or time.time())
    got = {r["destination_id"]: now(con, r["destination_id"], at) for r in
           db.rows(con, "SELECT DISTINCT destination_id FROM busy_taps WHERE status='shown' AND at>?", (at - SHOW,))}
    return {k: v for k, v in got.items() if v}

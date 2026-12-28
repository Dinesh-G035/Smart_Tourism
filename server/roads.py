"""The real road between two places, to draw a trip on the map. From OSRM, which uses OpenStreetMap roads (ODbL).

Only coordinates are sent. Each road is asked for once and then kept in the database. When the service does not
answer, the map shows a dashed straight line instead. Before launch, run your own OSRM and set ROADS_URL: the public
server is for light use only."""
import json
import os
import threading
import time
import urllib.error
import urllib.request

import busy
import db

URL = busy.setting("ROADS_URL") or "https://router.project-osrm.org"
_lock, _rest = threading.Lock(), {"until": 0, "last": 0}


def decode(s):
    """An encoded polyline as [(lat, lon)]."""
    out, i, lat, lon = [], 0, 0, 0
    while i < len(s):
        for k in (0, 1):
            shift = v = 0
            while True:
                b = ord(s[i]) - 63; i += 1
                v |= (b & 31) << shift; shift += 5
                if b < 32:
                    break
            v = ~(v >> 1) if v & 1 else v >> 1
            lat, lon = (lat + v, lon) if k == 0 else (lat, lon + v)
        out.append((lat / 1e5, lon / 1e5))
    return out


def thin(pts, tol=.00015):
    """Fewer points, never more than about 15 metres off the road (Douglas-Peucker)."""
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (y1, x1), (y2, x2) = pts[a], pts[b]
        dy, dx = y2 - y1, x2 - x1; size = dx * dx + dy * dy
        far, at = 0, None
        for i in range(a + 1, b):
            y, x = pts[i]
            t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / size)) if size else 0
            d = (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2
            if d > far:
                far, at = d, i
        if far > tol * tol:
            keep.add(at); stack += [(a, at), (at, b)]
    return [pts[i] for i in sorted(keep)]


def fetch(points):
    """One request for the whole trip. Returns a line for each leg."""
    where = ";".join(f"{lon:.5f},{lat:.5f}" for lat, lon in points)
    r = urllib.request.Request(f"{URL}/route/v1/driving/{where}?overview=false&steps=true&geometries=polyline", headers={"User-Agent": "trip-map/1.0"})
    with urllib.request.urlopen(r, timeout=8) as f:
        d = json.load(f)
    out = []
    for leg in d["routes"][0]["legs"]:
        pts = []
        for step in leg["steps"]:
            pts += [p for p in decode(step["geometry"]) if not pts or p != pts[-1]]
        out.append([[round(lon, 5), round(lat, 5)] for lat, lon in thin(pts)] if len(pts) > 1 else None)
    return out


def legs(con, points):
    """[[lon, lat], ...] for every leg between the points, or None where the road is not known."""
    keys = [f"{lat:.4f},{lon:.4f}" for lat, lon in points]
    pairs = list(zip(keys, keys[1:]))

    def saved():
        got = [db.one(con, "SELECT line FROM road_lines WHERE a=? AND b=?", p) for p in pairs]
        return [json.loads(g["line"]) if g else None for g in got]
    out = saved()
    if all(out) or os.environ.get("ROADS") == "off" or time.time() < _rest["until"]:
        return out
    with _lock:                                          # one request at a time, at most one a second
        out = saved()                                    # another visitor may just have asked for the same roads
        if all(out) or time.time() < _rest["until"]:
            return out
        time.sleep(max(0, _rest["last"] + 1 - time.time()))
        try:
            got = fetch(points)
        except Exception as e:                           # told to slow down, or not reachable: leave it alone for a while
            _rest["until"] = time.time() + (600 if isinstance(e, urllib.error.HTTPError) and e.code == 429 else 60)
            return out
        finally:
            _rest["last"] = time.time()
        con.executemany("INSERT OR REPLACE INTO road_lines VALUES(?,?,?)", [(*p, json.dumps(g)) for p, g in zip(pairs, got) if g])
        con.commit()
        return [g or o for g, o in zip(got, out)]

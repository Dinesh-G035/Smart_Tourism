"""Smart Tourism API: Flask + SQLite + LSTM."""
import csv
import io
import json
import os
import re
import secrets
import threading
import time
from collections import deque
from datetime import date, datetime, timedelta, timezone
from functools import wraps
from pathlib import Path

import jwt
from flask import Flask, Response, g, jsonify, request
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

import busy
import crowd
import db
import forecasting
import importer
import official
import openmeteo
import roads
import taps
import trip

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
app.json.sort_keys = False
CATEGORIES = ["Temples", "Beaches", "Hill Stations", "Wildlife", "Historical Places", "Cultural Places", "Nature", "Festivals/Events"]
INCIDENT_TYPES = ["overcrowding", "medical", "theft", "lost person", "unsafe area", "other"]
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE = re.compile(r"^\+?[\d\s-]{3,16}$")
_train_lock = threading.Lock()
_times = deque(maxlen=500)      # recent response times in seconds, for the 3-second goal
_retry_at = 0


class Bad(Exception):
    def __init__(self, message, code=400):
        self.message, self.code = message, code


def secret():
    if os.environ.get("JWT_SECRET"):
        return os.environ["JWT_SECRET"]
    path = db.INSTANCE / "secret.key"
    if not path.exists():
        db.INSTANCE.mkdir(parents=True, exist_ok=True)
        path.write_text(secrets.token_hex(32)); path.chmod(0o600)
    return path.read_text(encoding="utf-8")


def con():
    if "con" not in g:
        g.con = db.connect()
    return g.con


@app.before_request
def start_clock():
    g.t0 = time.perf_counter()


@app.after_request
def stop_clock(r):
    if request.path.startswith("/api/") and request.path != "/api/health" and "t0" in g:
        _times.append(time.perf_counter() - g.t0)
    return r


@app.teardown_appcontext
def close(_):
    c = g.pop("con", None)
    if c:
        c.close()


@app.errorhandler(Bad)
@app.errorhandler(taps.Refused)
def on_bad(e):
    return jsonify(success=False, message=e.message), e.code


@app.errorhandler(HTTPException)
def on_http(e):
    return jsonify(success=False, message=e.description), e.code


@app.errorhandler(Exception)
def on_error(e):
    app.logger.exception(e)
    return jsonify(success=False, message="Something went wrong on the server"), 500


def ok(code=200, **data):
    return jsonify(success=True, **data), code


def body():
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        raise Bad("Send a JSON object")
    return d


def text(d, key, label, limit=200, required=True):
    v = d.get(key)
    v = v.strip() if isinstance(v, str) else ""
    if required and not v:
        raise Bad(f"{label} is required")
    if len(v) > limit:
        raise Bad(f"{label} is too long")
    return v


def number(d, key, label, lo, hi, default=None, whole=False):
    v = d.get(key)
    if v in (None, ""):
        if default is not None:
            return default
        raise Bad(f"{label} is required")
    try:
        v = float(v)
    except (TypeError, ValueError):
        raise Bad(f"{label} must be a number")
    if not lo <= v <= hi:
        raise Bad(f"{label} must be between {lo} and {hi}")
    return int(v) if whole else v


# ---------- sign-in ----------
def token_for(uid):
    return jwt.encode({"id": uid, "exp": datetime.now(timezone.utc) + timedelta(days=7)}, secret(), algorithm="HS256")


def visitor():
    """The signed-in user, or None."""
    try:
        uid = jwt.decode(request.headers.get("Authorization", "").removeprefix("Bearer "), secret(), algorithms=["HS256"])["id"]
    except (jwt.PyJWTError, KeyError):
        return None
    return db.one(con(), "SELECT * FROM users WHERE id=?", (uid,))


def tastes(u):
    """What a user likes and where they start, for crowd.alternatives."""
    return ([c for c in (u["likes"] or "").split(",") if c], u["home"] or "") if u else ([], "")


def auth(admin=False):
    def wrap(fn):
        @wraps(fn)
        def inner(*a, **k):
            g.user = visitor()
            if not g.user:
                raise Bad("Please sign in", 401)
            if admin and g.user["role"] != "admin":
                raise Bad("Admins only", 403)
            return fn(*a, **k)
        return inner
    return wrap


def user_json(u):
    favs = [str(r["destination_id"]) for r in db.rows(con(), "SELECT destination_id FROM favorites WHERE user_id=?", (u["id"],))]
    return {"_id": str(u["id"]), "name": u["name"], "email": u["email"], "phone": u["phone"], "role": u["role"], "favorites": favs,
            "contactName": u["contact_name"], "contactPhone": u["contact_phone"], "likes": tastes(u)[0], "home": u["home"], "consentAt": u["consent_at"], "createdAt": u["created_at"]}


@app.post("/api/auth/register")
def register():
    d = body()
    name, email = text(d, "name", "Name", 60), text(d, "email", "Email", 120).lower()
    pw = d.get("password")
    if not EMAIL.match(email):
        raise Bad("Enter a valid email address")
    if not isinstance(pw, str) or not 6 <= len(pw) <= 128:
        raise Bad("Password must be 6 to 128 characters")
    if d.get("confirmPassword") not in (None, pw):
        raise Bad("Passwords do not match")
    if d.get("consent") is not True:
        raise Bad("Please agree to how we use your details")
    if db.one(con(), "SELECT id FROM users WHERE email=?", (email,)):
        raise Bad("An account with this email already exists")
    uid = con().execute("INSERT INTO users(name,email,phone,password_hash,consent_at) VALUES(?,?,?,?,strftime('%Y-%m-%dT%H:%M:%SZ','now'))",
                        (name, email, text(d, "phone", "Phone", 20, False), generate_password_hash(pw))).lastrowid
    con().commit()
    return ok(201, token=token_for(uid), user=user_json(db.one(con(), "SELECT * FROM users WHERE id=?", (uid,))))


@app.post("/api/auth/login")
def login():
    d = body()
    u = db.one(con(), "SELECT * FROM users WHERE email=?", (text(d, "email", "Email", 120).lower(),))
    if not u or not check_password_hash(u["password_hash"], str(d.get("password") or "")):
        raise Bad("Invalid email or password", 401)
    return ok(token=token_for(u["id"]), user=user_json(u))


@app.get("/api/auth/me")
@auth()
def me():
    return ok(user=user_json(g.user))


@app.put("/api/users/profile")
@auth()
def update_profile():
    d, u = body(), g.user
    vals = {"name": text(d, "name", "Name", 60) if "name" in d else u["name"]}
    for key, col in (("phone", "phone"), ("contactName", "contact_name"), ("contactPhone", "contact_phone")):
        vals[col] = text(d, key, "Value", 60, False) if key in d else u[col]
    if vals["contact_phone"] and not PHONE.match(vals["contact_phone"]):
        raise Bad("Enter a valid phone number for your contact")
    vals["likes"], vals["home"] = u["likes"], u["home"]
    if "likes" in d:
        if not isinstance(d["likes"], list) or any(c not in CATEGORIES for c in d["likes"]):
            raise Bad("Choose types from the list")
        vals["likes"] = ",".join(dict.fromkeys(d["likes"]))
    if "home" in d:
        if d["home"] and d["home"] not in crowd.CITIES:
            raise Bad("Choose a city from the list")
        vals["home"] = d["home"] or ""
    vals["password_hash"] = u["password_hash"]
    if d.get("password"):
        if not isinstance(d["password"], str) or not 6 <= len(d["password"]) <= 128:
            raise Bad("Password must be 6 to 128 characters")
        vals["password_hash"] = generate_password_hash(d["password"])
    con().execute("UPDATE users SET name=:name,phone=:phone,contact_name=:contact_name,contact_phone=:contact_phone,likes=:likes,home=:home,password_hash=:password_hash WHERE id=:id",
                  {**vals, "id": u["id"]})
    con().commit()
    return ok(user=user_json(db.one(con(), "SELECT * FROM users WHERE id=?", (u["id"],))))


@app.get("/api/users/export")
@auth()
def export_me():
    """Everything stored about the signed-in person."""
    uid = g.user["id"]
    q = lambda t, cols: db.rows(con(), f"SELECT {cols} FROM {t} WHERE user_id=?", (uid,))
    return ok(profile=user_json(g.user), trips=[{**t, "days": json.loads(t["days"])} for t in q("trips", "days,budget,created_at")],
              sos=q("sos_events", "latitude,longitude,status,created_at"), problems=q("incident_reports", "destination_id,type,details,status,created_at"),
              ratings=q("feedback", "destination_id,area,rating,comment,status,created_at"), suggestionVotes=q("suggestion_votes", "target_id,date,place_id,useful"))


@app.delete("/api/users/me")
@auth()
def delete_me():
    if not check_password_hash(g.user["password_hash"], str(body().get("password") or "")):
        raise Bad("Wrong password", 403)
    if g.user["role"] == "admin" and db.one(con(), "SELECT COUNT(*) n FROM users WHERE role='admin'")["n"] == 1:
        raise Bad("This is the only admin account, so it cannot be deleted")
    con().execute("DELETE FROM sos_events WHERE user_id=?", (g.user["id"],))      # may hold a location
    con().execute("DELETE FROM users WHERE id=?", (g.user["id"],)); con().commit()  # reports and ratings stay, without a name
    return ok()


@app.get("/api/users")
@auth(admin=True)
def users():
    got = db.rows(con(), "SELECT u.*,(SELECT COUNT(*) FROM favorites WHERE user_id=u.id) n FROM users u ORDER BY created_at DESC,id DESC")
    return ok(count=len(got), users=[{"_id": str(u["id"]), "name": u["name"], "email": u["email"], "phone": u["phone"], "role": u["role"],
                                      "favoritesCount": u["n"], "createdAt": u["created_at"]} for u in got])


# ---------- places ----------
def fresh():
    """Roll the forecast window forward once a day."""
    global _retry_at
    r = db.one(con(), "SELECT MAX(created_on) d FROM predictions")
    if r["d"] and r["d"] != str(date.today()) and time.time() > _retry_at:
        try:
            with _train_lock:
                forecasting.refresh_predictions(con())
        except Exception as e:                   # places must stay readable when the forecast part fails
            con().rollback(); _retry_at = time.time() + 600
            app.logger.warning("Forecast refresh failed: %s", e)


def place_json(d, fc=None, alerts=(), said=None):
    return {"_id": str(d["id"]), "name": d["name"], "description": d["description"], "category": d["category"], "district": d["district"],
            "address": d["address"], "latitude": d["latitude"], "longitude": d["longitude"], "image": d["image"],
            "imageCredit": json.loads(d["image_credit"]), "images": json.loads(d["images"]), "facilities": json.loads(d["facilities"]), "openingInfo": d["opening_info"],
            "bestTimeToVisit": d["best_time"], "entryFee": d["entry_fee"], "featured": bool(d["featured"]), "capacity": d["capacity"],
            "capacityIsSample": bool(d["capacity_is_sample"]), "thetaLow": d["theta_low"], "thetaHigh": d["theta_high"],
            "entryCost": d["entry_cost"], "closedDays": d["closed_days"], "hours": d["hours"], "capacitySource": d["capacity_source"], "infoUrl": d["info_url"], "createdAt": d["created_at"],
            "now": said, "forecast": fc or [], "alerts": [{"id": a["id"], "severity": a["severity"], "message": a["message"], "createdAt": a["created_at"]} for a in alerts]}


LISTED = "wikidata<>'',created_at DESC,id"          # the main places first, then the wider list by how well known they are


def places(where="", args=(), order=LISTED):
    fresh()
    _, fc = crowd.forecasts(con())
    al = {}
    for a in db.rows(con(), "SELECT * FROM alerts WHERE active=1"):
        al.setdefault(a["destination_id"], []).append(a)
    said = taps.everywhere(con())
    return [place_json(d, fc.get(d["id"]), al.get(d["id"], ()), said.get(d["id"])) for d in db.rows(con(), f"SELECT * FROM destinations {where} ORDER BY {order}", args)]


def need_place(pid):
    d = db.one(con(), "SELECT * FROM destinations WHERE id=?", (pid,))
    if not d:
        raise Bad("Destination not found", 404)
    return d


@app.get("/api/destinations")
def list_places():
    a, cond, args = request.args, [], []
    if a.get("search", "").strip():
        q = "%" + re.sub(r"([\\%_])", r"\\\1", a["search"].strip()) + "%"
        cond.append("(" + " OR ".join(f"{c} LIKE ? ESCAPE '\\'" for c in ("name", "district", "description", "address")) + ")")
        args += [q] * 4
    for key in ("category", "district"):
        if a.get(key) and a[key] != "All":
            cond.append(f"{key}=?"); args.append(a[key])
    if a.get("featured") == "true":
        cond.append("featured=1")
    order = {"name-asc": "name", "name-desc": "name DESC"}.get(a.get("sort"), LISTED)
    got = places("WHERE " + " AND ".join(cond) if cond else "", args, order)
    return ok(count=len(got), destinations=got, categories=CATEGORIES,
              districts=[r["district"] for r in db.rows(con(), "SELECT DISTINCT district FROM destinations ORDER BY district")])


def nearby(p, n=6):
    """The closest other places, with what people there say now."""
    got = [(crowd.km(p, d), d) for d in db.rows(con(), "SELECT id,name,category,district,image,latitude,longitude FROM destinations WHERE id<>?", (int(p["_id"]),))]
    said = taps.everywhere(con())
    return [{"_id": str(d["id"]), "name": d["name"], "category": d["category"], "district": d["district"], "image": d["image"], "km": round(k, 1), "now": said.get(d["id"])}
            for k, d in sorted(got, key=lambda x: x[0])[:n]]


@app.get("/api/destinations/<int:pid>")
def get_place(pid):
    need_place(pid)
    got = places("WHERE id=?", (pid,))[0]
    hist = db.rows(con(), "SELECT date,count,is_sample FROM visitor_counts WHERE destination_id=? ORDER BY date DESC LIMIT 28", (pid,))[::-1]
    fb = db.rows(con(), "SELECT area,AVG(rating) rating,COUNT(*) n,MAX(is_sample) is_sample FROM feedback WHERE destination_id=? AND status='approved' GROUP BY area", (pid,))
    notes = db.rows(con(), "SELECT area,rating,comment,created_at,is_sample FROM feedback WHERE destination_id=? AND status='approved' AND comment<>'' ORDER BY id DESC LIMIT 5", (pid,))
    end = str(date.today() + timedelta(days=forecasting.HORIZON))
    ev = db.rows(con(), "SELECT date,name,kind FROM calendar_events WHERE date BETWEEN ? AND ? AND kind<>'school' AND (district IS NULL OR district=?) ORDER BY date",
                 (str(date.today()), end, got["district"]))
    return ok(destination=got, nearby=nearby(got), history=hist, cleanliness=fb, notes=notes, events=ev,
              official=db.rows(con(), "SELECT scope,period,what,domestic,foreign_visitors,count,source,url FROM official_counts WHERE destination_id=? ORDER BY scope DESC,period", (pid,)))


@app.get("/api/destinations/<int:pid>/busy")
def busy_now(pid):
    """What people there say. Only when nobody answered is BestTime asked, because each question costs money."""
    need_place(pid)
    said = taps.now(con(), pid)
    return ok(taps=said, busy=None if said else busy.now(con(), pid))


@app.post("/api/destinations/<int:pid>/taps")
def tap(pid):
    """One answer from someone at the place. No account needed. The location is checked here and not stored."""
    place, d = need_place(pid), body()
    if d.get("level") not in taps.LEVELS:
        raise Bad("Choose how busy it is")
    device = d.get("device")
    if not isinstance(device, str) or not re.fullmatch(r"[\w-]{16,64}", device):
        raise Bad("Reload the page and try again")
    if d.get("staff"):
        if taps.staff_place(con(), str(d["staff"])) != pid:
            raise Bad("This staff link no longer works. Ask for a new one", 403)
    else:
        taps.check_near(place, number(d, "latitude", "Location", -90, 90), number(d, "longitude", "Location", -180, 180),
                        number(d, "accuracy", "Location accuracy", 0, 1e8))
    taps.add(con(), pid, d["level"], "staff" if d.get("staff") else "visitor", taps.phone(device, secret()))
    return ok(201, taps=taps.now(con(), pid))


@app.get("/api/admin/staff-links")
@auth(admin=True)
def staff_links():
    return ok(links=db.rows(con(), "SELECT s.destination_id id,s.code,s.created_at,d.name place FROM staff_links s JOIN destinations d ON d.id=s.destination_id ORDER BY d.name"))


@app.post("/api/admin/staff-links/<int:pid>")
@auth(admin=True)
def new_staff_link(pid):
    """A new link replaces the old one, which stops working."""
    need_place(pid)
    con().execute("INSERT OR REPLACE INTO staff_links(destination_id,code) VALUES(?,?)", (pid, secrets.token_urlsafe(16))); con().commit()
    return ok(201)


@app.delete("/api/admin/staff-links/<int:pid>")
@auth(admin=True)
def end_staff_link(pid):
    con().execute("DELETE FROM staff_links WHERE destination_id=?", (pid,)); con().commit()
    return ok()


@app.get("/api/state")
def state_totals():
    return ok(**official.DATA["state"])


def place_values(d):
    cat = text(d, "category", "Category")
    if cat not in CATEGORIES:
        raise Bad("Choose a category from the list")

    def items(k):
        v = d.get(k) or []
        v = v.split(",") if isinstance(v, str) else v
        return [str(x).strip() for x in v if str(x).strip()][:20]
    img = text(d, "image", "Image", 500)
    if any(not re.match(r"^(https?://|/places/[\w.-]+$)", u) for u in [img, *items("images")]):
        raise Bad("Image links must start with http:// or https://")
    lo, hi = number(d, "thetaLow", "Moderate from", 0.05, 2, .5), number(d, "thetaHigh", "High from", 0.05, 2, .8)
    if lo >= hi:
        raise Bad("'Moderate from' must be lower than 'High from'")
    closed = str(d.get("closedDays") or "").strip()
    if closed and not re.fullmatch(r"[0-6](,[0-6])*", closed):
        raise Bad("Closed days are not valid")
    hours = str(d.get("hours") or "").replace(" ", "")
    if hours and any(not crowd.HOURS.match(p) or p[:5] >= p[6:] for p in hours.split(",")):
        raise Bad("Write opening times like 06:00-12:30,16:00-20:30")
    cap = number(d, "capacity", "Daily capacity", 1, 10_000_000, whole=True) if d.get("capacity") not in (None, "") else None
    return {"name": text(d, "name", "Name", 100), "description": text(d, "description", "Description", 3000), "category": cat,
            "district": text(d, "district", "District", 60), "address": text(d, "address", "Address", 300),
            "latitude": number(d, "latitude", "Latitude", -90, 90), "longitude": number(d, "longitude", "Longitude", -180, 180),
            "image": img, "images": json.dumps(items("images") or [img]), "facilities": json.dumps(items("facilities")),
            "opening_info": text(d, "openingInfo", "Hours", 200, False), "best_time": text(d, "bestTimeToVisit", "Best time", 200, False),
            "entry_fee": text(d, "entryFee", "Entry fee", 200, False), "featured": int(d.get("featured") in (True, "true")),
            "capacity": cap, "theta_low": lo, "theta_high": hi, "entry_cost": number(d, "entryCost", "Entry cost", 0, 100000, 0, True), "closed_days": closed, "hours": hours,
            "capacity_source": text(d, "capacitySource", "Who agreed the capacity", 200, False)}


@app.post("/api/destinations")
@auth(admin=True)
def create_place():
    v = place_values(body())
    pid = con().execute(f"INSERT INTO destinations({','.join(v)}) VALUES({','.join('?' * len(v))})", list(v.values())).lastrowid
    con().commit()
    return ok(201, destination=places("WHERE id=?", (pid,))[0])


@app.put("/api/destinations/<int:pid>")
@auth(admin=True)
def update_place(pid):
    old = need_place(pid)
    v = place_values({**place_json(old), **body()})
    v["capacity_is_sample"] = old["capacity_is_sample"] if v["capacity"] == old["capacity"] else 0
    if v["image"] != old["image"]:
        v["image_credit"] = "{}"          # the old photographer did not take the new photo
    con().execute(f"UPDATE destinations SET {','.join(k + '=?' for k in v)} WHERE id=?", [*v.values(), pid])
    con().commit()
    return ok(destination=places("WHERE id=?", (pid,))[0])


@app.delete("/api/destinations/<int:pid>")
@auth(admin=True)
def delete_place(pid):
    need_place(pid)
    con().execute("DELETE FROM destinations WHERE id=?", (pid,)); con().commit()
    return ok()


@app.get("/api/destinations/<int:pid>/alternatives")
def get_alternatives(pid):
    need_place(pid); fresh()
    a = request.args
    try:
        day = str(date.fromisoformat(a.get("date") or str(date.today())))
    except ValueError:
        raise Bad("Date must be YYYY-MM-DD")
    u = visitor()
    votes = {r["place_id"]: bool(r["useful"]) for r in db.rows(con(), "SELECT place_id,useful FROM suggestion_votes WHERE user_id=? AND target_id=? AND date=?", (u["id"], pid, day))} if u else {}
    return ok(date=day, votes=votes, **crowd.alternatives(con(), pid, day, *tastes(u)))


@app.post("/api/destinations/<int:pid>/alternatives/vote")
@auth()
def vote(pid):
    """Was this suggestion useful? Feeds Top-3 relevance and MRR."""
    need_place(pid); d = body()
    try:
        day = str(date.fromisoformat(d.get("date") or ""))
    except (TypeError, ValueError):
        raise Bad("Date must be YYYY-MM-DD")
    shown = [p["id"] for p in crowd.alternatives(con(), pid, day, *tastes(g.user))["places"]]
    if d.get("place") not in shown or not isinstance(d.get("useful"), bool):
        raise Bad("That place was not suggested")
    con().execute("INSERT OR REPLACE INTO suggestion_votes VALUES(?,?,?,?,?,?)", (g.user["id"], pid, day, d["place"], shown.index(d["place"]) + 1, int(d["useful"])))
    con().commit()
    return ok(201)


@app.get("/api/users/favorites")
@auth()
def favs():
    got = places("WHERE id IN(SELECT destination_id FROM favorites WHERE user_id=?)", (g.user["id"],))
    return ok(count=len(got), favorites=got)


@app.post("/api/users/favorites/<int:pid>")
@auth()
def add_fav(pid):
    need_place(pid)
    con().execute("INSERT OR IGNORE INTO favorites VALUES(?,?)", (g.user["id"], pid)); con().commit()
    return ok(favorites=user_json(g.user)["favorites"])


@app.delete("/api/users/favorites/<int:pid>")
@auth()
def del_fav(pid):
    con().execute("DELETE FROM favorites WHERE user_id=? AND destination_id=?", (g.user["id"], pid)); con().commit()
    return ok(favorites=user_json(g.user)["favorites"])


# ---------- trips ----------
def id_list(v, most=28):
    try:
        return list(dict.fromkeys(int(i) for i in v or ()))[:most]
    except (TypeError, ValueError):
        raise Bad("Choose places from the list")


def trip_ask(d):
    """The traveller's answers, checked. The same shape is used to plan a trip and to keep it."""
    if d.get("from") not in trip.CITIES:
        raise Bad("Choose where you start")
    to = text(d, "to", "Where to", required=False)
    if to.startswith("place:"):
        need_place(int(to[6:]) if to[6:].isdecimal() else 0)
    elif to and not db.one(con(), "SELECT 1 x FROM destinations WHERE district=?", (to,)):
        raise Bad("Choose a place or district from the list")
    try:
        start = date.fromisoformat(d.get("date") or "")
        h, m = (d.get("time") or "").split(":"); leave = int(h) * 60 + int(m)
    except (AttributeError, TypeError, ValueError):
        raise Bad("Choose the date and time you leave")
    if not 0 <= leave < 24 * 60:
        raise Bad("Choose the date and time you leave")
    for k, allowed, say in (("crowd", trip.CROWD, "Choose how much crowd is fine"), ("by", ("bus", "taxi", "own"), "Choose how you travel")):
        if d.get(k) not in allowed:
            raise Bad(say)
    likes = [c for c in d.get("likes") or () if c in CATEGORIES] if isinstance(d.get("likes") or [], list) else []
    return {"from": d["from"], "to": to, "date": str(start), "time": leave, "days": number(d, "days", "Days", 1, trip.MAX_DAYS, whole=True), "budget": number(d, "budget", "Budget", 0, 10_000_000, whole=True),
            "crowd": d["crowd"], "by": d["by"], "people": number(d, "people", "People", 1, 20, 2, whole=True), "room": number(d, "room", "Room price", 0, 100_000, trip.PRICE["room"], whole=True),
            "likes": likes, "places": id_list(d.get("places"), trip.MAX_DAYS * trip.MAX_STOPS), "skip": id_list(d.get("skip"), 60), "pick": next(iter(id_list([d["pick"]] if d.get("pick") else [], 1)), None)}


def planner_ask():
    ask = trip_ask(body())
    if not date.today() <= date.fromisoformat(ask["date"]) <= date.today() + timedelta(days=365):
        raise Bad("Choose a date from today, up to a year ahead")
    now = datetime.now(busy.IST)
    if ask["date"] == str(now.date()) and ask["time"] < now.hour * 60 + now.minute - 5:
        raise Bad("That time has passed. Choose a later time")
    if not ask["likes"]:
        ask["likes"] = tastes(visitor())[0]
    return ask


@app.post("/api/planner")
def planner():
    fresh()
    return ok(rates=trip.PRICE, **trip.suggest(con(), planner_ask()))


@app.post("/api/planner/around")
def planner_around():
    fresh()
    return ok(**trip.around(con(), planner_ask()))


@app.post("/api/planner/nearby")
def planner_nearby():
    d = body(); ask = trip_ask(d)
    try:
        days = [(str(date.fromisoformat(x["date"])), id_list(x["stops"])) for x in d["trip"]][:trip.MAX_DAYS]
    except (KeyError, TypeError, ValueError):
        raise Bad("Choose a trip first")
    if not ask["likes"]:
        ask["likes"] = tastes(visitor())[0]
    return ok(places=trip.nearby(con(), ask, days))


@app.post("/api/planner/roads")
def planner_roads():
    """The roads of a trip, for the map: from the start city to each stop in order, and home again."""
    d = body(); ids = id_list(d.get("stops"), trip.MAX_DAYS * trip.MAX_STOPS)
    if d.get("from") not in trip.CITIES or not ids:
        raise Bad("Choose a trip first")
    at = {r["id"]: (r["latitude"], r["longitude"]) for r in db.rows(con(), f"SELECT id,latitude,longitude FROM destinations WHERE id IN ({','.join('?' * len(ids))})", ids)}
    home = trip.CITIES[d["from"]]
    return ok(home=[home[1], home[0]], legs=roads.legs(con(), [home, *(at[i] for i in ids if i in at), home]))


OLD_ASK = {"from": "", "to": "", "time": 9 * 60, "crowd": "some", "by": "bus", "people": 2, "room": trip.PRICE["room"], "likes": [], "places": [], "skip": []}


def trip_json(t):
    days = [(d["date"], d["stops"]) for d in json.loads(t["days"])]
    got = trip.review(con(), {**OLD_ASK, **json.loads(t["ask"] or "{}"), "budget": t["budget"], "days": len(days)}, days)
    return got and {"id": t["id"], "createdAt": t["created_at"], **got}


def my_trip(tid):
    t = db.one(con(), "SELECT * FROM trips WHERE id=? AND user_id=?", (tid, g.user["id"]))
    if not t:
        raise Bad("Trip not found", 404)
    return t


@app.get("/api/trips")
@auth()
def trips():
    fresh()
    today = str(date.today())
    got = [trip_json(t) for t in db.rows(con(), "SELECT * FROM trips WHERE user_id=? ORDER BY id DESC", (g.user["id"],)) if max(d["date"] for d in json.loads(t["days"])) >= today]
    return ok(trips=sorted((t for t in got if t), key=lambda t: t["days"][0]["date"]))


@app.post("/api/trips")
@auth()
def save_trip():
    """Keeps the answers and the chosen places. Times, crowd and cost are worked out again on every visit."""
    d, days, seen = body(), [], set()
    try:
        for x in d["days"]:
            days.append({"date": str(date.fromisoformat(x["date"])), "stops": [int(i) for i in x["stops"]]})
    except (KeyError, TypeError, ValueError):
        raise Bad("Plan the trip first")
    for i in (i for x in days for i in x["stops"]):
        need_place(i)
        if i in seen:
            raise Bad("Each place can be in the trip once")
        seen.add(i)
    days.sort(key=lambda x: x["date"])
    if not 1 <= len(days) <= trip.MAX_DAYS or not seen or any(len(x["stops"]) > trip.MAX_STOPS for x in days) or len({x["date"] for x in days}) != len(days) \
            or (date.fromisoformat(days[-1]["date"]) - date.fromisoformat(days[0]["date"])).days >= trip.MAX_DAYS:
        raise Bad("Plan the trip first")
    ask = trip_ask({**d["ask"], "date": days[0]["date"], "days": len(days)}) if isinstance(d.get("ask"), dict) else {}
    if db.one(con(), "SELECT COUNT(*) n FROM trips WHERE user_id=?", (g.user["id"],))["n"] >= 20:
        raise Bad("You have 20 saved trips. Delete one first")
    tid = con().execute("INSERT INTO trips(user_id,days,budget,ask) VALUES(?,?,?,?)", (g.user["id"], json.dumps(days), number(d, "budget", "Budget", 0, 10_000_000, whole=True), json.dumps(ask))).lastrowid
    con().commit()
    return ok(201, trip=trip_json(my_trip(tid)))


@app.patch("/api/trips/<int:tid>")
@auth()
def swap_stop(tid):
    """Replace one stop with another place on the same day."""
    t, d = my_trip(tid), body()
    days = json.loads(t["days"]); new = int(number(d, "to", "Place", 1, 1e9)); need_place(new)
    if any(new in x["stops"] for x in days):
        raise Bad("That place is already in the trip")
    spot = next((x for x in days if d.get("from") in x["stops"]), None)
    if not spot:
        raise Bad("That stop is not in the trip")
    spot["stops"][spot["stops"].index(d["from"])] = new
    con().execute("UPDATE trips SET days=? WHERE id=?", (json.dumps(days), tid)); con().commit()
    return ok(trip=trip_json(my_trip(tid)))


@app.delete("/api/trips/<int:tid>")
@auth()
def delete_trip(tid):
    my_trip(tid)
    con().execute("DELETE FROM trips WHERE id=?", (tid,)); con().commit()
    return ok()


@app.get("/api/tours")
def tours():
    return ok(tours=[{**t, "stops": json.loads(t["stops"]), "includes": json.loads(t["includes"]), "is_sample": bool(t["is_sample"])}
                     for t in db.rows(con(), "SELECT * FROM tour_packages ORDER BY price")])


def tour_values(d):
    split = lambda k: [str(x).strip() for x in (d.get(k).split(",") if isinstance(d.get(k), str) else d.get(k) or []) if str(x).strip()][:12]
    url, start = text(d, "booking_url", "Booking link", 500, False), text(d, "start_time", "Start time", 5)
    if url and not re.match(r"^https://[^\s]+$", url):
        raise Bad("The booking link must start with https://")
    if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", start):
        raise Bad("Start time must look like 06:30")
    if not split("stops"):
        raise Bad("Add at least one place")
    return {"operator": text(d, "operator", "Operator", 80), "name": text(d, "name", "Tour name", 80), "price": number(d, "price", "Price", 1, 10_000_000, whole=True),
            "days": number(d, "days", "Days", 1, 30, whole=True), "start_time": start, "stops": json.dumps(split("stops")), "includes": json.dumps(split("includes")), "booking_url": url}


@app.post("/api/admin/tours")
@auth(admin=True)
def add_tour():
    v = tour_values(body())
    con().execute(f"INSERT INTO tour_packages({','.join(v)}) VALUES({','.join('?' * len(v))})", list(v.values())); con().commit()
    return ok(201)


@app.delete("/api/admin/tours/<int:tid>")
@auth(admin=True)
def delete_tour(tid):
    con().execute("DELETE FROM tour_packages WHERE id=?", (tid,)); con().commit()
    return ok()


# ---------- calendar ----------
@app.get("/api/admin/events")
@auth(admin=True)
def list_events():
    return ok(events=db.rows(con(), "SELECT * FROM calendar_events WHERE date>=? AND kind<>'school' GROUP BY date,name,district ORDER BY date,id LIMIT 200", (str(date.today()),)),
              districts=[r["district"] for r in db.rows(con(), "SELECT DISTINCT district FROM destinations ORDER BY district")])


def redo_forecast():
    with _train_lock:
        forecasting.refresh_predictions(con())


@app.post("/api/admin/events")
@auth(admin=True)
def add_event():
    d = body()
    try:
        first = date.fromisoformat(d.get("date") or ""); last = date.fromisoformat(d.get("end") or d["date"])
    except (TypeError, ValueError):
        raise Bad("Choose the dates")
    if not 0 <= (last - first).days <= 30:
        raise Bad("An event can last 1 to 31 days")
    if d.get("kind") not in ("public", "festival"):
        raise Bad("Choose holiday or festival")
    name, where = text(d, "name", "Name", 80), text(d, "district", "District", 60, False) or None
    con().executemany("INSERT INTO calendar_events(date,name,kind,district) VALUES(?,?,?,?)",
                      [(str(first + timedelta(days=n)), name, d["kind"], where) for n in range((last - first).days + 1)])
    con().commit(); redo_forecast()              # the forecast changes at once
    return ok(201)


@app.delete("/api/admin/events/<int:eid>")
@auth(admin=True)
def delete_event(eid):
    # Pongal is stored as a holiday and as a festival; remove both together
    con().execute("DELETE FROM calendar_events WHERE (date,name) IN(SELECT date,name FROM calendar_events WHERE id=?)", (eid,)); con().commit(); redo_forecast()
    return ok()


# ---------- safety ----------
def recent(table, cond, args, minutes=10):
    return db.one(con(), f"SELECT id FROM {table} WHERE {cond} AND created_at>strftime('%Y-%m-%dT%H:%M:%SZ','now','-{minutes} minutes')", args)


@app.post("/api/sos")
@auth()
def sos():
    d = body()
    lat = lng = None
    if d.get("shareLocation") is True:          # off unless the person turned it on
        lat, lng = number(d, "latitude", "Latitude", -90, 90), number(d, "longitude", "Longitude", -180, 180)
    old = recent("sos_events", "user_id=? AND status='open'", (g.user["id"],))
    if old:                                      # repeat press updates the same alert
        if lat is not None:
            con().execute("UPDATE sos_events SET latitude=?,longitude=? WHERE id=?", (lat, lng, old["id"]))
        sid = old["id"]
    else:
        sid = con().execute("INSERT INTO sos_events(user_id,latitude,longitude) VALUES(?,?,?)", (g.user["id"], lat, lng)).lastrowid
    con().commit()
    return ok(201, id=sid, locationShared=lat is not None)


@app.post("/api/incidents")
@auth()
def report_incident():
    d = body()
    kind, details = d.get("type"), text(d, "details", "What happened", 1000)
    if kind not in INCIDENT_TYPES:
        raise Bad("Choose what happened")
    pid = int(number(d, "destination", "Place", 1, 1e9)); need_place(pid)
    if recent("incident_reports", "user_id=? AND destination_id=? AND type=?", (g.user["id"], pid, kind)):
        raise Bad("You already reported this a few minutes ago", 409)
    con().execute("INSERT INTO incident_reports(user_id,destination_id,type,details) VALUES(?,?,?,?)", (g.user["id"], pid, kind, details))
    con().commit()
    return ok(201)


@app.get("/api/incidents/mine")
@auth()
def my_incidents():
    return ok(incidents=db.rows(con(), "SELECT i.id,i.type,i.status,i.created_at,d.name place FROM incident_reports i JOIN destinations d ON d.id=i.destination_id WHERE i.user_id=? ORDER BY i.id DESC LIMIT 10", (g.user["id"],)))


@app.post("/api/destinations/<int:pid>/feedback")
@auth()
def give_feedback(pid):
    need_place(pid); d = body()
    if d.get("area") not in ("public areas", "accommodation", "transport", "restaurants"):
        raise Bad("Choose what you are rating")
    if recent("feedback", "user_id=? AND destination_id=? AND area=?", (g.user["id"], pid, d["area"]), 1440):
        raise Bad("You already rated this today", 409)
    con().execute("INSERT INTO feedback(user_id,destination_id,area,rating,comment) VALUES(?,?,?,?,?)",
                  (g.user["id"], pid, d["area"], number(d, "rating", "Rating", 1, 5, whole=True), text(d, "comment", "Comment", 500, False)))
    con().commit()
    return ok(201)


# ---------- admin ----------
def suggestion_quality():
    """Top-3 relevance and mean reciprocal rank, from tourists' own 'useful?' answers."""
    lists = {}
    for r in db.rows(con(), "SELECT * FROM suggestion_votes ORDER BY rank"):
        lists.setdefault((r["user_id"], r["target_id"], r["date"]), []).append((r["rank"], r["useful"]))
    first = [next((k for k, u in v if u), None) for v in lists.values()]
    return {"n": len(first), "top3": sum(1 for k in first if k and k <= 3) / len(first), "mrr": sum(1 / k for k in first if k) / len(first)} if first else {"n": 0}


def last_run():
    done = db.one(con(), "SELECT * FROM model_runs WHERE status='done' ORDER BY id DESC LIMIT 1")
    last = db.one(con(), "SELECT status,error,created_at FROM model_runs ORDER BY id DESC LIMIT 1")
    return (json.loads(done["metrics"]) if done else None), (done or {}).get("created_at"), last


@app.get("/api/admin/overview")
@auth(admin=True)
def overview():
    metrics, trained_at, last = last_run()
    n = lambda q: db.one(con(), "SELECT COUNT(*) n FROM " + q)["n"]
    bench = [Path(__file__).parent / f"data/benchmark_{k}.json" for k in ("valley", "zoo")]
    speed = sorted(_times)
    return ok(places=places(order="name"), yearly=[str(r["id"]) for r in db.rows(con(), "SELECT DISTINCT destination_id id FROM official_counts WHERE scope='place'")], suggestions=suggestion_quality(), speed={"p95": round(speed[int(len(speed) * .95)], 3), "n": len(speed)} if speed else None, realChecks=[json.loads(b.read_text(encoding="utf-8")) for b in bench if b.exists()], model=metrics, trainedAt=trained_at, lastRun=last,
              counts={"tourists": n("users WHERE role='tourist'"), "sos": n("sos_events WHERE status='open'"),
                      "incidents": n("incident_reports WHERE status IN('new','reviewing')"), "feedback": n("feedback WHERE status='pending'")})


@app.get("/api/admin/data")
@auth(admin=True)
def data_status():
    got = db.rows(con(), """SELECT d.id,d.name,d.category,COUNT(v.date) days,MIN(v.date) first,MAX(v.date) last,COALESCE(MAX(v.is_sample),0) is_sample,
        COALESCE(SUM(v.flag<>''),0) flagged FROM destinations d LEFT JOIN visitor_counts v ON v.destination_id=d.id GROUP BY d.id ORDER BY d.name""")
    months = {}
    for r in db.rows(con(), "SELECT destination_id id,substr(date,1,7) m,COUNT(*) n FROM visitor_counts GROUP BY 1,2"):
        months.setdefault(r["id"], {})[r["m"]] = r["n"]
    for r in got:
        r["months"], r["is_sample"], r["enough"] = months.get(r["id"], {}), bool(r["is_sample"]), r["days"] >= forecasting.MIN_DAYS
    return ok(places=got, minDays=forecasting.MIN_DAYS, lastRun=last_run()[2])


@app.post("/api/admin/import")
@auth(admin=True)
def import_counts():
    f = request.files.get("file")
    if not f:
        raise Bad("Choose a CSV file")
    try:
        good, problems = importer.validate(f.read().decode("utf-8-sig"), db.rows(con(), "SELECT id,name FROM destinations"))
    except UnicodeDecodeError:
        raise Bad("Save the file as CSV (UTF-8) and try again")
    except (ValueError, csv.Error) as e:
        raise Bad(str(e))
    kinds = {}
    for p in problems:
        kinds[p["kind"]] = kinds.get(p["kind"], 0) + 1
    ids = {r["destination_id"] for r in good}
    save = request.form.get("save") == "true"
    if save:
        for pid in ids:                          # real counts never mix with sample counts
            con().execute("DELETE FROM visitor_counts WHERE destination_id=? AND is_sample=1", (pid,))
            con().execute("DELETE FROM predictions WHERE destination_id=?", (pid,))
        con().executemany("INSERT OR REPLACE INTO visitor_counts VALUES(:destination_id,:date,:count,:source,0,:flag)", good)
        con().commit(); redo_forecast()          # simple forecast until the model is trained again
    return ok(saved=save, accepted=len(good), places=len(ids), outliers=sum(1 for r in good if r["flag"]), rejected=len(problems),
              kinds=kinds, problems=problems[:50])


@app.post("/api/admin/train")
@auth(admin=True)
def start_training():
    if not _train_lock.acquire(blocking=False):
        raise Bad("Training is already running", 409)

    def work():
        c = db.connect()
        try:
            missed = openmeteo.update(c)
            if missed:
                app.logger.warning("No new weather for: %s", ", ".join(missed))
            forecasting.train(c)
        except Exception as e:                   # stored on the run and shown to the admin
            app.logger.warning("Training failed: %s", e)
        finally:
            c.close(); _train_lock.release()
    threading.Thread(target=work, daemon=True).start()
    return ok(202)


@app.get("/api/admin/reports")
@auth(admin=True)
def reports():
    c = con()
    return ok(sos=db.rows(c, "SELECT s.*,u.name user,u.phone FROM sos_events s LEFT JOIN users u ON u.id=s.user_id ORDER BY s.status='closed',s.id DESC LIMIT 100"),
              incidents=db.rows(c, "SELECT i.*,u.name user,d.name place FROM incident_reports i LEFT JOIN users u ON u.id=i.user_id JOIN destinations d ON d.id=i.destination_id ORDER BY i.id DESC LIMIT 200"),
              feedback=db.rows(c, "SELECT f.*,u.name user,d.name place FROM feedback f LEFT JOIN users u ON u.id=f.user_id JOIN destinations d ON d.id=f.destination_id ORDER BY f.id DESC LIMIT 200"),
              taps=db.rows(c, "SELECT t.id,t.level,t.by,t.status,strftime('%Y-%m-%dT%H:%M:%SZ',t.at,'unixepoch') created_at,d.name place FROM busy_taps t JOIN destinations d ON d.id=t.destination_id ORDER BY t.at DESC,t.id DESC LIMIT 200"),
              alerts=db.rows(c, "SELECT a.*,d.name place FROM alerts a JOIN destinations d ON d.id=a.destination_id ORDER BY a.active DESC,a.id DESC LIMIT 100"))


@app.patch("/api/admin/<kind>/<int:rid>")
@auth(admin=True)
def review(kind, rid):
    allowed = {"incidents": ("incident_reports", ("new", "reviewing", "resolved", "rejected")),
               "feedback": ("feedback", ("pending", "approved", "rejected")), "sos": ("sos_events", ("open", "closed")), "taps": ("busy_taps", ("shown", "removed"))}
    if kind not in allowed:
        raise Bad("Not found", 404)
    table, states = allowed[kind]
    status = body().get("status")
    if status not in states:
        raise Bad("Unknown status")
    if not con().execute(f"UPDATE {table} SET status=? WHERE id=?", (status, rid)).rowcount:
        raise Bad("Not found", 404)
    if kind == "sos" and status == "closed":         # the location is no longer needed
        con().execute("UPDATE sos_events SET latitude=NULL,longitude=NULL WHERE id=?", (rid,))
    if kind == "incidents":
        con().execute("UPDATE incident_reports SET reviewer_id=? WHERE id=?", (g.user["id"], rid))
    con().commit()
    return ok()


@app.post("/api/admin/alerts")
@auth(admin=True)
def add_alert():
    d = body()
    pid = int(number(d, "destination", "Place", 1, 1e9)); need_place(pid)
    if d.get("severity") not in ("info", "warning", "danger"):
        raise Bad("Choose how serious it is")
    con().execute("INSERT INTO alerts(destination_id,severity,message) VALUES(?,?,?)", (pid, d["severity"], text(d, "message", "Message", 200)))
    con().commit()
    return ok(201)


@app.delete("/api/admin/alerts/<int:aid>")
@auth(admin=True)
def end_alert(aid):
    con().execute("UPDATE alerts SET active=0 WHERE id=?", (aid,)); con().commit()
    return ok()


# ---------- CSV reports ----------
def as_csv(name, rows):
    out = io.StringIO()
    if rows:
        w = csv.DictWriter(out, rows[0].keys()); w.writeheader()
        for r in rows:                           # stop spreadsheets running text as formulas
            w.writerow({k: "'" + v if isinstance(v, str) and v[:1] in "=+-@\t\r" and v else v for k, v in r.items()})
    return Response(out.getvalue(), mimetype="text/csv", headers={"Content-Disposition": f"attachment; filename={name}.csv"})


@app.get("/api/reports/forecast.csv")
def forecast_csv():
    fresh()
    dests, fc = crowd.forecasts(con())
    return as_csv("forecast", [{"place": dests[i]["name"], "date": f["date"], "expected_visitors": f["predicted_count"],
                                "percent_of_capacity": round(f["occupancy"] * 100) if f["occupancy"] is not None else "", "level": f["level"] or "",
                                "data": "[Sample]" if f["is_sample"] else "Recorded"} for i, v in fc.items() for f in v])


@app.get("/api/reports/<kind>.csv")
@auth(admin=True)
def admin_csv(kind):
    q = {"incidents": "SELECT d.name place,i.type,i.details,i.status,i.created_at FROM incident_reports i JOIN destinations d ON d.id=i.destination_id ORDER BY i.id",
         "feedback": "SELECT d.name place,f.area,f.rating,f.comment,f.status,f.created_at FROM feedback f JOIN destinations d ON d.id=f.destination_id ORDER BY f.id"}.get(kind)
    if not q:
        raise Bad("Not found", 404)
    return as_csv(kind, db.rows(con(), q))


@app.get("/api/health")
def health():
    return ok(status="online", stack="Flask, SQLite, PyTorch LSTM")


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 5000)), threaded=True)

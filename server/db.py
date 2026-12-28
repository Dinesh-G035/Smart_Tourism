"""SQLite storage. One file, created on first run, upgraded in place."""
import json
import os
import sqlite3
from pathlib import Path

INSTANCE = Path(os.environ.get("SMART_TOURISM_DATA", Path(__file__).parent / "instance"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, phone TEXT DEFAULT '',
  password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'tourist' CHECK(role IN('tourist','admin')),
  contact_name TEXT DEFAULT '', contact_phone TEXT DEFAULT '',
  likes TEXT DEFAULT '', home TEXT DEFAULT '', consent_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS destinations(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
  district TEXT NOT NULL, address TEXT NOT NULL, latitude REAL NOT NULL, longitude REAL NOT NULL,
  image TEXT NOT NULL, image_credit TEXT DEFAULT '{}', images TEXT DEFAULT '[]', facilities TEXT DEFAULT '[]',
  opening_info TEXT DEFAULT '', best_time TEXT DEFAULT '', entry_fee TEXT DEFAULT '',
  featured INTEGER DEFAULT 0,
  capacity INTEGER, capacity_is_sample INTEGER DEFAULT 0,
  theta_low REAL NOT NULL DEFAULT 0.5, theta_high REAL NOT NULL DEFAULT 0.8,
  entry_cost INTEGER DEFAULT 0, closed_days TEXT DEFAULT '',
  hours TEXT DEFAULT '', capacity_source TEXT DEFAULT '', wikidata TEXT DEFAULT '', info_url TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS favorites(
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  destination_id INTEGER REFERENCES destinations(id) ON DELETE CASCADE, PRIMARY KEY(user_id,destination_id));
CREATE TABLE IF NOT EXISTS visitor_counts(
  destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  date TEXT NOT NULL, count INTEGER NOT NULL CHECK(count>=0), source TEXT NOT NULL,
  is_sample INTEGER NOT NULL DEFAULT 0, flag TEXT DEFAULT '', PRIMARY KEY(destination_id,date));
CREATE TABLE IF NOT EXISTS official_counts(
  destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK(scope IN('place','district')), period TEXT NOT NULL, what TEXT NOT NULL,
  domestic INTEGER, foreign_visitors INTEGER, count INTEGER NOT NULL, source TEXT NOT NULL, url TEXT NOT NULL,
  PRIMARY KEY(destination_id,scope,period));
CREATE TABLE IF NOT EXISTS busy_venues(
  destination_id INTEGER PRIMARY KEY REFERENCES destinations(id) ON DELETE CASCADE,
  venue_id TEXT, venue_name TEXT, week TEXT, problem TEXT DEFAULT '', checked_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS busy_readings(
  id INTEGER PRIMARY KEY, destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  live INTEGER, usual INTEGER, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS busy_taps(
  id INTEGER PRIMARY KEY, destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK(level IN('low','moderate','high')), by TEXT NOT NULL CHECK(by IN('visitor','staff')),
  who TEXT NOT NULL, at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'shown' CHECK(status IN('shown','removed')));
CREATE INDEX IF NOT EXISTS busy_taps_place ON busy_taps(destination_id,at);
CREATE TABLE IF NOT EXISTS staff_links(
  destination_id INTEGER PRIMARY KEY REFERENCES destinations(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS calendar_events(
  id INTEGER PRIMARY KEY, date TEXT NOT NULL, name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN('public','festival','school')), district TEXT);
CREATE TABLE IF NOT EXISTS road_lines(
  a TEXT NOT NULL, b TEXT NOT NULL, line TEXT NOT NULL, PRIMARY KEY(a,b));
CREATE TABLE IF NOT EXISTS weather_records(
  destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  date TEXT NOT NULL, temperature REAL, rainfall REAL, source TEXT NOT NULL, PRIMARY KEY(destination_id,date));
CREATE TABLE IF NOT EXISTS predictions(
  destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  date TEXT NOT NULL, predicted_count INTEGER NOT NULL, is_sample INTEGER NOT NULL,
  created_on TEXT NOT NULL, method TEXT NOT NULL DEFAULT 'lstm', PRIMARY KEY(destination_id,date));
CREATE TABLE IF NOT EXISTS model_runs(
  id INTEGER PRIMARY KEY, status TEXT NOT NULL, metrics TEXT, error TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS alerts(
  id INTEGER PRIMARY KEY, destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK(severity IN('info','warning','danger')), message TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS incident_reports(
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  destination_id INTEGER REFERENCES destinations(id) ON DELETE CASCADE, type TEXT NOT NULL, details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN('new','reviewing','resolved','rejected')),
  reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS sos_events(
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  latitude REAL, longitude REAL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS feedback(
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK(area IN('public areas','accommodation','transport','restaurants')),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comment TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),
  is_sample INTEGER DEFAULT 0, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS tour_packages(
  id INTEGER PRIMARY KEY, operator TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL, days INTEGER NOT NULL,
  start_time TEXT DEFAULT '', stops TEXT DEFAULT '[]', includes TEXT DEFAULT '[]',
  booking_url TEXT DEFAULT '', is_sample INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS trips(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  days TEXT NOT NULL, budget INTEGER NOT NULL, ask TEXT DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')));
CREATE TABLE IF NOT EXISTS suggestion_votes(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE, date TEXT NOT NULL,
  place_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL, useful INTEGER NOT NULL, PRIMARY KEY(user_id,target_id,date,place_id));
"""
# columns added after the first release: table, column, definition
ADDED = [("users", "likes", "TEXT DEFAULT ''"), ("users", "home", "TEXT DEFAULT ''"), ("users", "consent_at", "TEXT"),
         ("destinations", "hours", "TEXT DEFAULT ''"), ("destinations", "capacity_source", "TEXT DEFAULT ''"),
         ("destinations", "wikidata", "TEXT DEFAULT ''"), ("destinations", "info_url", "TEXT DEFAULT ''"),
         ("predictions", "method", "TEXT NOT NULL DEFAULT 'lstm'"), ("trips", "ask", "TEXT DEFAULT '{}'")]
VERSION = 8          # raise this when SCHEMA or ADDED changes


def upgrade(con):
    for table, col, kind in ADDED:
        if col in {r["name"] for r in con.execute(f"PRAGMA table_info({table})")}:
            continue
        try:
            con.execute(f"ALTER TABLE {table} ADD COLUMN {col} {kind}")
        except sqlite3.OperationalError as e:
            if "duplicate column" not in str(e):     # another request upgraded it first
                raise
        if col == "hours":
            for d in json.loads((Path(__file__).parent / "data/destinations.json").read_text(encoding="utf-8")):
                con.execute("UPDATE destinations SET hours=? WHERE name=? AND hours=''", (d["hours"], d["name"]))
    con.commit()


def connect():
    INSTANCE.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(INSTANCE / "smart_tourism.db", timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    if con.execute("PRAGMA user_version").fetchone()[0] < VERSION:
        con.executescript(SCHEMA); upgrade(con)
        con.execute(f"PRAGMA user_version={VERSION}")
    return con


def rows(con, sql, args=()):
    return [dict(r) for r in con.execute(sql, args)]


def one(con, sql, args=()):
    r = con.execute(sql, args).fetchone()
    return dict(r) if r else None

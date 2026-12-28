"""Runs before any test file is loaded: tests must never touch the real database in instance/."""
import os
import sys
import tempfile
from pathlib import Path

os.environ["SMART_TOURISM_DATA"] = tempfile.mkdtemp()
os.environ["BESTTIME_KEY"] = ""                       # and never spend real BestTime credits
os.environ["ROADS"] = "off"                             # nor ask the road service
os.environ["WEATHER"] = "off"                           # nor wait for the weather service
sys.path.insert(0, str(Path(__file__).parent.parent))

import db

if db.INSTANCE.resolve() == (Path(__file__).parent.parent / "instance").resolve():
    raise SystemExit("Tests stopped: they would have used the real database.")

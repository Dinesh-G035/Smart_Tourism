# AI-Based Smart Tourism Management System for Crowd Prediction and Tourist Safety

Final year engineering project. It plans trips in Tamil Nadu from seven answers (from, to, date, time, days, budget, crowd), shows how busy places are likely to be, and handles safety reports. An LSTM forecasts crowds where daily visitor counts exist.

**Stack:** React, Tailwind CSS and Chart.js for the website, with MapLibre for the trip map. Flask for the API. SQLite for the database. PyTorch for the LSTM model.

## Run it

### With Docker

The shortest way, the same on Windows, macOS and Linux. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/), or Docker with Compose 2.24 or newer, then run this in the project folder:

```bash
docker compose up --build -d
```

Open http://localhost:8080. The first start takes a few minutes and fills the database by itself.

| To | Run |
| --- | --- |
| Stop it, keeping the data | `docker compose down` |
| Update after changing the code | `docker compose up --build -d` |
| See what the backend says | `docker compose logs -f server` |
| Use another port | Put `WEB_PORT=9000` in a file named `.env` next to `docker-compose.yml` |

The database lives in a Docker volume, separate from `server/instance/`. `docker compose down -v` **deletes it**, accounts and saved trips included. The site opens only on your own computer. Your BestTime key is read from `server/.env` if that file exists and is never copied into the image.

### Without Docker

You need Python 3.12, Node.js 18 or newer and an internet connection. These commands are for Linux and macOS. For Windows, see [Windows](#windows).

**First time only**, in the project folder:

```bash
npm run setup     # install everything
npm run seed      # create the database and fill it
```

**Every time**, in two terminals:

```bash
npm run server    # backend on http://localhost:5000
npm run client    # website on http://localhost:5173
```

Open http://localhost:5173. No keys are needed. After changing or updating the code in `server/`, stop the backend and start it again.

### Windows

Use Command Prompt or PowerShell. **First time only**, in the project folder:

```bat
cd server
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python seed.py
cd ..\frontend
npm install
```

**Every time**, in two terminals opened in the project folder:

```bat
cd server
.venv\Scripts\python app.py
```

```bat
cd frontend
npm run dev
```

### If something goes wrong

| If | Do this |
| --- | --- |
| Port 5000 is in use | `PORT=5050 npm run server`, then `API_PORT=5050 npm run client` |
| Seed says the database already has data | Nothing to do, your data is there. To **delete all of it**, accounts and saved trips included, and start again: `cd server && .venv/bin/python seed.py --reset` |
| You want to run the backend tests | `npm test` (they never touch your database) |

| Demo account | Email | Password |
| --- | --- | --- |
| Tourist | `tourist@smarttourism.com` | `tourist123` |
| Admin | `admin@smarttourism.com` | `admin123` |

Remove these accounts before putting the site online.

## Where the data comes from

`npm run seed` fills the database. Nothing is typed in by hand.

| Data | Comes from |
| --- | --- |
| 753 places with positions, opening hours where known, and photo links | `server/data/destinations.json`, `catalog.json`, `facts.json` |
| Holidays, festivals and 795 official visitor totals | `server/data/official.json` |
| Travel times between places | `server/data/roads.npz`, read while planning a trip |
| Two years of weather for the 14 main places | Downloaded from Open-Meteo by the seed command |
| Map, road lines, most photos, trip weather | Loaded from the internet while the app is used |

The database is one file, `server/instance/smart_tourism.db`. Each computer has its own, so accounts, saved trips and crowd answers are not shared between copies. Git ignores `server/instance/` and `server/.env`. If you send the project as a zip, leave both out: they hold user accounts and private keys.

## What it does

| Paper section | In the app |
| --- | --- |
| Data collection | Admin → Data: upload daily visitors as CSV, add festivals and tours. Bad rows are listed and left out. |
| Crowd prediction | LSTM reads 14 days and forecasts the next 14. Each place shows Calm, Filling up or Crowded. |
| Recommendation | Up to 5 calmer places and 3 calmer dates, scored on what you like, crowd and distance. |
| Trip planning | 1 to 7 day trips with places, times, best day to start and cost per person. See [docs/TRIP_PLANNER.md](docs/TRIP_PLANNER.md). Saved trips warn you and offer a swap. |
| Tourist safety | SOS, emergency numbers, problem reports, safety alerts. Location sharing is off by default. |
| Cleanliness | Ratings appear only after an admin approves them. |
| Your data | Consent when you register. Download or delete your data from your profile. |
| Admin | 14-day crowd board, model accuracy against the paper's goals, report queues, CSV downloads. |

SOS alerts reach the admin page of this app. They do not contact the police or an ambulance.

## What is real

| Data | Status |
| --- | --- |
| Places | Real: 753 places in all 38 districts. 739 come from Wikidata and Wikipedia, so a place missing there is missing here. |
| Positions | 65 wrong positions corrected from OpenStreetMap and Wikipedia. 229 of 753 have no reliable second source to compare with. See [TRIP_PLANNER.md](docs/TRIP_PLANNER.md). |
| Opening hours | Real for 78 places, with the source shown. The other 675 use usual hours for their type, and the plan says to check them. |
| Trip map | Real streets (OpenFreeMap), hills (Terrain Tiles) and roads (OSRM), all from open data |
| Weather | Real, from [Open-Meteo](https://open-meteo.com/) |
| Holidays | Real. Government lists for 2025 and 2026 (gazette) and 2027 (as listed by greytHR) |
| Festival and school dates | From news reports. Madurai's 2027 Chithirai dates are not included yet. |
| Visitors per year | Real, with a source link on every place page (`server/data/official.json`). 24 places have their own count, the others show their district. |
| Visitors per day, capacities, tours, ratings | **None yet.** Nothing is made up. A place says "No forecast" until someone who runs it shares daily counts, and a crowd level also needs an agreed capacity. |

To delete the made-up numbers from an older database: `cd server && .venv/bin/python remove_samples.py`. It makes a backup first.

To add the official figures to a database made before this version: `cd server && .venv/bin/python official.py`. It makes a backup first.

To add opening hours, better photos and corrected positions to an older database: `cd server && .venv/bin/python facts.py`. It makes a backup first, fills only empty hours, and changes only the listed wrong photos, positions and districts.

To add the wider list of places: `cd server && .venv/bin/python catalog.py`. It makes a backup first and leaves existing places alone. `--fetch` downloads the list again.

**How busy is it now?** People at a place answer with one tap: Calm, Filling up or Crowded. No account is needed. The phone's location is checked and not saved, one phone has one voice, and an answer is shown for two hours. Admin → Reports → Crowd now has a QR poster for the gate, a staff link for someone who works there, and a Remove button for false answers. Answers are never saved as visitor counts or used by the LSTM. The order on the place page is: people there, then BestTime, then "Not known yet". Phones share their location only with an `https://` website, so put the site online before printing posters.

**Busy right now (optional).** The place page can show live busyness from [BestTime](https://besttime.app). Copy `server/.env.example` to `server/.env`, add your private key, then run `cd server && .venv/bin/python busy.py` once to find the places. The bar appears only for places BestTime knows: 8 of the 14 main places when checked on 28 December 2026. It shows a percentage of the place's own busiest hour, not a number of people, so it is not saved as a visitor count or used by the LSTM.

The LSTM needs at least 180 days of counts; two years is better. With 14 to 179 days the app repeats the same day last week.

## How accurate is it?

Tested on real daily visitors to Jiuzhaigou Valley, China, 2013 to 2017 (247 test days, lower is better):

| Method | MAE (visitors a day) | MAPE |
|---|---|---|
| **LSTM** | **1,385** | **22.9%** |
| Same day last week | 2,723 | 38.7% |
| Same day last year | 2,933 | 46.3% |

Run it again with `cd server && .venv/bin/python benchmark_valley.py`. Data: figshare 10.6084/m9.figshare.29095091 (no licence stated, so the file is not copied here).

Tested on real daily visitors to Helsinki zoo, 2017 to 2019 (165 test days the model never saw, lower is better):

| Method | Average error (visitors a day) | MAPE |
| --- | --- | --- |
| LSTM | 564 | 83.3% |
| Same day last week | 749 | 95.9% |
| **Same day last year** | **467** | **62.7%** |

The LSTM beats last week but **loses to last year** on this data. Accuracy in Tamil Nadu is unknown until real daily counts arrive.

Run it again with `cd server && .venv/bin/python benchmark_zoo.py`. Data: Korkeasaari Zoo, Helsinki, CC BY 4.0.

## Folders

- `server/`: Flask API, database, model, tests
- `frontend/`: website
- `docs/`: [requirements check](docs/REQUIREMENTS.md), [test results](docs/TEST_RESULTS.md), [page ideas](docs/UI_CONCEPTS.md) with before and after pictures in `docs/ui/`, how the model works, and a future sensor idea
- `backend/`: the earlier Node.js and MongoDB version, no longer used

Photos are from Wikimedia Commons. Each place page names the photographer and licence. Photos of the added places load from Wikimedia, so they need internet. Place details are from Wikidata (CC0) and Wikipedia (CC BY-SA 4.0).

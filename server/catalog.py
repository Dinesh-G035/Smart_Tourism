"""Tamil Nadu tourist places from Wikidata (CC0), photos from Wikimedia Commons, texts from Wikipedia (CC BY-SA 4.0).

These places are listed without a forecast until someone uploads daily visitor counts: no numbers are made up for them.

    python catalog.py --fetch   download the list again into data/catalog.json
    python catalog.py --extra   download only the EXTRA places below
    python catalog.py           add the places to the database (a backup is made first; places already there are left alone)
"""
import json
import math
import re
import sqlite3
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from statistics import median

import db

NO_PHOTO = "/places/no-photo.svg"
FILE = Path(__file__).parent / "data/catalog.json"
UA = {"User-Agent": "student-tourism-app/1.0", "Accept": "application/json"}
# first match wins
KINDS = [("Wildlife", "Q46169 Q2714144 Q5533772 Q43501 Q29553 Q20268777 Q473972"), ("Beaches", "Q40080 Q1021711"), ("Hill Stations", "Q2393184"),
         ("Nature", "Q34038 Q167346 Q22698 Q23397 Q3215290 Q131681 Q1047832 Q12323 Q3497167 Q35509 Q8502 Q54050 Q3294251 Q631305 Q6017969 Q899514 Q4850014 Q207326 Q106695446 Q7315273 Q185113 Q191992 Q162602"),
         ("Temples", "Q842402 Q44539 Q2613100 Q21550442 Q58621988 Q31367672 Q697295 Q3308336 Q21500480"),
         ("Historical Places", "Q1785071 Q57821 Q57831 Q16560 Q11587139 Q388774 Q4989906 Q839954 Q39715 Q27193297 Q5003624 Q575759 Q22022298 Q381885 Q162875 Q101659 Q3285431 Q13018311 Q179700"),
         ("Cultural Places", "Q33506 Q3329412 Q16735822 Q18704634 Q7209480 Q26944989 Q5739135 Q16970 Q56242215 Q1088552 Q317557 Q120560 Q200614 Q56242250 Q32815 Q2639699 Q833913 Q24398318 Q466449 Q1200957")]
KIND = {q: name for name, qs in KINDS for q in qs.split()}
ORDER = [name for name, _ in KINDS]
DISTRICT = {"Kanniyakumari": "Kanyakumari", "Tiruvarur": "Thiruvarur", "Kanchipuram": "Kancheepuram"}
# already in the app under a longer name
HAVE = re.compile(r"^(prahadisvarar temple|cape comorin|anaimalai tiger reserve|ideal beach resort.*|meenakshi (amman )?temple|brihadi?s?h?vara temple, thanjavur|brihadeeswara?r? temple(, thanjavur)?|group of monuments at mahabalipuram|nilgiri mountain railway|kodaikanal|kodaikanal lake|"
                  r"dhanushkodi( beach)?|mudumalai (national park|tiger reserve|wildlife sanctuary)|marina beach|hogenakkal falls|hogenakkal|vivekananda rock memorial|courtallam|courtallam falls|coutrallam falls|anamalai tiger reserve|"
                  r"indira gandhi (wildlife sanctuary and )?national park)$", re.I)

RENAME = {"అరుణాచలం దేవాలయం": "Arunachalesvara Temple, Tiruvannamalai", "tharangambadi maritime museum": "Tharangambadi Maritime Museum"}
VAGUE = re.compile(r"^(ancient site|rock.cut (siva (temple|shrine)|caves)|british tombs.*|gandhi mandapam|assumption cathedral|zion church|christ church|union church|wesley church|mizpah church|jain statue.*|natural cavern.*)$", re.I)
# well-known places the district search misses: Wikipedia title | type | district | name to show
EXTRA = """Pichavaram|Nature|Cuddalore|Pichavaram Mangrove Forest
Coonoor|Hill Stations|Nilgiris
Kotagiri|Hill Stations|Nilgiris
Kolli Hills|Hill Stations|Namakkal
Meghamalai|Hill Stations|Theni
Sim's Park, Coonoor|Nature|Nilgiris
Dolphin's Nose, Coonoor|Nature|Nilgiris
Government Rose Garden, Ooty|Nature|Nilgiris
Pykara|Nature|Nilgiris|Pykara Falls and Lake
Avalanche Lake, Nilgiris|Nature|Nilgiris|Avalanche Lake
Muttukadu boat house|Nature|Chengalpattu|Muttukadu Boat House
Vedanthangal Bird Sanctuary|Wildlife|Chengalpattu
Point Calimere Wildlife and Bird Sanctuary|Wildlife|Nagapattinam
Gulf of Mannar Marine National Park|Wildlife|Ramanathapuram
Kalakkad Mundanthurai Tiger Reserve|Wildlife|Tirunelveli
Madras Crocodile Bank Trust|Wildlife|Chengalpattu
Pulicat Lake|Nature|Tiruvallur
Kovalam, Chennai|Beaches|Chengalpattu|Covelong (Kovalam) Beach
Silver Beach (India)|Beaches|Cuddalore|Silver Beach, Cuddalore
Velankanni|Cultural Places|Nagapattinam|Velankanni Town and Beach
Pamban Bridge|Historical Places|Ramanathapuram
Tharangambadi|Historical Places|Mayiladuthurai|Tranquebar (Tharangambadi)
Thiruvalluvar Statue|Historical Places|Kanyakumari
Dindigul Fort|Historical Places|Dindigul
Sittanavasal Cave|Historical Places|Pudukkottai
Valluvar Kottam|Historical Places|Chennai
Government Museum, Chennai|Cultural Places|Chennai
DakshinaChitra|Cultural Places|Chengalpattu
Arulmigu Dhandayuthapani Swamy Temple, Palani|Temples|Dindigul|Palani Murugan Temple
Subramaniya Swamy Temple, Tiruchendur|Temples|Thoothukudi|Tiruchendur Murugan Temple
Samayapuram Mariamman Temple|Temples|Tiruchirappalli
Suchindram|Temples|Kanyakumari|Suchindram Temple Town
Javadi Hills|Hill Stations|Tiruvannamalai
Adiyogi Shiva statue|Cultural Places|Coimbatore
Sathyamangalam Tiger Reserve|Wildlife|Erode
Monkey Falls|Nature|Coimbatore
Aliyar Reservoir|Nature|Coimbatore|Aliyar Dam"""


def get(url, data=None, tries=5):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data and urllib.parse.urlencode(data).encode(), headers=UA), timeout=30) as r:
                return json.load(r)
        except (OSError, ValueError) as e:
            if k == tries - 1:
                raise
            wait = getattr(e, "headers", None) and e.headers.get("Retry-After", "")      # the service says how long to wait
            time.sleep(min(int(wait), 90) + 1 if wait and wait.isdigit() else 3 + 5 * k)


def sparql(q):
    return get("https://query.wikidata.org/sparql?format=json", {"query": q})["results"]["bindings"]


def district_places(d):
    q = f"""SELECT ?i ?co ?img ?cls ?n ?l ?desc ?w WHERE {{ VALUES ?cls {{ {' '.join('wd:' + k for k in KIND)} }}
      {{?i wdt:P131 wd:{d}}} UNION {{?i wdt:P131/wdt:P131 wd:{d}}} UNION {{?i wdt:P131/wdt:P131/wdt:P131 wd:{d}}}
      ?i wdt:P31 ?cls; wdt:P625 ?co; wikibase:sitelinks ?n; rdfs:label ?l. FILTER(lang(?l)='en') OPTIONAL {{?i wdt:P18 ?img}}
      OPTIONAL {{?i schema:description ?desc. FILTER(lang(?desc)='en')}} OPTIONAL {{?w schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>}} }}"""
    return sparql(q)


def batches(xs, n):
    return [xs[k:k + n] for k in range(0, len(xs), n)]


def photos(files):
    """Direct photo link, photographer and licence for each Commons file."""
    out = {}

    def one(group):
        q = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 960,
                                    "iiextmetadatafilter": "Artist|LicenseShortName", "titles": "|".join("File:" + f for f in group)})
        got = get("https://commons.wikimedia.org/w/api.php?" + q)["query"]
        back = {n["to"]: n["from"] for n in got.get("normalized", [])}
        for p in got["pages"]:
            info = (p.get("imageinfo") or [None])[0]
            if info:
                meta = info.get("extmetadata", {})
                by = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", meta.get("Artist", {}).get("value", ""))).strip()
                out[back.get(p["title"], p["title"])[5:]] = {"image": info.get("thumburl") or info["url"], "credit": {"by": by[:80] or "Wikimedia Commons", "license": meta.get("LicenseShortName", {}).get("value", "see photo page"), "page": info["descriptionurl"]}}
    for group in batches(files, 50):         # one request at a time, as Wikimedia asks
        one(group); time.sleep(.5)
    return out


def intros(titles):
    """The first sentences of each Wikipedia article."""
    out = {}

    def one(group):
        q = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "prop": "extracts", "exintro": 1, "explaintext": 1, "exsentences": 3, "exlimit": 20, "redirects": 1, "titles": "|".join(group)})
        got = get("https://en.wikipedia.org/w/api.php?" + q)["query"]
        back = {n["to"]: n["from"] for k in ("normalized", "redirects") for n in got.get(k, [])}
        for p in got["pages"]:
            t = p["title"]
            while t in back and back[t] != t and t not in group:
                t = back[t]
            out[t] = re.sub(r"\s+", " ", p.get("extract") or "").strip()
    for group in batches(titles, 20):
        one(group); time.sleep(.5)
    return out


def fetch():
    ds = {x["d"]["value"].split("/")[-1]: x["l"]["value"].replace(" district", "") for x in
          sparql("SELECT ?d ?l WHERE {?d wdt:P31 wd:Q1149652; wdt:P131 wd:Q1445; rdfs:label ?l. FILTER(lang(?l)='en')}")}
    ds = {k: DISTRICT.get(v, v) for k, v in ds.items() if v != "South Arcot"}
    with ThreadPoolExecutor(4) as pool:
        got = list(pool.map(district_places, ds))
    items = {}
    for d, rows in zip(ds.values(), got):
        for x in rows:
            q = x["i"]["value"].split("/")[-1]
            it = items.setdefault(q, {"wikidata": q, "name": x["l"]["value"], "district": d, "kinds": set(), "links": int(x["n"]["value"]), "co": x["co"]["value"]})
            it["kinds"].add(KIND[x["cls"]["value"].split("/")[-1]])
            for k, key in (("img", "file"), ("desc", "about"), ("w", "wiki")):
                if k in x:
                    it.setdefault(key, x[k]["value"])
    out, seen = [], set()
    items = [i for i in sorted(items.values(), key=lambda i: (-i["links"], i["wikidata"])) if ("file" in i or "wiki" in i) and not HAVE.match(i["name"])]
    for i in items:
        i["file"] = urllib.parse.unquote(i["file"].split("/")[-1]).replace("_", " ") if "file" in i else ""
        i["title"] = urllib.parse.unquote(i["wiki"].split("/wiki/")[-1]).replace("_", " ") if "wiki" in i else ""
    pics, texts = photos([i["file"] for i in items if i["file"]]), intros([i["title"] for i in items if i["title"]])
    for i in items:
        lon, lat = map(float, re.findall(r"-?[\d.]+", i["co"]))
        if not (8 < lat < 13.7 and 76 < lon < 80.5) or (i["name"].lower(), i["district"]) in seen:
            continue
        seen.add((i["name"].lower(), i["district"]))
        text, pic = texts.get(i["title"], ""), pics.get(i["file"], {})
        about = i.get("about", "")
        out.append({"wikidata": i["wikidata"], "name": i["name"][:100], "category": next(k for k in ORDER if k in i["kinds"]), "district": i["district"], "latitude": round(lat, 5), "longitude": round(lon, 5),
                    "description": text[:900] or (about[:1].upper() + about[1:] if about else f"A place in {i['district']} district, Tamil Nadu") + ".", "image": pic.get("image", ""), "credit": pic.get("credit", {}),
                    "info": i.get("wiki") if text else f"https://www.wikidata.org/wiki/{i['wikidata']}", "links": i["links"]})
    return out


def extras():
    """The EXTRA places, read from their Wikipedia articles."""
    want = {}
    for line in EXTRA.splitlines():
        title, kind, district, *name = line.split("|")
        want[title] = {"category": kind, "district": district, "name": name[0] if name else title}
    out, files, missing = [], {}, []
    for group in batches(list(want), 20):
        q = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "prop": "extracts|coordinates|pageprops|pageimages", "exintro": 1, "explaintext": 1, "exsentences": 3, "exlimit": 20,
                                    "colimit": 20, "piprop": "name", "pilimit": 20, "ppprop": "wikibase_item|disambiguation", "redirects": 1, "titles": "|".join(group)})
        got = get("https://en.wikipedia.org/w/api.php?" + q)["query"]
        to = {n["from"]: n["to"] for k in ("normalized", "redirects") for n in got.get(k, [])}
        pages = {p["title"]: p for p in got["pages"]}
        ids = [p["pageprops"]["wikibase_item"] for p in got["pages"] if "coordinates" not in p and "wikibase_item" in p.get("pageprops", {})]
        spots = {}
        if ids:
            q = urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "props": "claims", "ids": "|".join(ids)})
            for i, e in get("https://www.wikidata.org/w/api.php?" + q)["entities"].items():
                for c in e.get("claims", {}).get("P625", [])[:1]:
                    v = c["mainsnak"].get("datavalue", {}).get("value")
                    if v:
                        spots[i] = {"lat": v["latitude"], "lon": v["longitude"]}
        for t in group:
            end = t
            while end in to:
                end = to[end]
            p = pages.get(end, {})
            props, at = p.get("pageprops", {}), (p.get("coordinates") or [None])[0]
            at = at or spots.get(props.get("wikibase_item"))
            if not at or "wikibase_item" not in props or "disambiguation" in props:
                missing.append(t); continue
            files[props["wikibase_item"]] = p.get("pageimage", "").replace("_", " ")
            out.append({"wikidata": props["wikibase_item"], **want[t], "latitude": round(at["lat"], 5), "longitude": round(at["lon"], 5), "description": re.sub(r"\s+", " ", p.get("extract", "")).strip()[:900],
                        "image": "", "credit": {}, "info": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(end.replace(" ", "_")), "links": 50})
    pics = photos([f for f in files.values() if f])
    for x in out:
        pic = pics.get(files[x["wikidata"]], {})
        x["image"], x["credit"] = pic.get("image", ""), pic.get("credit", {})
    print("No usable article for:", ", ".join(missing) or "none")
    return out


REPEATS = {"Q31367753", "Q97480556"}  # the same place entered twice


def km(x, spot):
    return 111 * math.hypot(x["latitude"] - spot[0], x["longitude"] - spot[1])


def tidy(items):
    """Remove repeats and fix names and types that the source gets wrong."""
    out, seen, ids = [], set(), set()
    middle, usual = {}, {}
    for d in {x["district"] for x in items}:
        near = [x for x in items if x["district"] == d]
        middle[d] = median(x["latitude"] for x in near), median(x["longitude"] for x in near)
        usual[d] = median(km(x, middle[d]) for x in near)
    for x in items:
        x["name"] = RENAME.get(x["name"], x["name"])
        if VAGUE.match(x["name"]):
            x["name"] = f"{x['name']}, {x['district']}"
        low = x["name"].lower()
        if x["category"] in ("Nature", "Wildlife") and re.search(r"temple|dargah|\bfort\b", low):
            x["category"] = "Temples" if "temple" in low else "Cultural Places" if "dargah" in low else "Historical Places"
        x["image"] = x["image"].split("?")[0]
        who = re.match(r"this image was created by user:\s*(\S+)", x["credit"].get("by", ""), re.I)
        if who:
            x["credit"]["by"] = who[1]
        if x["wikidata"] in ids or (low, x["district"]) in seen or HAVE.match(x["name"]) or not (8 < x["latitude"] < 13.7 and 76 < x["longitude"] < 80.5) or not x["description"] or x["wikidata"] in REPEATS or (x["latitude"] % 1 == 0 and x["longitude"] % 1 == 0) or km(x, middle[x["district"]]) > max(60, 3.5 * usual[x["district"]]):
            continue
        ids.add(x["wikidata"]); seen.add((low, x["district"])); out.append(x)
    return out


def save(items):
    FILE.write_text(json.dumps(tidy(items), indent=0, ensure_ascii=False), encoding="utf-8")
    return json.loads(FILE.read_text(encoding="utf-8"))


def add(con):
    """Add every catalogue place that is not in the database yet. Nothing already there changes."""
    ids = {r["wikidata"] for r in db.rows(con, "SELECT wikidata FROM destinations WHERE wikidata<>''")}
    names = {(r["name"].lower(), r["district"]) for r in db.rows(con, "SELECT name,district FROM destinations")}
    new = [x for x in json.loads(FILE.read_text(encoding="utf-8")) if x["wikidata"] not in ids and (x["name"].lower(), x["district"]) not in names]
    con.executemany("""INSERT INTO destinations(name,description,category,district,address,latitude,longitude,image,image_credit,images,wikidata,info_url)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?)""", [(x["name"], x["description"], x["category"], x["district"], f"{x['district']} district, Tamil Nadu", x["latitude"], x["longitude"],
        x["image"] or NO_PHOTO, json.dumps(x["credit"], ensure_ascii=False), json.dumps([x["image"] or NO_PHOTO]), x["wikidata"], x["info"]) for x in new])
    con.commit()
    return len(new)


if __name__ == "__main__":
    if "--fetch" in sys.argv:
        t = time.time(); got = save(extras() + fetch()); print(len(got), "places,", sum(not x["image"] for x in got), "without a photo,", round(time.time() - t), "s")
    elif "--extra" in sys.argv:
        print(len(save(extras() + json.loads(FILE.read_text(encoding="utf-8")))), "places")
    else:
        import official
        c = db.connect()
        backup = Path(c.execute("PRAGMA database_list").fetchone()[2]).with_name(f"backup-{date.today()}-before-catalog.db")
        if not backup.exists():
            with sqlite3.connect(backup) as out:
                c.backup(out)
        n = add(c); official.load_counts(c); c.commit()
        print(n, "places added,", db.one(c, "SELECT COUNT(*) n FROM destinations")["n"], "in total")

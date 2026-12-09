"""Find websites for IND sponsors that the exact name match in Amplemarket missed, then check them in Amplemarket.

Usage: python3 data/pipeline/12_find_domains.py [--reserve 1000] [--max N] [--validate-only]
Reads  data/radar/duo_base_status_<latest>.csv (status no_domain), data/tam/tam_v0.csv
Writes data/enrich/web_domain_search.json   raw search results per company (cache: never searched twice)
       data/enrich/web_domain_match.json    domains that passed both checks, read by 11_base_list.py

Step 1, web search (Firecrawl, 2 credits a search): '"<name>" official website'. A result is a candidate only if its
domain contains a distinctive word from the company name and is not a directory (LinkedIn, KvK, Creditsafe...).
Stops when the Firecrawl balance drops below --reserve.
Step 2, Amplemarket check (company search by domain, read-only): keep the domain only if Amplemarket knows the
company and its name shares a distinctive word with the register name. Duo can only fire on companies it knows.
Foundations, holdings and names without a distinctive word are skipped.
"""

import csv
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SEARCH = ROOT / "data/enrich/web_domain_search.json"
MATCH = ROOT / "data/enrich/web_domain_match.json"
ARGS = sys.argv[1:]
RESERVE = int(ARGS[ARGS.index("--reserve") + 1]) if "--reserve" in ARGS else 1000
MAX = int(ARGS[ARGS.index("--max") + 1]) if "--max" in ARGS else 10**9
VALIDATE_ONLY = "--validate-only" in ARGS

for line in (ROOT / ".env").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())
FC, AMP = os.environ.get("FIRECRAWL_API_KEY", ""), os.environ.get("AMPLEMARKET_API_KEY", "")
if not FC or not AMP:
    sys.exit("FIRECRAWL_API_KEY and AMPLEMARKET_API_KEY are needed in .env")

sys.path.insert(0, str(Path(__file__).resolve().parent))
from domain_rules import core, host_of, pick, registrable, words  # noqa: E402


def post(url: str, body: dict, key: str, tries: int = 4):
    for attempt in range(tries):
        req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                     headers={"Authorization": f"Bearer {key}", "content-type": "application/json"})
        try:
            return json.load(urllib.request.urlopen(req, timeout=90))
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < tries - 1:
                time.sleep(5 * (attempt + 1))
                continue
            if e.code == 402:
                raise SystemExit("Firecrawl says there are no credits left.")
            raise
        except (urllib.error.URLError, TimeoutError):
            if attempt < tries - 1:
                time.sleep(5 * (attempt + 1))
                continue
            raise


def remaining() -> int:
    req = urllib.request.Request("https://api.firecrawl.dev/v2/team/credit-usage", headers={"Authorization": f"Bearer {FC}"})
    return int(json.load(urllib.request.urlopen(req, timeout=30))["data"]["remainingCredits"])


status_file = sorted((ROOT / "data/radar").glob("duo_base_status_????-??-??.csv"))[-1]
todo_groups = [r["group_key"] for r in csv.DictReader(status_file.open(encoding="utf-8")) if r["status"] == "no_domain"]
first: dict[str, dict] = {}
for r in csv.DictReader((ROOT / "data/tam/tam_v0.csv").open(encoding="utf-8")):
    first.setdefault(r["group_key"], r)
cache: dict[str, dict] = json.loads(SEARCH.read_text()) if SEARCH.exists() else {}

todo = []
for g in todo_groups:
    r = first[g]
    if r["flag_public_nonprofit"] == "1" or r["flag_holding"] == "1" or not words(r["name"]) or g in cache:
        continue
    todo.append(g)
todo.sort(key=lambda g: first[g]["name"].lower())
todo = todo[:MAX]

lock = threading.Lock()
stop = threading.Event()
done = 0


def search_one(g: str) -> None:
    global done
    if stop.is_set():
        return
    name = first[g]["name"]
    d = post("https://api.firecrawl.dev/v2/search", {"query": f"\"{core(name)}\" official website", "limit": 5}, FC)
    hosts = [host_of(w.get("url", "")) for w in (d.get("data") or {}).get("web") or []]
    with lock:
        cache[g] = {"name": name, "hosts": hosts, "pick": pick(hosts, words(name))}
        done += 1


if not VALIDATE_ONLY and todo:
    left = remaining()
    print(f"{len(todo)} to search, {left} Firecrawl credits, stopping at {RESERVE}", flush=True)
    for i in range(0, len(todo), 100):
        if left - 2 * 100 < RESERVE:
            print(f"Stopping: {left} credits left (reserve {RESERVE}).", flush=True)
            break
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(search_one, todo[i:i + 100]))
        SEARCH.parent.mkdir(parents=True, exist_ok=True)
        SEARCH.write_text(json.dumps(cache))
        left = remaining()
        found = sum(1 for v in cache.values() if v["pick"])
        print(f"  searched {done}/{len(todo)}, candidates so far {found}, credits left {left}", flush=True)

candidates = {g: v["pick"] for g, v in cache.items() if v.get("pick")}
matched: dict[str, dict] = json.loads(MATCH.read_text()) if MATCH.exists() else {}
checked: set[str] = {g for g in matched} | {g for g, v in cache.items() if v.get("checked")}
to_check = sorted({d for g, d in candidates.items() if g not in checked})
print(f"Checking {len(to_check)} domains in Amplemarket", flush=True)
known: dict[str, dict] = {}
for i in range(0, len(to_check), 50):
    batch = to_check[i:i + 50]
    res = post("https://api.amplemarket.com/companies/search", {"company_domains": batch, "page_size": 100}, AMP).get("results", [])
    for c in res:
        dom = registrable(host_of(c.get("website") or ""))
        if dom in batch and dom not in known:
            known[dom] = c
    time.sleep(0.25)

kept = 0
for g, dom in candidates.items():
    if g in checked:
        continue
    cache[g]["checked"] = True
    c = known.get(dom)
    if not c:
        continue
    ws = set(words(first[g]["name"]))
    if not ws & set(re.findall(r"[a-z0-9]+", (c.get("name") or "").lower())):
        continue
    matched[g] = {"domain": dom, "name": c.get("name"), "size": c.get("size"), "industry": c.get("industry"),
                  "linkedin_url": c.get("linkedin_url"), "location": c.get("location")}
    kept += 1
SEARCH.write_text(json.dumps(cache))
MATCH.write_text(json.dumps(matched))
print(json.dumps({"searched_total": len(cache), "candidates": len(candidates), "kept_now": kept, "kept_total": len(matched)}), flush=True)

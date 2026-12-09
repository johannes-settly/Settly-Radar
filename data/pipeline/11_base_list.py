"""Duo base lists: the companies Duo's own agents should watch ("Track a specific company list", max 5,000 domains).

Usage: python3 data/pipeline/11_base_list.py [YYYY-MM-DD]
Needs AMPLEMARKET_API_KEY in .env (read-only company search, matched by name + Netherlands, 50 names per call).
Search results are cached in data/enrich/amp_company_match.json, so a rerun only searches new names.
Domains found by web search (12_find_domains.py, data/enrich/web_domain_match.json) fill in the rest.

Writes data/radar/duo_base_ind_<n>_<date>.csv      IND sponsors, best fit first, split in lists of max 5,000 domains
                                                   (Amplemarket's limit per agent filter: one copy of an agent per list)
       data/radar/duo_base_presponsor_<date>.csv   hiring roles we relocate for, not on the IND register
       data/radar/duo_base_status_<date>.csv       every SAM company: in the list, or why not (for the /companies page)
       data/radar/duo_base_foreign_<date>.csv      web-search matches whose Amplemarket HQ is outside the Netherlands
                                                   (global parent domain: run with stricter, NL-only agent settings)
Customers and companies with an open deal in HubSpot are left out; Duo's own CRM agents cover those.
"""

import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DAY = next((a for a in sys.argv[1:] if re.fullmatch(r"\d{4}-\d{2}-\d{2}", a)), date.today().isoformat())
CACHE = ROOT / "data/enrich/amp_company_match.json"
MAX_LIST = 5000

for line in (ROOT / ".env").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())
KEY = os.environ.get("AMPLEMARKET_API_KEY", "")
if not KEY:
    sys.exit("AMPLEMARKET_API_KEY is missing in .env")

LEGAL = r"\b(b\.?\s?v\.?|n\.?\s?v\.?|holding|holdings|nederland|netherlands|the netherlands|europe|benelux|international|group|groep|ltd|gmbh|inc)\b"


def norm(name: str) -> str:
    n = name.lower().replace("&", " and ")
    n = re.sub(r"\(.*?\)", " ", n)
    n = re.sub(LEGAL, " ", n)
    return re.sub(r"[^a-z0-9]+", "", n)


def clean(name: str) -> str:
    n = re.sub(r"\(.*?\)", " ", name)
    n = re.sub(r"[\s,]+(b\.?\s?v\.?|n\.?\s?v\.?)\.?\s*$", "", n, flags=re.I)
    return re.sub(r"\s+", " ", n).strip(" ,.\"'")


def bare(url: str) -> str:
    d = re.sub(r"^https?://", "", (url or "").lower().strip())
    return re.sub(r"^www\.", "", d).split("/")[0]


def search(names: list[str]) -> list[dict]:
    body = json.dumps({"company_names": names, "company_locations": ["Netherlands"], "page_size": 100}).encode()
    for attempt in range(4):
        req = urllib.request.Request("https://api.amplemarket.com/companies/search", data=body,
                                     headers={"Authorization": f"Bearer {KEY}", "content-type": "application/json"})
        try:
            return json.load(urllib.request.urlopen(req, timeout=90)).get("results", [])
        except urllib.error.HTTPError as e:
            if e.code == 429 or e.code >= 500:
                time.sleep(5 * (attempt + 1))
                continue
            raise
    raise RuntimeError("Amplemarket company search kept failing")


tam = [r for r in csv.DictReader((ROOT / "data/tam/tam_v0.csv").open(encoding="utf-8")) if r["sam_v0"] == "1"]
match = {r["radar_id"]: r for r in csv.DictReader((ROOT / "data/tam/tam_hubspot_match.csv").open(encoding="utf-8"))}
cache: dict[str, dict | None] = json.loads(CACHE.read_text()) if CACHE.exists() else {}

groups: dict[str, dict] = {}
for r in tam:
    g = groups.setdefault(r["group_key"], {"rows": []})
    g["rows"].append(r)

todo = sorted({clean(r["name"]) for r in tam if clean(r["name"]) and norm(clean(r["name"])) not in cache})
print(f"{len(groups)} SAM companies, {len(todo)} names still to search")
for i in range(0, len(todo), 50):
    batch = todo[i:i + 50]
    found = {}
    for c in search(batch):
        k = norm(c.get("name") or "")
        if k and k not in found:
            found[k] = {"name": c["name"], "domain": bare(c.get("website") or ""), "size": c.get("size"),
                        "employees": c.get("estimated_number_of_employees"), "industry": c.get("industry"),
                        "linkedin_url": c.get("linkedin_url"), "location": c.get("location")}
    for n in batch:
        cache[norm(n)] = found.get(norm(n))
    if (i // 50) % 20 == 0:
        CACHE.write_text(json.dumps(cache))
        print(f"  searched {min(i + 50, len(todo))}/{len(todo)}")
    time.sleep(0.25)
CACHE.parent.mkdir(parents=True, exist_ok=True)
CACHE.write_text(json.dumps(cache))

SIZE_RANK = {"11-50 employees": 0, "51-200 employees": 0, "201-500 employees": 1, "501-1000 employees": 1,
             "1001-5000 employees": 2, "1-10 employees": 3, "5001-10000 employees": 3, "10001+ employees": 4}
WEB = ROOT / "data/enrich/web_domain_match.json"
web: dict[str, dict] = json.loads(WEB.read_text()) if WEB.exists() else {}
status: dict[str, dict] = {}
rows, stats = [], {"sam": len(groups), "domain_hubspot": 0, "domain_amplemarket": 0, "domain_web": 0, "no_domain": 0, "customer_or_open_deal": 0}
for gk, g in groups.items():
    r = g["rows"][0]
    m = next((match[x["radar_id"]] for x in g["rows"] if x["radar_id"] in match), {})
    amp = next((cache.get(norm(clean(x["name"]))) for x in g["rows"] if cache.get(norm(clean(x["name"])))), None)
    domain = bare(m.get("hubspot_domain", "")) or (amp or {}).get("domain", "")
    source = "hubspot" if m.get("hubspot_domain") else ("amplemarket" if domain else "")
    if not domain and gk in web:
        amp, domain, source = web[gk], web[gk]["domain"], "web"
    status[gk] = {"group_key": gk, "status": "", "domain": domain, "domain_source": source, "list": "",
                  "amp_name": (amp or {}).get("name") or "", "size": (amp or {}).get("size") or "",
                  "industry": (amp or {}).get("industry") or "", "linkedin_url": (amp or {}).get("linkedin_url") or ""}
    if m.get("lifecycle_stage") in ("customer", "opportunity"):
        stats["customer_or_open_deal"] += 1
        status[gk]["status"] = "customer_or_deal"
        continue
    if not domain:
        stats["no_domain"] += 1
        status[gk]["status"] = "no_domain"
        continue
    stats[f"domain_{source}"] += 1
    size = (amp or {}).get("size") or ""
    rows.append({"domain": domain, "company_name": (amp or {}).get("name") or r["name"], "kvk": r["kvk_number"],
                 "ind_name": r["name"], "size": size, "industry": (amp or {}).get("industry") or "",
                 "linkedin_url": (amp or {}).get("linkedin_url") or "", "in_hubspot": "yes" if m else "no",
                 "_rank": SIZE_RANK.get(size, 2), "_group": gk,
                 "_foreign": source == "web" and "Netherlands" not in ((amp or {}).get("location") or "")})

seen: set[str] = set()
uniq, foreign = [], []
for r in sorted(rows, key=lambda x: (x["_rank"], x["company_name"].lower())):
    if r["domain"] in seen:
        status[r["_group"]]["status"] = "duplicate_domain"
        continue
    seen.add(r["domain"])
    (foreign if r["_foreign"] else uniq).append(r)
ind_lists = [uniq[i:i + MAX_LIST] for i in range(0, len(uniq), MAX_LIST)]
for n, chunk in enumerate(ind_lists, 1):
    for r in chunk:
        status[r["_group"]].update({"status": "in", "list": str(n)})
for r in foreign:
    status[r["_group"]].update({"status": "in", "list": "foreign"})
ind_list = uniq

week = sorted((ROOT / "data/radar").glob("radar_week_????-??-??.json"))
pre = []
if week:
    data = json.loads(week[-1].read_text())
    for r in data["rows"]:
        if r.get("pre_sponsor") and r.get("domain") and r["domain"] not in seen and r["status"] != "out":
            seen.add(r["domain"])
            pre.append({"domain": r["domain"], "company_name": r["name"], "kvk": "", "ind_name": "",
                        "size": f"{r['employees']} staff" if r.get("employees") else "", "industry": r.get("industry") or "",
                        "linkedin_url": "", "in_hubspot": "yes" if r.get("hubspot") else "no", "_rank": 0})

cols = ["domain", "company_name", "kvk", "ind_name", "size", "industry", "linkedin_url", "in_hubspot"]
for old in (ROOT / "data/radar").glob(f"duo_base_ind_*{DAY}.csv"):
    old.unlink()
for name, items in [*((f"ind_{n}", chunk) for n, chunk in enumerate(ind_lists, 1)), ("foreign", foreign), ("presponsor", pre)]:
    out = ROOT / f"data/radar/duo_base_{name}_{DAY}.csv"
    with out.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(items)

with (ROOT / f"data/radar/duo_base_status_{DAY}.csv").open("w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=["group_key", "status", "list", "domain", "domain_source", "amp_name", "size", "industry", "linkedin_url"])
    w.writeheader()
    w.writerows(status.values())

by_size: dict[str, int] = {}
for r in ind_list:
    by_size[r["size"] or "unknown"] = by_size.get(r["size"] or "unknown", 0) + 1
stats.update({"with_domain": len(uniq) + len(foreign), "ind_list": len(ind_list), "ind_lists": [len(c) for c in ind_lists], "foreign_list": len(foreign), "presponsor_list": len(pre), "ind_by_size": by_size, "date": DAY})
(ROOT / f"data/radar/duo_base_{DAY}.json").write_text(json.dumps(stats, indent=1))
print(json.dumps(stats))

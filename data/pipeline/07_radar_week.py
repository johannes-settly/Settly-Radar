"""Radar weekly run: build this week's ranked list from TAM v0, HubSpot and Amplemarket pulls.

Usage: python3 data/pipeline/07_radar_week.py 2026-11-30 [--rules v0|v1] [--inputs-from 2026-11-23]   (default v1)
       --inputs-from: read the Amplemarket, S06 and HubSpot files of an earlier week when this week's are not pulled yet
Reads  data/tam/tam_v0.csv, data/tam/tam_hubspot_match.csv,
       data/signals/amplemarket_jobs_<date>.json, amplemarket_jobs2_<date>.json, amplemarket_discovery_<date>.json,
       v1 also: data/signals/s06_<date>.json, data/hubspot/deals_not_won_<date>.csv,
       data/signals/ind_new_*.json (from 10_ind_check.py), data/radar/pushed.json (from the dashboard push),
       data/signals/interns_<latest up to date>.json (from 14_intern_ads.py)
Writes data/radar/radar_week_<date>.json (v1) or radar_week_<date>_v0.json (v0);
       v1 also copies every input to data/snapshots/<date>/ with a manifest, so later backtests can replay the run.

priority = fit/100 x timing. timing = min(1, sum(weight)), weight = strength x 0.5^(age/half_life), or for window
signals (intern_programme) the full strength inside the outreach window and 0 outside it.
Rules live in radar_rules.py. v1 changes are explained in research/backtest-closed-won.md.
"""

import csv
import hashlib
import json
import re
import shutil
import sys
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import radar_rules as R  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
RULES = "v1"
for i, a in enumerate(sys.argv):
    if a.startswith("--rules="):
        RULES = a.split("=", 1)[1]
    elif a == "--rules" and i + 1 < len(sys.argv):
        RULES = sys.argv[i + 1]
DAY = next((a for a in sys.argv[1:] if re.fullmatch(r"\d{4}-\d{2}-\d{2}", a)), date.today().isoformat())
TODAY = date.fromisoformat(DAY)
INPUT_DAY = sys.argv[sys.argv.index("--inputs-from") + 1] if "--inputs-from" in sys.argv else DAY
LIST_SIZE = 35
REENGAGE_SIZE = 10
PUSH_ATTEMPT_DAYS = 90
CFG, CFG_FROM = R.load_signal_config(ROOT)
NEW_SPONSOR_MAX_AGE = CFG["new_sponsor"]["settings"]["max_age_days"]
IND_URL = "https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid"

STRONG = [k.lower() for k in CFG["visa_ad"]["settings"]["keywords"]]
NEGATED = re.compile(r"\b(not|no|unable|cannot|can't|without|already (have|hold)|must (have|hold|possess)|required|eligible to work)\b", re.I)
LEGAL = r"\b(b\.?v\.?|n\.?v\.?|holding|holdings|group|groep|nederland|netherlands|the netherlands|europe|international|bv|nv|ltd|gmbh|inc)\b"
GENERIC = {"the", "dutch", "global", "digital", "solutions", "technologies", "technology", "services", "systems", "partners", "energy", "health", "data", "software", "consulting"}


def norm(name: str) -> str:
    n = name.lower().replace("&", " and ")
    n = re.sub(LEGAL, " ", n)
    n = re.sub(r"[^a-z0-9 ]+", " ", n)
    return re.sub(r"\s+", " ", n).strip()


def bare(domain: str) -> str:
    d = (domain or "").lower().strip()
    d = re.sub(r"^https?://", "", d)
    d = re.sub(r"^www\.", "", d)
    return d.split("/")[0]


def age_days(iso: str) -> int:
    try:
        return max(0, (TODAY - datetime.fromisoformat(iso.replace("Z", "+00:00")).date()).days)
    except ValueError:
        return 0


def load_csv(p: Path):
    return list(csv.DictReader(p.open(encoding="utf-8")))


def load_json(p: Path, default):
    return json.loads(p.read_text()) if p.exists() else default


P = {
    "tam": ROOT / "data/tam/tam_v0.csv",
    "match": ROOT / "data/tam/tam_hubspot_match.csv",
    "jobs": ROOT / f"data/signals/amplemarket_jobs_{INPUT_DAY}.json",
    "jobs2": ROOT / f"data/signals/amplemarket_jobs2_{INPUT_DAY}.json",
    "discovery": ROOT / f"data/signals/amplemarket_discovery_{INPUT_DAY}.json",
    "s06": ROOT / f"data/signals/s06_{INPUT_DAY}.json",
    "deals": ROOT / f"data/hubspot/deals_not_won_{INPUT_DAY}.csv",
    "emails": ROOT / f"data/hubspot/outbound_email_span_{INPUT_DAY}.csv",
}
_interns = [f for f in sorted((ROOT / "data/signals").glob("interns_????-??-??.json")) if f.stem[-10:] <= DAY]
if _interns:
    P["interns"] = _interns[-1]

tam = {r["radar_id"]: r for r in load_csv(P["tam"])}
match = {r["radar_id"]: r for r in load_csv(P["match"])}
jobs = json.loads(P["jobs"].read_text())
jobs2 = load_json(P["jobs2"], [])
disc = load_json(P["discovery"], {"companies": [], "total": 0})
s06 = load_json(P["s06"], {"companies": []}) if RULES == "v1" else {"companies": []}
deals = load_csv(P["deals"]) if RULES == "v1" and P["deals"].exists() else []
emails = {r["company_id"]: r for r in load_csv(P["emails"])} if RULES == "v1" and P["emails"].exists() else {}
ind_new = []
if RULES == "v1":
    for f in sorted((ROOT / "data/signals").glob("ind_new_*.json")):
        d = json.loads(f.read_text())
        if 0 <= (TODAY - date.fromisoformat(d["register_updated"])).days <= NEW_SPONSOR_MAX_AGE:
            ind_new += [{**c, "register_updated": d["register_updated"]} for c in d["companies"]]
interns = load_json(P["interns"], {"companies": []}) if RULES == "v1" and "interns" in P else {"companies": []}
pushed_on: dict[str, dict] = {}
if RULES == "v1":
    for push in load_json(ROOT / "data/radar/pushed.json", {"pushes": []})["pushes"]:
        for c in push["companies"]:
            if push["at"][:10] <= DAY:
                pushed_on[c["key"]] = {"date": push["at"][:10], "list": push["list_name"]}

by_name: dict[str, str] = {}
first_tokens: dict[str, str] = {}
for rid, r in tam.items():
    for n in [r["name"], *[a for a in r["alt_names"].split("|") if a]]:
        k = norm(n)
        if k and len(k) > 2:
            by_name.setdefault(k, rid)
            t = k.split()[0]
            if len(t) >= 3 and t not in GENERIC:
                first_tokens.setdefault(t, r["name"])
by_domain = {bare(m["hubspot_domain"]): rid for rid, m in match.items() if m["hubspot_domain"]}
hs_to_rid: dict[str, str] = {}
for rid, m in match.items():
    for i in (m.get("hubspot_ids") or m.get("hubspot_id") or "").split(";"):
        if i:
            hs_to_rid.setdefault(i, rid)


def ind_unsure(name: str) -> str:
    k = norm(name)
    t = k.split()[0] if k else ""
    return first_tokens.get(t, "") if len(t) >= 3 and t not in GENERIC else ""


cands: dict[str, dict] = {}


def cand(key: str, **kw) -> dict:
    c = cands.setdefault(key, {"key": key, "signals": [], "sources": set()})
    for k, v in kw.items():
        if v not in (None, "") and not c.get(k):
            c[k] = v
    return c


for j in [*jobs, *jobs2]:
    key = j.get("key") or j["radar_id"]
    c = cand(key, radar_id=j.get("radar_id"), name=j["name"], domain=bare(j["domain"]))
    if j.get("radar_id"):
        c["sources"].add("ind")
    c["sampled"] = True
    if not j.get("found"):
        c["amp_found"] = False
        continue
    c["amp_found"] = True
    c["nl_jobs"] = j.get("nl_count", 0)
    c["nl_reloc"] = j.get("nl_relocatable", 0)
    c["nl_30d"] = j.get("nl_last_30d", 0)
    c["ads"] = j.get("ads", [])

for d in disc.get("companies", []):
    dom = bare(d.get("domain", ""))
    rid = by_domain.get(dom) or by_name.get(norm(d["name"]))
    key = rid or f"amp:{d.get('amplemarket_id') or dom}"
    c = cand(key, radar_id=rid, name=d["name"] if not rid else None, domain=dom)
    if rid and not c.get("name"):
        c["name"] = match.get(rid, {}).get("hubspot_name") or tam[rid]["name"]
    c["sources"].add("job_search")
    if rid:
        c["sources"].add("ind")
    c["employees"] = d.get("employees")
    c["location"] = d.get("location")
    c["industry"] = d.get("industry")
    c["amp_excluded"] = bool(d.get("excluded"))

for e in s06.get("companies", []):
    rid = by_name.get(norm(e["name"]))
    key = rid or f"s06:{norm(e['name'])}"
    c = cand(key, radar_id=rid, name=e["name"])
    c["sources"].add("s06")
    if rid:
        c["sources"].add("ind")
    c["location"] = c.get("location") or f"{e['nl_city']} (head office {e['origin']})"
    c["foreign_entrant"] = True
    c["signals"].append({"kind": "foreign_entrant", "label": f"{e['source']}: {e['note']}", "date": e["date"],
                         "strength": 0.6, "half_life": 60, "url": e.get("url")})

for e in ind_new:
    rid = e["kvk"] if e["kvk"] in tam else None
    key = rid or f"ind:{e['kvk']}"
    c = cand(key, radar_id=rid, name=(match.get(rid, {}).get("hubspot_name") or tam[rid]["name"]) if rid else e["name"])
    c["sources"].add("ind")
    c["new_sponsor"] = True
    c["signals"].append({"kind": "new_sponsor", "label": f"New on the IND sponsor register (published {e['register_updated']})",
                         "date": e["register_updated"], "strength": 0.7, "half_life": 60, "url": IND_URL})

intern_programmes = []
for e in interns["companies"]:
    rid = by_domain.get(bare(e.get("domain") or "")) or by_name.get(norm(e["name"]))
    key = rid or f"intern:{e['ident'].removeprefix('name:')}"
    c = cand(key, radar_id=rid, name=e["name"] if not rid else (match.get(rid, {}).get("hubspot_name") or tam[rid]["name"]), domain=bare(e.get("domain") or ""))
    c["sources"].add("interns")
    if rid:
        c["sources"].add("ind")
    c["interns"] = True
    c["employees"] = c.get("employees") or e.get("employees_nl")
    c["signals"].append({"kind": "intern_programme", "label": e["label"], "date": e.get("detected") or DAY, "strength": 0.5, "half_life": 60,
                         "url": e.get("url"), "window_start": e["window_start"], "window_end": e["window_end"]})
    for pg in e.get("programmes", []):
        intern_programmes.append({"company_key": key, "name": c.get("name") or e["name"], "domain": e.get("domain"), **pg})

matched_disc = sum(1 for c in cands.values() if "job_search" in c["sources"] and c.get("radar_id"))


def hq_of(c: dict):
    if c.get("foreign_entrant"):
        return "foreign"
    loc = (c.get("location") or "").lower()
    if not loc:
        return None
    return "nl" if "netherlands" in loc else "foreign"


def add_job_signals(c: dict) -> None:
    ads = c.get("ads") or []
    hit_ads = [a for a in ads if any(any(s in h.lower() for s in STRONG) for h in a.get("hits", []))]
    strong = [a for a in hit_ads if not NEGATED.search(a.get("snippet") or "")]
    if strong:
        a = min(strong, key=lambda x: age_days(x["first_seen_at"]))
        hit = next(h for h in a["hits"] if any(s in h.lower() for s in STRONG))
        c["signals"].append({"kind": "visa_ad", "label": f"“{hit}” in a {a['title']} ad", "date": a["first_seen_at"][:10],
                             "strength": 1.0, "half_life": 45, "url": a.get("url"), "snippet": a.get("snippet")})
    for a in hit_ads:
        if a not in strong:
            c["signals"].append({"kind": "no_sponsor", "label": f"{a['title']} ad is for local hires only", "date": a["first_seen_at"][:10],
                                 "strength": 0.0, "half_life": 45, "url": a.get("url"), "snippet": a.get("snippet")})
    reloc = c.get("nl_reloc", 0)
    if reloc:
        newest = max((a["first_seen_at"] for a in ads), default=f"{DAY}T00:00:00Z")
        s = R.hiring_strength_v1(reloc, c.get("employees"), CFG) if RULES == "v1" else round(min(0.6, 0.12 * reloc), 2)
        roles = "1 open NL role" if reloc == 1 else f"{reloc} open NL roles"
        small = " (a lot for its size)" if RULES == "v1" and c.get("employees") is not None and c["employees"] < 100 else ""
        c["signals"].append({"kind": "hiring", "label": f"{roles} we often relocate for{small}, {c.get('nl_30d', 0)} new NL roles in 30 days",
                             "date": newest[:10], "strength": s, "half_life": 30, "url": ads[0].get("url") if ads else None})
    if any(a.get("lang") == "en" for a in ads) and not strong:
        a = next(a for a in ads if a.get("lang") == "en")
        c["signals"].append({"kind": "english_ad", "label": f"English-language NL ad: {a['title']}", "date": a["first_seen_at"][:10],
                             "strength": 0.2, "half_life": 30, "url": a.get("url")})
    if "job_search" in c["sources"] and not c.get("sampled"):
        c["signals"].append({"kind": "hiring", "label": "Open roles we often relocate for, ads not read yet",
                             "date": DAY, "strength": 0.2, "half_life": 30, "url": None})


base_status = sorted((ROOT / "data/radar").glob("duo_base_status_????-??-??.csv"))
base_rows = {r["group_key"]: r for r in load_csv(base_status[-1]) if r["domain"]} if base_status else {}
base_domain = {g: r["domain"] for g, r in base_rows.items()}

for c in cands.values():
    if not c.get("domain") and c.get("radar_id") in tam:
        c["domain"] = base_domain.get(tam[c["radar_id"]]["group_key"]) or None
    b = base_rows.get(tam[c["radar_id"]]["group_key"], {}) if c.get("radar_id") in tam else {}
    c["linkedin_url"] = b.get("linkedin_url") if b.get("domain") and b["domain"] == c.get("domain") else None
    add_job_signals(c)
    c["signals"] = [s for s in (R.tune(s, CFG) for s in c["signals"]) if s]
    m = match.get(c.get("radar_id") or "", {})
    c["fit_in"] = {
        "on_ind": "ind" in c["sources"],
        "ind_unsure": "" if "ind" in c["sources"] else ind_unsure(c.get("name") or ""),
        "reloc_read": c.get("nl_reloc", 0) > 0,
        "employees": c.get("employees"),
        "hq": hq_of(c),
        "reloc": c.get("nl_reloc", 0) > 0 or "job_search" in c["sources"],
        "foreign_entrant": bool(c.get("foreign_entrant")),
        "past_deal": m.get("lifecycle_stage") == "opportunity",
        "interns": bool(c.get("interns")),
    }
    ps = R.pre_sponsor(c["fit_in"]) if RULES == "v1" else None
    if ps and not c["fit_in"]["foreign_entrant"] and not any(s["kind"] == "no_sponsor" for s in c["signals"]):
        if ps == "verified":
            c["signals"].append({"kind": "pre_sponsor", "label": "Not on the IND sponsor register, but its NL ads are for roles we relocate for: will need sponsorship",
                                 "date": DAY, "strength": 0.4, "half_life": 60, "url": None})
        else:
            c["signals"].append({"kind": "pre_sponsor", "label": "Not found on the IND sponsor register; check the name, then read its ads",
                                 "date": DAY, "strength": 0.1, "half_life": 60, "url": None})

deal_by_company: dict[str, dict] = {}
for d in sorted(deals, key=lambda x: x["created"]):
    if d["company_id"]:
        deal_by_company[d["company_id"]] = d
deal_by_domain = {bare(d["domain"]): d for d in deal_by_company.values() if d.get("domain")}


def deal_for(c: dict):
    m = match.get(c.get("radar_id") or "", {})
    for i in (m.get("hubspot_ids") or m.get("hubspot_id") or "").split(";"):
        if i in deal_by_company:
            return deal_by_company[i]
    return deal_by_domain.get(c.get("domain") or "")


def reengage_due(deal: dict) -> dict | None:
    due = R.reengage(deal, TODAY, CFG["stalled_deal"]["settings"]["idle_days"])
    return due if due and CFG[due["kind"]]["live"] else None


def due_signal(due: dict) -> dict:
    s = R.tune({**due, "date": due["due"], "half_life": 120, "url": None}, CFG)
    s["age"] = age_days(s["date"])
    s["weight"] = R.signal_weight(s, TODAY)
    return s


rows = []
seen_deals: set[str] = set()
for c in cands.values():
    f, parts = (R.fit_v1 if RULES == "v1" else R.fit_v0)(c["fit_in"])
    c["signals"] = [s for s in (R.tune(s, CFG) for s in c["signals"]) if s]
    for s in c["signals"]:
        s["age"] = age_days(s["date"])
        s["weight"] = R.signal_weight(s, TODAY)
    m = match.get(c.get("radar_id") or "", {})
    stage, last, owner = m.get("lifecycle_stage", ""), m.get("last_contacted", ""), m.get("owner", "") or ""
    deal = deal_for(c) if RULES == "v1" else None
    status, reason, lane = "list", "", "new"
    if RULES == "v1":
        span = next((emails[i] for i in (m.get("hubspot_ids") or m.get("hubspot_id") or "").split(";") if i in emails), {})
        gate = R.contact_gate_v1(last, TODAY, span.get("first_email", ""), span.get("last_email", ""))
    else:
        gate = R.contact_gate_v0(last, TODAY)
    if stage == "customer":
        status, reason = "out", "Customer"
    elif c.get("amp_excluded"):
        status, reason = "out", "On the Amplemarket exclusion list"
    elif c["key"] in pushed_on and (TODAY - date.fromisoformat(pushed_on[c["key"]]["date"])).days <= PUSH_ATTEMPT_DAYS:
        pu = pushed_on[c["key"]]
        status, reason = "attempt", f"Pushed to Amplemarket on {pu['date']} ({pu['list']}), attempt running"
    elif deal is not None:
        seen_deals.add(deal["company_id"])
        lane = "reengage"
        due = reengage_due(deal)
        if due:
            c["signals"].append(due_signal(due))
            status, reason = "reengage", due["label"]
        else:
            status, reason = "out", f"Deal in HubSpot ({deal['stage']}), not due for a new attempt"
    elif gate:
        status, reason = gate
    elif any(sg["kind"] == "no_sponsor" for sg in c["signals"]) and not any(sg["kind"] == "visa_ad" for sg in c["signals"]):
        status, reason = "out", "Job ad rules out visa sponsorship"
    c["signals"].sort(key=lambda s: -s["weight"])
    timing = round(min(1.0, sum(s["weight"] for s in c["signals"])), 3)
    if status == "list" and f < 40:
        status, reason = "out", "Fit under 40"
    elif status == "list" and timing == 0:
        status, reason = "wait", "No signal yet"
    rows.append({
        "key": c["key"], "radar_id": c.get("radar_id"), "name": c.get("name") or c.get("domain"), "domain": c.get("domain"), "linkedin_url": c.get("linkedin_url"),
        "sources": sorted(c["sources"]), "new_to_tam": not c.get("radar_id"), "lane": lane,
        "fit": f, "fit_parts": parts, "timing": timing, "priority": round(f / 100 * timing, 3),
        "signals": c["signals"],
        "hubspot": {"id": m.get("hubspot_id") or (deal or {}).get("company_id"), "stage": stage or ("opportunity" if deal else ""),
                    "last_contacted": last, "owner": owner} if (m or deal) else None,
        "status": status, "reason": reason, "employees": c.get("employees"), "industry": c.get("industry"),
        "location": c.get("location"), "amp_found": c.get("amp_found", True), "nl_jobs": c.get("nl_jobs"), "nl_reloc": c.get("nl_reloc"),
        "pre_sponsor": (R.pre_sponsor(c["fit_in"]) if RULES == "v1" else None),
        "ind_guess": c["fit_in"]["ind_unsure"] or None,
        "deal_amount": float(deal["amount"]) if deal and deal.get("amount") else None,
    })

for cid, d in deal_by_company.items():
    if cid in seen_deals:
        continue
    due = reengage_due(d)
    if not due:
        continue
    sig = due_signal(due)
    rid = hs_to_rid.get(cid)
    f, parts = R.fit_v1({"on_ind": bool(rid), "ind_unsure": "", "employees": None, "hq": None, "reloc": False, "foreign_entrant": False})
    rows.append({
        "key": f"hs:{cid}", "radar_id": rid, "name": d["company"] or d["deal"], "domain": d.get("domain") or None,
        "sources": ["hubspot"] + (["ind"] if rid else []), "new_to_tam": False, "lane": "reengage",
        "fit": f, "fit_parts": parts, "timing": sig["weight"], "priority": round(f / 100 * sig["weight"], 3),
        "signals": [sig],
        "hubspot": {"id": cid, "stage": d.get("lifecycle") or "opportunity", "last_contacted": d.get("last_contacted", ""), "owner": ""},
        "status": "reengage", "reason": due["label"], "employees": None, "industry": None, "location": None,
        "amp_found": True, "nl_jobs": None, "nl_reloc": None, "pre_sponsor": None, "ind_guess": None,
        "deal_amount": float(d["amount"]) if d.get("amount") else None,
    })

rows.sort(key=lambda r: (-r["priority"], -r["fit"]))
on_list = R.fill_list(rows, CFG, LIST_SIZE)
for i, r in enumerate(on_list, 1):
    r["rank"] = i
re_list = sorted([r for r in rows if r["status"] == "reengage"],
                 key=lambda r: (-(len(r["signals"]) > 1), -r["timing"], -(r.get("deal_amount") or 0)))[:REENGAGE_SIZE]
for i, r in enumerate(re_list, 1):
    r["re_rank"] = i

summary = {
    "week_of": DAY,
    "rules": RULES,
    "tam_all": len(tam),
    "sam_drop_foreign": sum(1 for r in tam.values() if r["flag_foreign_legal_form"] == "1"),
    "sam_drop_education": sum(1 for r in tam.values() if r["flag_foreign_legal_form"] != "1" and r["flag_education"] == "1"),
    "sam_drop_staffing": sum(1 for r in tam.values() if r["flag_foreign_legal_form"] != "1" and r["flag_education"] != "1" and r["flag_staffing"] == "1"),
    "sam_grouped": sum(1 for r in tam.values() if r["sam_v0"] == "1") - len({r["group_key"] for r in tam.values() if r["sam_v0"] == "1"}),
    "tam": len({r["group_key"] for r in tam.values() if r["sam_v0"] == "1"}),
    "discovery_total": disc.get("total", 0),
    "discovery_pulled": len(disc.get("companies", [])),
    "discovery_on_tam": matched_disc,
    "discovery_new": len(disc.get("companies", [])) - matched_disc,
    "sampled": len(jobs),
    "checked_search": len(jobs2),
    "sample_found": sum(1 for j in jobs if j.get("found")),
    "sample_nl_jobs": sum(1 for j in jobs if j.get("nl_count", 0) > 0),
    "sample_reloc": sum(1 for j in jobs if j.get("nl_relocatable", 0) > 0),
    "sample_visa": sum(1 for r in rows if any(s["kind"] == "visa_ad" for s in r["signals"])),
    "sample_no_sponsor": sum(1 for r in rows if any(s["kind"] == "no_sponsor" for s in r["signals"])),
    "candidates": len(rows),
    "with_signal": sum(1 for r in rows if r["timing"] > 0),
    "attempt": sum(1 for r in rows if r["status"] == "attempt"),
    "cooldown": sum(1 for r in rows if r["status"] in ("cooldown", "attempt")),
    "out": sum(1 for r in rows if r["status"] == "out"),
    "on_list": len(on_list),
    "list_size": LIST_SIZE,
    "cooldown_days": R.V1_ATTEMPT_DAYS + R.V1_COOLDOWN_DAYS if RULES == "v1" else R.V0_COOLDOWN_DAYS,
    "attempt_days": R.V1_ATTEMPT_DAYS if RULES == "v1" else None,
    "pre_sponsor_verified": sum(1 for r in rows if r.get("pre_sponsor") == "verified"),
    "pre_sponsor_likely": sum(1 for r in rows if r.get("pre_sponsor") == "likely"),
    "pre_sponsor_on_list": sum(1 for r in on_list if r.get("pre_sponsor")),
    "ind_guess": sum(1 for r in rows if r.get("ind_guess")),
    "foreign_entrants": len(s06.get("companies", [])),
    "reengage_due": sum(1 for r in rows if r["status"] == "reengage"),
    "reengage_on_list": len(re_list),
    "reengage_size": REENGAGE_SIZE,
    "deals_checked": len(deal_by_company),
    "new_sponsors": len(ind_new),
    "new_sponsors_on_list": sum(1 for r in on_list if any(s["kind"] == "new_sponsor" for s in r["signals"])),
    "pushed": sum(1 for r in rows if r["reason"].startswith("Pushed to Amplemarket")),
    "interns": len(interns["companies"]),
    "interns_in_window": sum(1 for r in rows if any(s["kind"] == "intern_programme" and s["weight"] > 0 for s in r["signals"])),
    "capped": sum(1 for r in rows if r["reason"].startswith("Weekly cap")),
    "interns_on_list": sum(1 for r in on_list if any(s["kind"] == "intern_programme" for s in r["signals"])),
    "signal_config": CFG_FROM,
    "inputs_from": INPUT_DAY,
}

suffix = "" if RULES == "v1" else "_v0"
out = ROOT / f"data/radar/radar_week_{DAY}{suffix}.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps({"summary": summary, "rows": rows, "intern_programmes": intern_programmes}, ensure_ascii=False, indent=1))


def employees_of(size: str):
    s = re.sub(r"[.,]", "", size or "")
    m = re.match(r"^(\d+)\s*staff", s, re.I) or re.search(r"\d+\s*-\s*(\d+)", s) or re.search(r"(\d+)\+", s)
    return int(m.group(1)) if m else None


if RULES == "v1":
    base_all = {r["group_key"]: r for r in load_csv(base_status[-1])} if base_status else {}
    fit_all = {}
    for rid, t in tam.items():
        b = base_all.get(t["group_key"], {})
        f, parts = R.fit_v1({"on_ind": t["ind_sponsor"] == "1", "ind_unsure": "", "reloc_read": False, "employees": employees_of(b.get("size", "")),
                             "hq": None, "reloc": False, "foreign_entrant": False})
        fit_all[rid] = {"fit": f, "parts": parts, "base": b.get("status") or None}
    for r in rows:
        fit_all[r["key"]] = {"fit": r["fit"], "parts": r["fit_parts"], "base": fit_all.get(r["key"], {}).get("base")}
    (ROOT / f"data/radar/fit_all_{DAY}.json").write_text(json.dumps({"week_of": DAY, "rules": RULES, "companies": fit_all}, ensure_ascii=False))

if RULES == "v1":
    snap = ROOT / f"data/snapshots/{DAY}"
    snap.mkdir(parents=True, exist_ok=True)
    manifest = {"week_of": DAY, "rules": RULES, "created": datetime.now().isoformat(timespec="seconds"), "files": {}}
    ind_raw = sorted((ROOT / "data/raw").glob("ind-arbeid-*.csv"))
    extra = {f"ind_new_{i}": f for i, f in enumerate(sorted((ROOT / "data/signals").glob("ind_new_*.json")))}
    for k, p in {**P, **extra, "pushed": ROOT / "data/radar/pushed.json", "ind_raw": ind_raw[-1] if ind_raw else None, "output": out}.items():
        if p and Path(p).exists():
            shutil.copy2(p, snap / Path(p).name)
            manifest["files"][k] = {"file": Path(p).name, "sha256": hashlib.sha256(Path(p).read_bytes()).hexdigest()[:16]}
    (snap / "manifest.json").write_text(json.dumps(manifest, indent=1))

print(json.dumps(summary, indent=1))
print("top 10:")
for r in on_list[:10]:
    print(f"{r['rank']:>2} {r['priority']:.2f} fit {r['fit']:>3} t {r['timing']:.2f} {r['name'][:30]:<30} {r['signals'][0]['label'][:70] if r['signals'] else ''}")
if re_list:
    print("re-engage:")
    for r in re_list:
        print(f"{r['re_rank']:>2} t {r['timing']:.2f} {r['name'][:30]:<30} {r['reason'][:80]}")

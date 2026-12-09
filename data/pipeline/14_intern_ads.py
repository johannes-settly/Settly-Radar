"""S15 internship signal, weekly: find companies with internship ads in NL on public ATS job boards, combine them with
the career fair lists, and time outreach to the next intake.

Usage: python3 data/pipeline/14_intern_ads.py [YYYY-MM-DD] [--no-search] [--max-searches N]
Reads  data/signals/intern_fairs_<latest>.json (13_intern_fairs.py), signal_types.settings for intern_programme (Supabase)
Keeps  data/signals/intern_boards.json      every ATS board found so far, and which fair companies were checked
       data/signals/intern_programmes.json  intakes seen per company, so a programme comes back every year
       data/signals/intern_domains.json     websites found by web search for companies without one
Writes data/signals/interns_<date>.json     one entry per company with an intern programme and its outreach window

Sources (all public, no login):
  discovery  Firecrawl web search "site:<ats host> internship <city>" (4 credits per 20 results); board slugs are kept
  fairs      fair companies are linked to their ATS board via their careers page, or a slug guess checked against the board name
  websites   Firecrawl web search '"<name>" official website' (2 credits) for companies without a domain; the domain must
             be spelled from the name's own words and not be a directory. Misses are retried after 90 days
  ATS feeds  Greenhouse boards-api, Lever postings API, Recruitee /api/offers, Teamtailor /jobs.rss, Personio /xml
Company-level data only: titles, locations, dates and ad text, no people.
"""

import html
import json
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import intern_rules as I  # noqa: E402
import radar_rules as R  # noqa: E402
from domain_rules import core, host_of, pick_strict, words  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
ARGS = sys.argv[1:]
DAY = next((a for a in ARGS if re.fullmatch(r"\d{4}-\d{2}-\d{2}", a)), date.today().isoformat())
TODAY = date.fromisoformat(DAY)
NO_SEARCH = "--no-search" in ARGS
MAX_SEARCHES = int(ARGS[ARGS.index("--max-searches") + 1]) if "--max-searches" in ARGS else 40
ENV = R._env(ROOT)
CFG, CFG_FROM = R.load_signal_config(ROOT)
S = I.settings(CFG["intern_programme"]["settings"])
BOARDS = ROOT / "data/signals/intern_boards.json"
PROGRAMMES = ROOT / "data/signals/intern_programmes.json"
DOMAINS = ROOT / "data/signals/intern_domains.json"
DOMAIN_RETRY_DAYS = 90
UA = {"User-Agent": "Mozilla/5.0 (compatible; SettlyRadar/1.0; company research)"}
REPROBE_DAYS = 30
RECURRING_DAYS = 400

SEARCH_HOSTS = ["jobs.lever.co", "boards.greenhouse.io", "job-boards.greenhouse.io", "recruitee.com", "teamtailor.com", "jobs.personio.de"]
SEARCH_TERMS = ["internship Amsterdam", "internship Netherlands", "intern Rotterdam", "internship Utrecht", "internship Eindhoven",
                "stage Amsterdam", "graduate programme Netherlands"]
ATS_URL = [
    ("greenhouse", re.compile(r"(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io/(?:embed/job_board\?for=)?([a-z0-9_-]+)", re.I)),
    ("lever", re.compile(r"jobs(?:\.eu)?\.lever\.co/([a-z0-9_.-]+)", re.I)),
    ("recruitee", re.compile(r"([a-z0-9-]+)\.recruitee\.com", re.I)),
    ("teamtailor", re.compile(r"([a-z0-9-]+)\.teamtailor\.com", re.I)),
    ("personio", re.compile(r"([a-z0-9-]+)\.jobs\.personio\.(?:de|com)", re.I)),
]
NOT_SLUGS = {"www", "app", "api", "embed", "jobs", "career", "careers", "support", "help", "boards"}
LEGAL = re.compile(r"\b(b\.?v\.?|n\.?v\.?|holding|group|groep|nederland|netherlands|the netherlands|europe|international|inc|ltd|gmbh|se)\b")


def http(url: str, data: bytes | None = None, headers: dict | None = None, timeout: int = 30) -> tuple[int, str]:
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, r.read().decode("utf-8", "ignore")
        except urllib.error.HTTPError as e:
            if e.code in (404, 410, 401, 403):
                return e.code, ""
            time.sleep(2 * (attempt + 1))
        except Exception:
            time.sleep(2 * (attempt + 1))
    return 0, ""


def norm(name: str) -> str:
    n = LEGAL.sub(" ", (name or "").lower().replace("&", " and "))
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", n)).strip()


def bare(url_or_domain: str | None) -> str | None:
    if not url_or_domain:
        return None
    host = urlparse(url_or_domain if "://" in url_or_domain else f"https://{url_or_domain}").netloc.lower().removeprefix("www.")
    host = re.sub(r"^(careers|career|jobs|werkenbij|werkenbij-[a-z]+|join|work)\.", "", host)
    if not host or any(h in host for h in ("greenhouse.io", "lever.co", "recruitee.com", "teamtailor.com", "personio.", "workable.com")):
        return None
    return host


def text_of(fragment: str) -> str:
    t = html.unescape(html.unescape(fragment or ""))
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t)).strip()


def board_of(url: str) -> tuple[str, str] | None:
    for ats, rx in ATS_URL:
        m = rx.search(url or "")
        if m and m.group(1).lower() not in NOT_SLUGS:
            return ats, m.group(1).lower()
    return None


def same_company(a: str, b: str) -> bool:
    ta, tb = set(norm(a).split()), set(norm(b).split())
    return bool(ta and tb) and (norm(a) == norm(b) or bool({t for t in ta & tb if len(t) >= 4}))


# ---------- ATS feeds: each returns (company name or None, [ad]) with ad = {title, location, url, posted, text}

def greenhouse(slug: str) -> tuple[str | None, list[dict]] | None:
    for host in ("boards-api.greenhouse.io", "boards-api.eu.greenhouse.io"):
        code, body = http(f"https://{host}/v1/boards/{slug}/jobs?content=true")
        if code == 200:
            jobs = json.loads(body).get("jobs", [])
            name = jobs[0].get("company_name") if jobs else None
            if not name:
                c, b = http(f"https://{host}/v1/boards/{slug}")
                name = json.loads(b).get("name") if c == 200 else None
            return name, [{"title": j["title"], "location": ", ".join([j.get("location", {}).get("name") or ""] + [o.get("name") or "" for o in j.get("offices", [])]),
                           "url": j["absolute_url"], "posted": (j.get("first_published") or j.get("updated_at") or "")[:10],
                           "text": text_of(j.get("content", ""))} for j in jobs]
    return None


def lever(slug: str) -> tuple[str | None, list[dict]] | None:
    for host in ("api.lever.co", "api.eu.lever.co"):
        code, body = http(f"https://{host}/v0/postings/{slug}?mode=json")
        if code == 200:
            jobs = json.loads(body)
            return None, [{"title": j["text"], "location": ", ".join([j["categories"].get("location") or "", *(j["categories"].get("allLocations") or []), j.get("country") or ""]),
                           "url": j["hostedUrl"], "posted": datetime.fromtimestamp(j["createdAt"] / 1000, timezone.utc).date().isoformat() if j.get("createdAt") else "",
                           "text": " ".join([j.get("descriptionPlain") or "", j.get("additionalPlain") or "", j["categories"].get("commitment") or ""])} for j in jobs]
    return None


def recruitee(slug: str) -> tuple[str | None, list[dict]] | None:
    code, body = http(f"https://{slug}.recruitee.com/api/offers/")
    if code != 200:
        return None
    offers = json.loads(body).get("offers", [])
    name = offers[0].get("company_name") if offers else None
    return name, [{"title": o["title"], "location": ", ".join(filter(None, [o.get("location"), o.get("city"), o.get("country")])),
                   "url": o.get("careers_url"), "posted": (o.get("published_at") or o.get("created_at") or "")[:10],
                   "text": text_of((o.get("description") or "") + " " + (o.get("requirements") or "")), "site": o.get("careers_url")} for o in offers]


def teamtailor(slug: str) -> tuple[str | None, list[dict]] | None:
    code, body = http(f"https://{slug}.teamtailor.com/jobs.rss")
    if code != 200 or "<rss" not in body[:500]:
        return None
    name = text_of((re.search(r"<title>(.*?)</title>", body, re.S) or [None, ""])[1])
    ads = []
    for item in re.findall(r"<item>(.*?)</item>", body, re.S):
        def tag(t):
            m = re.search(rf"<{t}>(.*?)</{t}>", item, re.S)
            return text_of(m.group(1).replace("<![CDATA[", "").replace("]]>", "")) if m else ""
        try:
            posted = parsedate_to_datetime(tag("pubDate")).date().isoformat()
        except (TypeError, ValueError):
            posted = ""
        locs = ", ".join(text_of(x) for x in re.findall(r"<tt:(?:city|country|name)>(.*?)</tt:", item, re.S))
        ads.append({"title": tag("title"), "location": locs, "url": tag("link"), "posted": posted, "text": tag("description")})
    return name, ads


def personio(slug: str) -> tuple[str | None, list[dict]] | None:
    for tld in ("de", "com"):
        code, body = http(f"https://{slug}.jobs.personio.{tld}/xml")
        if code == 200 and "<position>" in body:
            ads, name = [], None
            for p in re.findall(r"<position>(.*?)</position>", body, re.S):
                def tag(t):
                    m = re.search(rf"<{t}>(.*?)</{t}>", p, re.S)
                    return text_of(m.group(1).replace("<![CDATA[", "").replace("]]>", "")) if m else ""
                name = name or tag("subcompany") or None
                offices = ", ".join(text_of(o) for o in re.findall(r"<office>(.*?)</office>", p, re.S))
                ads.append({"title": tag("name"), "location": offices, "url": tag("applyUrl") or f"https://{slug}.jobs.personio.{tld}/job/{tag('id')}",
                            "posted": tag("createdAt")[:10], "text": tag("jobDescriptions") + " " + tag("schedule") + " " + tag("employmentType")})
            return name, ads
    return None


FEEDS = {"greenhouse": greenhouse, "lever": lever, "recruitee": recruitee, "teamtailor": teamtailor, "personio": personio}


# ---------- discovery

def discover(reg: dict) -> int:
    key = ENV.get("FIRECRAWL_API_KEY")
    if NO_SEARCH or not key:
        print("Discovery search skipped" + ("" if NO_SEARCH else " (no FIRECRAWL_API_KEY)"))
        return 0
    queries = [f"site:{h} {t}" for t in SEARCH_TERMS for h in SEARCH_HOSTS][:MAX_SEARCHES]
    added, credits = 0, 0
    for q in queries:
        body = json.dumps({"query": q, "limit": 20, "country": "NL"}).encode()
        code, out = http("https://api.firecrawl.dev/v2/search", body, {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}, 60)
        if code != 200:
            print(f"  search failed ({code}): {q}")
            continue
        d = json.loads(out)
        credits += d.get("creditsUsed") or 0
        for r in d.get("data", {}).get("web", []) or []:
            b = board_of(r.get("url", ""))
            if b and f"{b[0]}:{b[1]}" not in reg["boards"]:
                reg["boards"][f"{b[0]}:{b[1]}"] = {"ats": b[0], "slug": b[1], "name": None, "domain": None, "via": "search", "query": q, "first_seen": DAY}
                added += 1
    print(f"Discovery: {len(queries)} searches, {credits} credits, {added} new boards")
    return added


def link_fair_company(c: dict) -> tuple[str, str] | None:
    """Careers URL on an ATS host, else an ATS link on the careers page, else a slug guess whose board name matches."""
    b = board_of(c.get("careers_url") or "")
    if b:
        return b
    if c.get("careers_url"):
        code, page = http(c["careers_url"], timeout=20)
        if code == 200:
            for m in re.finditer(r'https?://[^"\'\s<>]+', page):
                b = board_of(m.group(0))
                if b:
                    return b
    stems = {re.sub(r"[^a-z0-9]", "", norm(c["name"])), re.sub(r"\s+", "-", norm(c["name"]))}
    if c.get("domain"):
        stems.add(c["domain"].split(".")[0])
    for slug in [s for s in stems if len(s) >= 3]:
        for ats in ("greenhouse", "recruitee", "teamtailor", "lever", "personio"):
            got = FEEDS[ats](slug)
            if got is None:
                continue
            name = got[0]
            named_ok = name and same_company(name, c["name"])
            slug_ok = not name and c.get("domain") and slug == c["domain"].split(".")[0]
            if named_ok or slug_ok:
                return ats, slug
    return None


def find_domains(names: list[str]) -> dict[str, str]:
    """Website per company name, from the cache or one web search each. Returns norm(name) -> domain."""
    cache = load(DOMAINS, {})
    key = ENV.get("FIRECRAWL_API_KEY")
    fresh = lambda v: v.get("domain") or (TODAY - date.fromisoformat(v["checked"])).days <= DOMAIN_RETRY_DAYS
    todo = sorted({n for n in names if words(n) and not (norm(n) in cache and fresh(cache[norm(n)]))})
    if todo and (NO_SEARCH or not key):
        print(f"Website lookup skipped for {len(todo)} companies" + ("" if NO_SEARCH else " (no FIRECRAWL_API_KEY)"))
        todo = []

    def one(name: str) -> tuple[str, dict]:
        body = json.dumps({"query": f'"{core(name)}" official website', "limit": 5}).encode()
        code, out = http("https://api.firecrawl.dev/v2/search", body, {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}, 60)
        hosts = [host_of(w.get("url", "")) for w in (json.loads(out).get("data") or {}).get("web") or []] if code == 200 else []
        return name, {"name": name, "hosts": hosts, "domain": pick_strict(hosts, name), "checked": DAY, "ok": code == 200}

    with ThreadPoolExecutor(4) as ex:
        for name, v in ex.map(one, todo):
            if v.pop("ok"):
                cache[norm(name)] = v
    if todo:
        DOMAINS.write_text(json.dumps(cache, ensure_ascii=False, indent=1))
        print(f"Website lookup: {len(todo)} searched, {sum(1 for n in todo if cache.get(norm(n), {}).get('domain'))} found")
    picked = {k: pick_strict(v["hosts"], v["name"]) for k, v in cache.items()}
    return {k: d for k, d in picked.items() if d}


# ---------- main

def load(p: Path, default):
    return json.loads(p.read_text()) if p.exists() else default


def main():
    reg = load(BOARDS, {"boards": {}, "fair_probes": {}})
    fair_files = sorted((ROOT / "data/signals").glob("intern_fairs_????-??-??.json"))
    fairs = load(fair_files[-1], {"companies": []}) if fair_files else {"companies": []}
    discover(reg)

    todo = [c for c in fairs["companies"]
            if (TODAY - date.fromisoformat(reg["fair_probes"].get(f"{c['fair']}:{norm(c['name'])}", {}).get("checked", "2000-01-01"))).days > REPROBE_DAYS]
    print(f"Linking {len(todo)} fair companies to ATS boards …")
    with ThreadPoolExecutor(12) as ex:
        for c, b in zip(todo, ex.map(link_fair_company, todo)):
            reg["fair_probes"][f"{c['fair']}:{norm(c['name'])}"] = {"checked": DAY, "board": f"{b[0]}:{b[1]}" if b else None}
            if b:
                e = reg["boards"].setdefault(f"{b[0]}:{b[1]}", {"ats": b[0], "slug": b[1], "name": None, "domain": None, "via": "fair", "first_seen": DAY})
                e["name"] = e["name"] or c["name"]
                e["domain"] = e["domain"] or c.get("domain")
    board_for_fair = {k: v["board"] for k, v in reg["fair_probes"].items() if v.get("board")}

    boards = list(reg["boards"].values())
    print(f"Reading {len(boards)} ATS boards …")
    with ThreadPoolExecutor(12) as ex:
        feeds = list(ex.map(lambda b: FEEDS[b["ats"]](b["slug"]), boards))
    ads_seen, nl_intern = 0, 0
    companies: dict[str, dict] = {}

    def company(name: str, domain: str | None) -> dict:
        ident = domain or f"name:{norm(name)}"
        for k, c in companies.items():
            if (domain and c["domain"] == domain) or norm(c["name"]) == norm(name):
                ident = k
                break
        return companies.setdefault(ident, {"ident": ident, "name": name, "domain": domain, "ads": [], "fairs": [], "boards": []})

    for b, got in zip(boards, feeds):
        b["last_checked"] = DAY
        if got is None:
            b["status"] = "gone"
            continue
        name, ads = got
        b["status"] = "ok"
        b["name"] = b["name"] or name or b["slug"]
        if not b.get("domain"):
            b["domain"] = next((d for d in (bare(a.get("site")) or bare(a.get("url")) for a in ads) if d), None)
        ads_seen += len(ads)
        hits = []
        for a in ads:
            if not (I.is_intern_title(a["title"], S) and I.is_nl(a["location"])):
                continue
            nl_intern += 1
            if not I.is_international(f"{a['title']}. {a['text']}", S):
                continue
            intake = I.parse_intake(f"{a['title']}. {a['text']}", TODAY)
            hits.append({"title": a["title"], "url": a["url"], "posted": a["posted"], "location": a["location"][:80],
                         "intake": intake.isoformat() if intake else None, "board": f"{b['ats']}:{b['slug']}"})
        if hits:
            c = company(b["name"], b.get("domain"))
            c["ads"] += hits
            c["boards"].append(f"{b['ats']}:{b['slug']}")

    for f in fairs["companies"]:
        if not f.get("english"):
            continue
        linked = board_for_fair.get(f"{f['fair']}:{norm(f['name'])}")
        bd = reg["boards"].get(linked or "", {})
        c = company(f["name"], f.get("domain") or bd.get("domain"))
        c["fairs"].append({k: f.get(k) for k in ("fair", "fair_name", "fair_date", "openings", "employees_nl", "profile_url")})
        c["employees_nl"] = c.get("employees_nl") or f.get("employees_nl")

    prog = load(PROGRAMMES, {"programmes": {}})
    for c in companies.values():
        seen = []
        if len(c["ads"]) >= S["min_openings"]:
            months = sorted({int(a["intake"][5:7]) for a in c["ads"] if a["intake"]}) or [None]
            seen += [(m, c["ads"][0]["board"].split(":")[0], f"{len(c['ads'])} internship ads", c["ads"][0]["url"]) for m in months]
        for f in c["fairs"]:
            if f.get("openings") is None or f["openings"] >= S["min_openings"]:
                seen.append((S["fair_intake_month"], f["fair"], f"At {f['fair_name']}", f.get("profile_url")))
        for m, source, evidence, url in seen:
            if m is None:
                continue
            k = f"{c['ident']}|{m}|{source}"
            p = prog["programmes"].setdefault(k, {"ident": c["ident"], "name": c["name"], "domain": c["domain"], "intake_month": m,
                                                   "source": source, "first_seen": DAY})
            p.update({"last_seen": DAY, "evidence": evidence, "evidence_url": url, "openings": len(c["ads"]) or None})

    out = []
    recurring: dict[str, list[dict]] = {}
    for p in prog["programmes"].values():
        if (TODAY - date.fromisoformat(p["last_seen"])).days <= RECURRING_DAYS:
            recurring.setdefault(p["ident"], []).append(p)
    for ident, ps in recurring.items():
        if ident not in companies:
            companies[ident] = {"ident": ident, "name": ps[0]["name"], "domain": ps[0]["domain"], "ads": [], "fairs": [], "boards": []}

    for c in companies.values():
        ads_ok = len(c["ads"]) >= S["min_openings"]
        fair_ok = [f for f in c["fairs"] if f.get("openings") is None or f["openings"] >= S["min_openings"]]
        past = recurring.get(c["ident"], [])
        if not (ads_ok or fair_ok or past):
            continue
        explicit = sorted(a["intake"] for a in c["ads"] if a["intake"] and a["intake"] >= I.add_months(TODAY, S["lead_months_close"]).isoformat())
        if ads_ok and explicit:
            intake, how = date.fromisoformat(explicit[0]), "start date in the ad"
        elif ads_ok:
            months = sorted({p["intake_month"] for p in past} | set(S["intakes"]))
            intake, how = I.next_intake(months, TODAY, S["lead_months_close"]), "next intake, hiring now"
        elif past or fair_ok:
            months = sorted({p["intake_month"] for p in past} | ({S["fair_intake_month"]} if fair_ok else set()))
            intake, how = I.next_intake(months, TODAY, S["lead_months_close"]), "usual intake"
        else:
            intake, how = I.next_intake(S["intakes"], TODAY, S["lead_months_close"]), "next default intake"
        ws, we = I.window(intake, S["lead_months_open"], S["lead_months_close"])
        bits = []
        if ads_ok:
            ats = sorted({a["board"].split(":")[0].capitalize() for a in c["ads"]})
            bits.append(f"{len(c['ads'])} English internship ads in NL ({', '.join(ats)})")
        for f in fair_ok:
            when = f" on {date.fromisoformat(f['fair_date']).strftime('%-d %b %Y')}" if f.get("fair_date") else ""
            n = f", {f['openings']} internships or graduation projects" if f.get("openings") else ""
            bits.append(f"at {f['fair_name']}{when}{n}")
        if not bits:
            bits.append(f"ran an intern programme before ({', '.join(sorted({p['source'] for p in past}))})")
        label = f"Intern programme: {'; '.join(bits)}. Intake {intake.strftime('%b %Y')} ({how})"
        url = (c["ads"][0]["url"] if c["ads"] else None) or (fair_ok[0].get("profile_url") if fair_ok else None) or (past[0].get("evidence_url") if past else None)
        posted = sorted(a["posted"] for a in c["ads"] if a["posted"])
        detected = posted[0] if ads_ok and posted else min((p["first_seen"] for p in past), default=DAY)
        out.append({"ident": c["ident"], "name": c["name"], "domain": c["domain"], "employees_nl": c.get("employees_nl"), "detected": detected,
                    "openings": len(c["ads"]) or max((f.get("openings") or 0 for f in fair_ok), default=0) or None,
                    "intake": intake.isoformat(), "intake_basis": how, "window_start": ws.isoformat(), "window_end": we.isoformat(),
                    "live": ws <= TODAY <= we, "sources": sorted({a["board"].split(":")[0] for a in c["ads"]} | {f["fair"] for f in fair_ok} | ({"recurring"} if past and not (ads_ok or fair_ok) else set())),
                    "label": label, "url": url, "ads": c["ads"][:10],
                    "programmes": [{k: p[k] for k in ("intake_month", "source", "first_seen", "last_seen", "evidence", "evidence_url", "openings") if k in p} for p in past]})

    found = find_domains([o["name"] for o in out if not o["domain"]])
    for o in out:
        if not o["domain"] and found.get(norm(o["name"])):
            o["domain"], o["domain_via"] = found[norm(o["name"])], "web search"
    for p in prog["programmes"].values():
        p["domain"] = p.get("domain") or found.get(norm(p["name"]))

    BOARDS.write_text(json.dumps(reg, ensure_ascii=False, indent=1))
    PROGRAMMES.write_text(json.dumps(prog, ensure_ascii=False, indent=1))
    summary = {"week_of": DAY, "settings_from": CFG_FROM, "boards": len(boards), "boards_ok": sum(1 for b in boards if b.get("status") == "ok"),
               "ads_seen": ads_seen, "nl_intern_ads": nl_intern, "companies": len(out), "with_domain": sum(1 for o in out if o["domain"]), "live_now": sum(1 for o in out if o["live"]),
               "from_ads": sum(1 for o in out if o["ads"]), "from_fairs": sum(1 for o in out if any(s in o["sources"] for s in ("delft_career_days", "maastricht_stem_day")))}
    path = ROOT / f"data/signals/interns_{DAY}.json"
    path.write_text(json.dumps({"summary": summary, "settings": S, "companies": sorted(out, key=lambda o: o["window_start"])}, ensure_ascii=False, indent=1))
    print(json.dumps(summary, indent=1))
    print(f"Wrote {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

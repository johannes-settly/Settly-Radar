"""Find website and employee count per company with two Firecrawl searches.

Usage: python3 06_enrich_firecrawl.py <tam.csv> <hubspot_match.csv> <out_prefix> [n] [seed]
Reads FIRECRAWL_API_KEY from the environment. Samples n companies from SAM v0 that HubSpot does not know.
Company-level data only.
"""
import csv, json, os, random, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse

KEY = os.environ["FIRECRAWL_API_KEY"]
LEGAL = r"\b(b\.?\s?v\.?|n\.?\s?v\.?|holding|nederland|netherlands|the netherlands|europe|group|international)\b"
DIRECTORIES = (
    "linkedin.", "indeed.", "glassdoor.", "kvk.nl", "opencorporates", "drimble", "bedrijvenregister", "oozo.",
    "companyinfo", "crunchbase", "zoominfo", "facebook.", "wikipedia.", "instagram.", "youtube.", "twitter.",
    "x.com", "dnb.com", "rocketreach", "apollo.io", "signalhire", "lusha", "werkzoeken", "nationalevacaturebank",
    "jobbird", "openkvk", "bedrijfsdatanl", "cylex", "telefoonboek", "goudengids", "ind.nl", "tracxn", "pitchbook",
    "craft.co", "owler", "leadiq", "zoominfo", "bloomberg", "kompass", "europages", "trustpilot", "werkenbij",
    "nl.jooble", "jobted", "careerjet", "monsterboard", "intermediair", "theorg.com", "cbinsights", "6sense",
)
SIZE_RANGE = re.compile(
    r"(\d[\d.,]*)\s*(?:-|–|to|tot)\s*(\d[\d.,]*)\s*\+?\s*(?:employees|medewerkers|werknemers|staff|mitarbeiter)", re.I)
SIZE_PLUS = re.compile(r"(\d[\d.,]*)\s*\+\s*(?:employees|medewerkers|werknemers)", re.I)
SIZE_ONE = re.compile(
    r"(?:(?:ruim|meer dan|over|circa|ca\.?|approximately|around|about|bijna)\s+)?(\d[\d.,]*)\s+"
    r"(?:employees|medewerkers|werknemers|fte|professionals|staff members|collega'?s)", re.I)


def search(query, limit=5):
    body = json.dumps({"query": query, "limit": limit, "country": "NL"}).encode()
    req = urllib.request.Request("https://api.firecrawl.dev/v2/search", body, {
        "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                d = json.load(r)
            return d.get("data", {}).get("web", []) or [], d.get("creditsUsed")
        except Exception as e:
            err = str(e)
            time.sleep(2 * (attempt + 1))
    return [], f"error: {err}"


def num(s):
    s = s.replace(".", "").replace(",", "")
    return int(s) if s.isdigit() else None


def core_tokens(name):
    n = re.sub(LEGAL, " ", name.lower())
    return [t for t in re.findall(r"[a-z0-9]+", n) if len(t) >= 3]


def pick_site(results, name):
    toks = core_tokens(name)
    best = None
    for i, r in enumerate(results):
        host = urlparse(r.get("url", "")).netloc.lower().removeprefix("www.")
        if not host or any(d in host for d in DIRECTORIES):
            continue
        hit = any(t in host.replace("-", "") for t in toks)
        score = (2 if hit else 0) + (1 if host.endswith(".nl") or host.endswith(".com") else 0) - i * 0.1
        if best is None or score > best[0]:
            best = (score, host, hit)
    if not best:
        return None, "none"
    return best[1], "name_in_domain" if best[2] else "first_non_directory"


def find_size(results):
    found = []
    for r in results:
        text = f"{r.get('title', '')} {r.get('description', '')}"
        host = urlparse(r.get("url", "")).netloc.lower().removeprefix("www.")
        for m in SIZE_RANGE.finditer(text):
            lo, hi = num(m.group(1)), num(m.group(2))
            if lo is not None and hi is not None and lo < hi < 1_000_000:
                found.append({"lo": lo, "hi": hi, "src": host, "text": m.group(0)})
        for m in SIZE_PLUS.finditer(text):
            lo = num(m.group(1))
            if lo:
                found.append({"lo": lo, "hi": None, "src": host, "text": m.group(0)})
        for m in SIZE_ONE.finditer(text):
            v = num(m.group(1))
            if v and 1 < v < 1_000_000 and not (1900 <= v <= 2030):
                found.append({"lo": v, "hi": v, "src": host, "text": m.group(0)})
    linkedin = [f for f in found if "linkedin." in f["src"] and f["hi"] != f["lo"]]
    return (linkedin or found or [None])[0], found


def enrich(row):
    name = row["name"]
    short = re.sub(LEGAL, " ", name, flags=re.I)
    short = re.sub(r"\s+", " ", short).strip(" .,-") or name
    site_res, c1 = search(f'"{short}"')
    size_res, c2 = search(f'"{short}" medewerkers OR employees')
    site, how = pick_site(site_res + size_res, name)
    size, all_sizes = find_size(size_res + site_res)
    return {
        "kvk": row["kvk_number"], "name": name, "query_name": short,
        "website": site, "website_how": how,
        "fte_lo": size and size["lo"], "fte_hi": size and size["hi"], "fte_src": size and size["src"],
        "fte_text": size and size["text"], "fte_candidates": all_sizes,
        "credits": [c1, c2],
        "results": [{"url": r.get("url"), "title": r.get("title"), "description": r.get("description")}
                    for r in site_res + size_res],
    }


def main():
    tam, match, out = sys.argv[1:4]
    n = int(sys.argv[4]) if len(sys.argv) > 4 else 25
    seed = int(sys.argv[5]) if len(sys.argv) > 5 else 27
    known = {r["radar_id"] for r in csv.DictReader(open(match))}
    pool = [r for r in csv.DictReader(open(tam)) if r["sam_v0"] == "1" and r["radar_id"] not in known]
    rows = random.Random(seed).sample(pool, n)
    t0 = time.time()
    with ThreadPoolExecutor(4) as ex:
        res = list(ex.map(enrich, rows))
    json.dump(res, open(out + ".json", "w"), indent=1, ensure_ascii=False)
    cols = ["kvk", "name", "website", "website_how", "fte_lo", "fte_hi", "fte_src", "fte_text"]
    with open(out + ".csv", "w", newline="") as f:
        w = csv.DictWriter(f, cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(res)
    credits = sum(c for r in res for c in r["credits"] if isinstance(c, int))
    print(f"{n} companies, {time.time() - t0:.0f}s, credits reported: {credits}")
    print(f"website found: {sum(1 for r in res if r['website'])}, name in domain: "
          f"{sum(1 for r in res if r['website_how'] == 'name_in_domain')}, fte found: "
          f"{sum(1 for r in res if r['fte_lo'])}")


if __name__ == "__main__":
    main()

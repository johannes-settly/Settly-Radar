"""S15 source B: companies at Dutch student career fairs. Run once a year, when the fairs publish their lists (Dec-Jan).

Usage: python3 data/pipeline/13_intern_fairs.py [YYYY-MM-DD]
Writes data/signals/intern_fairs_<date>.json
       {fairs: [{fair, url, fetched}], companies: [{name, domain, careers_url, fair, fair_date, employees_nl, openings, english, profile_url}]}

Fairs:
  Delft Career Days (dcd.tudelft.nl): ~190 company profiles with NL staff, number of internships/graduation projects,
    spoken languages, the Orientation Days date and an application URL. One profile fetched per second.
  Maastricht FSE STEM Career Day: company names and websites only.
Erasmus Recruitment Days publishes no company list (checked 9 Dec 2026). Company-level data only.
"""

import html
import json
import re
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path
from urllib.parse import urljoin, urlparse

ROOT = Path(__file__).resolve().parents[2]
DAY = next((a for a in sys.argv[1:] if re.fullmatch(r"\d{4}-\d{2}-\d{2}", a)), date.today().isoformat())
UA = {"User-Agent": "Mozilla/5.0 (compatible; SettlyRadar/1.0; company research)"}
DCD = "https://dcd.tudelft.nl/en/companies/"
UM = "https://www.maastrichtuniversity.nl/events/fse-stem-career-day-2027/companies"
MONTHS = {m: i for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august", "september",
                                       "october", "november", "december"], 1)}


def get(url: str) -> str:
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read().decode("utf-8", "ignore")
        except Exception as e:
            err = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"{url}: {err}")


def lines(page: str) -> list[str]:
    t = re.sub(r"<(script|style)\b.*?</\1>", " ", page, flags=re.S | re.I)
    t = html.unescape(re.sub(r"<[^>]+>", "\n", t))
    return [ln.strip() for ln in t.splitlines() if ln.strip()]


def after(ls: list[str], label: str) -> str | None:
    i = next((k for k, ln in enumerate(ls) if ln.lower().startswith(label.lower())), None)
    return ls[i + 1] if i is not None and i + 1 < len(ls) else None


def to_int(v: str | None) -> int | None:
    v = re.sub(r"[^\d]", "", v or "")
    return int(v) if v else None


def domain_of(url: str | None) -> str | None:
    if not url:
        return None
    host = urlparse(url if "://" in url else f"https://{url}").netloc.lower().removeprefix("www.")
    return host or None


def fair_date(text: str | None, year: int) -> str | None:
    m = re.match(r"(\d{1,2})\s+([a-z]+)", (text or "").lower())
    return date(year, MONTHS[m.group(2)], int(m.group(1))).isoformat() if m and m.group(2) in MONTHS else None


def delft() -> list[dict]:
    index = get(DCD)
    slugs = sorted(set(re.findall(r'href="(/en/companies/[a-z0-9\-]+/)"', index)))
    year = date.fromisoformat(DAY).year + (1 if date.fromisoformat(DAY).month >= 10 else 0)
    out = []
    for i, slug in enumerate(slugs):
        url = urljoin(DCD, slug)
        try:
            ls = lines(get(url))
        except RuntimeError as e:
            print(f"  skip {slug}: {e}")
            continue
        title = next((ln for ln in ls if ln.endswith("Delft Career Days")), None)
        name = ls[ls.index("Industry") - 1] if "Industry" in ls else (title or slug).split("•")[0].strip()
        apply_i = [k for k, ln in enumerate(ls) if ln == "Application procedure"]
        careers = next((ln for ln in ls[apply_i[-1] + 1:apply_i[-1] + 6] if re.match(r"https?://", ln)), None) if apply_i else None
        langs = (after(ls, "Spoken languages") or "").lower()
        ev = ls.index("Event participation") if "Event participation" in ls else len(ls)
        od = next((k for k in range(ev, len(ls)) if ls[k] == "Orientation Days"), None)
        out.append({
            "name": name, "fair": "delft_career_days", "fair_name": "Delft Career Days",
            "fair_date": fair_date(ls[od + 1] if od is not None and od + 1 < len(ls) else None, year),
            "employees_nl": to_int(after(ls, "Employees in the Netherlands")),
            "openings": to_int(after(ls, "Number of internships")),
            "english": "english" in langs, "careers_url": careers, "domain": domain_of(careers), "profile_url": url,
        })
        if (i + 1) % 25 == 0:
            print(f"  Delft {i + 1}/{len(slugs)}")
        time.sleep(1)
    return out


def maastricht() -> list[dict]:
    page = get(UM)
    start = page.find("Companies 20")
    stop = page.find("Companies at the", start + 1)
    section = page[start:stop if stop > 0 else None]
    out = []
    for card in section.split('data-component-id="um_corporate:card"')[1:]:
        href = re.search(r'href="(https?://[^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*Go to website', card)
        texts = [t for t in lines(card[card.find(">") + 1:]) if t != "Go to website"]
        if not texts:
            continue
        url = href.group(1) if href else None
        out.append({"name": texts[0], "fair": "maastricht_stem_day", "fair_name": "Maastricht FSE STEM Career Day", "fair_date": None,
                    "employees_nl": None, "openings": None, "english": True, "careers_url": url, "domain": domain_of(url), "profile_url": UM})
    return out


def main():
    companies, fairs = [], []
    for name, url, fn in (("Delft Career Days", DCD, delft), ("Maastricht FSE STEM Career Day", UM, maastricht)):
        print(f"{name} …")
        try:
            got = fn()
        except RuntimeError as e:
            print(f"  failed: {e}")
            got = []
        fairs.append({"fair": name, "url": url, "fetched": DAY, "companies": len(got)})
        companies += got
        print(f"  {len(got)} companies")
    out = ROOT / f"data/signals/intern_fairs_{DAY}.json"
    out.write_text(json.dumps({"fetched": DAY, "fairs": fairs, "companies": companies}, ensure_ascii=False, indent=1))
    print(f"Wrote {out.relative_to(ROOT)}: {len(companies)} companies, "
          f"{sum(1 for c in companies if c['domain'])} with a website, {sum(1 for c in companies if (c['openings'] or 0) > 0)} with internships listed")


if __name__ == "__main__":
    main()

"""Check the IND public register (Arbeid) for newly recognised sponsors.

Usage: python3 data/pipeline/10_ind_check.py [YYYY-MM-DD]   (default today)
Downloads the register, saves it as data/raw/ind-arbeid-<register date>.html/.csv when the IND has published
a new version, and compares its KvK numbers with the previous version.
Writes data/signals/ind_new_<register date>.json with the sponsors that were not on the previous version.
Prints a JSON summary on the last line of stdout. The IND updates the register monthly.
"""

import csv
import html
import json
import re
import sys
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw"
SIGNALS = ROOT / "data/signals"
URL = "https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid"
DAY = next((a for a in sys.argv[1:] if re.fullmatch(r"\d{4}-\d{2}-\d{2}", a)), date.today().isoformat())


def parse(text: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for name, kvk in re.findall(r'<tr><th scope="row">(.*?)</th><td>(.*?)</td></tr>', text, flags=re.S):
        name = html.unescape(re.sub(r"<[^>]+>", "", name)).strip()
        kvk = re.sub(r"\D", "", kvk)
        out.setdefault(kvk or f"nokvk:{name.lower()}", name)
    return out


def read_csv(p: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    for r in csv.DictReader(p.open(encoding="utf-8")):
        out.setdefault(r["kvk"] or f"nokvk:{r['ind_name'].lower()}", r["ind_name"])
    return out


def write_csv(p: Path, reg: dict[str, str]) -> None:
    with p.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["kvk", "ind_name"])
        for k, n in reg.items():
            w.writerow(["" if k.startswith("nokvk:") else k, n])


req = urllib.request.Request(URL, headers={"User-Agent": "SettlyRadar/0.1 (weekly register check)"})
text = urllib.request.urlopen(req, timeout=60).read().decode("utf-8")
m = re.search(r'name="dcterms\.modified" content="(\d{4}-\d{2}-\d{2})"', text)
updated = m.group(1) if m else DAY
reg = parse(text)
if len(reg) < 1000:
    sys.exit(f"Only {len(reg)} sponsors parsed: the IND page layout probably changed. Nothing saved.")

csv_path = RAW / f"ind-arbeid-{updated}.csv"
older = sorted(p for p in RAW.glob("ind-arbeid-*.csv") if p != csv_path)
prev_path = older[-1] if older else None
prev = read_csv(prev_path) if prev_path else {}
is_new_version = bool(prev_path) and set(reg) != set(prev) and not csv_path.exists()

summary = {"checked": DAY, "register_updated": updated, "sponsors": len(reg), "new_version": is_new_version,
           "previous": prev_path.name if prev_path else None, "new": 0, "removed": 0}
if not prev_path:
    (RAW / f"ind-arbeid-{updated}.html").write_text(text, encoding="utf-8")
    write_csv(csv_path, reg)
elif is_new_version:
    (RAW / f"ind-arbeid-{updated}.html").write_text(text, encoding="utf-8")
    write_csv(csv_path, reg)
    added = [{"kvk": k, "name": reg[k]} for k in reg if k not in prev and not k.startswith("nokvk:")]
    summary["new"] = len(added)
    summary["removed"] = sum(1 for k in prev if k not in reg)
    SIGNALS.mkdir(parents=True, exist_ok=True)
    (SIGNALS / f"ind_new_{updated}.json").write_text(json.dumps(
        {"register_updated": updated, "previous": prev_path.name, "checked": DAY, "companies": added},
        ensure_ascii=False, indent=1))

print(json.dumps(summary))

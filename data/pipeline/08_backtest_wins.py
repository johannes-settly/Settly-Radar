"""Backtest v0 and v1 rules on the wins of the last 12 months and on all 2026 deals.

Usage: python3 data/pipeline/08_backtest_wins.py
Reads  data/eval/wins_12m_2026-11-30.csv (hand-built from HubSpot, see research/backtest-closed-won.md),
       data/eval/deals_2026_scored.csv
Writes data/eval/backtest_v0_v1_2026-11-30.json (read by the dashboard)

Inputs per win are the facts at first touch (T0). Job signals cannot be replayed, so each win is scored twice:
without a job signal and with one (relocatable roles seen, ads read).
"""

import csv
import json
import statistics
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import radar_rules as R  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
wins = list(csv.DictReader(open(ROOT / "data/eval/wins_12m_2026-11-30.csv")))

# Facts from the HubSpot email history (research/backtest-closed-won.md). Re-engage: open deal with its last logged
# touch before the re-engagement that won. Attempt: first outbound email and the day the company replied.
REENGAGE = {
    "Kaleido (ViCentra)": {"stage_id": "open", "stage": "open deal", "created": "2025-01-23", "last_contacted": "2025-02-18", "lifecycle": "opportunity"},
    "Polarsteps": {"stage_id": "open", "stage": "open deal", "created": "2025-03-12", "last_contacted": "2024-08-07", "lifecycle": "opportunity"},
}
ATTEMPT = {"EUCLYD": ("2026-06-22", "2026-09-15", "2026-09-17"), "THORIZON": ("2026-07-10", "2026-09-25", "2026-10-01")}


def facts(w: dict, jobs: bool) -> dict:
    on_ind = w["on_ind_at_t0"] in ("likely", "yes")
    return {"on_ind": on_ind, "ind_unsure": "", "employees": int(w["staff"]), "hq": "nl" if w["hq"] == "NL" else "foreign",
            "reloc": jobs, "reloc_read": jobs, "foreign_entrant": False, "past_deal": w["name"] in REENGAGE}


out = []
for w in wins:
    t0 = date.fromisoformat(w["first_touch"])
    r = {"name": w["name"], "amount": int(w["amount_eur"]), "source": w["source"], "first_touch": w["first_touch"]}
    for v, fn in (("v0", R.fit_v0), ("v1", R.fit_v1)):
        r[f"fit_{v}"] = fn(facts(w, False))[0]
        r[f"fit_{v}_jobs"] = fn(facts(w, True))[0]
    r["pre_sponsor_v1"] = R.pre_sponsor(facts(w, True))
    if w["name"] in REENGAGE:
        d = REENGAGE[w["name"]]
        first_due = None
        for k in range(0, 400, 7):
            day = date.fromordinal(date.fromisoformat(d["created"]).toordinal() + k)
            if day >= t0:
                break
            if R.reengage({**d, "reason": "", "closed": ""}, day):
                first_due = day
                break
        r["reengage_first_due"] = first_due.isoformat() if first_due else None
        r["reengage_lead_days"] = (t0 - first_due).days if first_due else None
    if w["name"] in ATTEMPT:
        first, last_touch_before, reply = ATTEMPT[w["name"]]
        rd = date.fromisoformat(reply)
        r["gate_v0_at_reply"] = (R.contact_gate_v0(last_touch_before, rd) or ("list", ""))[1] or "back on the list"
        r["gate_v1_at_reply"] = (R.contact_gate_v1(last_touch_before, rd, first, last_touch_before) or ("list", ""))[1] or "back on the list"
    out.append(r)


def eligible(r, v, jobs):
    return r[f"fit_{v}{'_jobs' if jobs else ''}"] >= 40


summary = {}
for v in ("v0", "v1"):
    for jobs in (False, True):
        k = f"{v}{'_jobs' if jobs else ''}"
        el = [r for r in out if eligible(r, v, jobs)]
        summary[k] = {"eligible": len(el), "eligible_eur": sum(r["amount"] for r in el), "mean_fit": round(statistics.mean(r[f"fit_{k}"] for r in out))}
summary["reengage_found"] = [r["name"] for r in out if r.get("reengage_first_due")]
summary["pre_sponsor"] = [r["name"] for r in out if r.get("pre_sponsor_v1")]

deals = list(csv.DictReader(open(ROOT / "data/eval/deals_2026_scored.csv")))
sep = {}
for v, fn in (("v0", R.fit_v0), ("v1", R.fit_v1)):
    by = {}
    for d in deals:
        emp = int(d["emp"]) if d["emp"] else None
        c = {"on_ind": bool(d["radar_id"]), "ind_unsure": "", "employees": emp, "hq": "nl" if d["nl"] == "True" else ("foreign" if d["country"] else None),
             "reloc": True, "reloc_read": False, "foreign_entrant": False, "past_deal": False}
        by.setdefault(d["stage"], []).append(fn(c)[0])
    sep[v] = {s: {"n": len(f), "mean": round(statistics.mean(f)), "at_100": sum(1 for x in f if x == 100)} for s, f in by.items() if s in ("won", "lost", "nurture", "open")}

res = {"wins": out, "summary": summary, "deals_2026_fit": sep}
(ROOT / "data/eval/backtest_v0_v1_2026-11-30.json").write_text(json.dumps(res, indent=1, ensure_ascii=False))

print(f"{'win':<24}{'€':>8}  v0  v0+j  v1  v1+j  notes")
for r in out:
    note = []
    if r.get("pre_sponsor_v1"):
        note.append(f"pre-sponsor ({r['pre_sponsor_v1']})")
    if r.get("reengage_first_due"):
        note.append(f"re-engage due {r['reengage_first_due']}, {r['reengage_lead_days']}d before T0")
    if r.get("gate_v1_at_reply"):
        note.append(f"at reply v0: {r['gate_v0_at_reply'][:40]} | v1: {r['gate_v1_at_reply'][:45]}")
    print(f"{r['name'][:23]:<24}{r['amount']:>8} {r['fit_v0']:>3} {r['fit_v0_jobs']:>5} {r['fit_v1']:>3} {r['fit_v1_jobs']:>5}  {'; '.join(note)}")
print(json.dumps(summary, indent=1))
print(json.dumps(sep, indent=1))

"""Compare the v0 and v1 weekly lists for one week.

Usage: python3 data/pipeline/09_compare_rules.py 2026-11-30
Needs data/radar/radar_week_<date>_v0.json and radar_week_<date>.json (run 07_radar_week.py with --rules v0 and without).
Writes data/radar/compare_<date>.json, which the dashboard reads.
"""

import collections
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DAY = sys.argv[1]
v0 = json.loads((ROOT / f"data/radar/radar_week_{DAY}_v0.json").read_text())
v1 = json.loads((ROOT / f"data/radar/radar_week_{DAY}.json").read_text())
r0 = {r["key"]: r for r in v0["rows"]}
r1 = {r["key"]: r for r in v1["rows"]}
l0 = {k for k, r in r0.items() if r.get("rank")}
l1 = {k for k, r in r1.items() if r.get("rank")}


def brief(r, other):
    return {"key": r["key"], "name": r["name"], "rank_v0": (other.get(r["key"]) or {}).get("rank") if other is r0 else r.get("rank"),
            "rank_v1": r.get("rank") if other is r0 else (other.get(r["key"]) or {}).get("rank"),
            "status_v0": (r0.get(r["key"]) or {}).get("status"), "status_v1": (r1.get(r["key"]) or {}).get("status"),
            "reason_v1": (r1.get(r["key"]) or {}).get("reason") or ((r1.get(r["key"]) or {}).get("signals") or [{}])[0].get("label", ""),
            "reason_v0": (r0.get(r["key"]) or {}).get("reason", "")}


entered = sorted((brief(r1[k], r0) for k in l1 - l0), key=lambda x: x["rank_v1"])
left = sorted((brief(r0[k], r0) for k in l0 - l1), key=lambda x: x["rank_v0"])
for x in left:
    x["rank_v0"] = r0[x["key"]]["rank"]
stayed = len(l0 & l1)
moves = collections.Counter((r0[k]["status"], r1[k]["status"]) for k in r0 if k in r1 and r0[k]["status"] != r1[k]["status"])
fit0 = collections.Counter(r["fit"] for r in v0["rows"])
fit1 = collections.Counter(r["fit"] for r in v1["rows"])
out = {
    "week_of": DAY,
    "stayed": stayed,
    "entered": entered,
    "left": left,
    "status_moves": [{"from": a, "to": b, "n": n} for (a, b), n in moves.most_common()],
    "fit100_v0": fit0[100], "fit100_v1": fit1[100],
    "candidates_v0": len(r0), "candidates_v1": len(r1),
    "summary_v0": v0["summary"], "summary_v1": v1["summary"],
}
(ROOT / f"data/radar/compare_{DAY}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
print(f"stayed {stayed}, entered {len(entered)}, left {len(left)}; fit 100: v0 {fit0[100]} -> v1 {fit1[100]}; candidates {len(r0)} -> {len(r1)}")
print("status moves:", ", ".join(f"{a}->{b} {n}" for (a, b), n in moves.most_common()))
print("entered:")
for x in entered:
    print(f"  #{x['rank_v1']:>2} {x['name'][:32]:<32} was {x['status_v0'] or 'not a candidate'}: {x['reason_v1'][:70]}")
print("left:")
for x in left:
    print(f"  v0 #{x['rank_v0']:>2} {x['name'][:32]:<32} now {x['status_v1']}: {x['reason_v1'][:70]}")

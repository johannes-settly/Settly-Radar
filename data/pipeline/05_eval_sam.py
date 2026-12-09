import csv, collections

HAND = {
    "abstraction": "52564401", "Techleap": "99047381", "KLM Royal Dutch Airlines": "33014286",
    "Deep - Hydrography & Geophysics": "34118003", "Orange Quantum Systems": "78254299",
    "Grant Thornton": "28105565", "IQVIA": "39062857", "eScience Center": "55671721",
    "TNO": "27376655", "WoodWing": "34134682", "Oikocredit": "31020744", "DLL": "17056223",
    "THORIZON": "71137777", "DSM": "14022069", "Toloka": "82041350", "STX Group": "34273978",
    "Kraft Heinz": "73114154", "Innatera": "72612169", "Mistral": "99923777",
    "Clear.Bank": "89463366", "Leyden Labs": "78220521", "Kaleido": "57237662",
}
FLAGS = ["foreign_legal_form", "education", "staffing", "public_nonprofit", "holding"]

tam = {t["radar_id"]: t for t in csv.DictReader(open("data/tam/tam_v0.csv"))}
auto = {}
for r in csv.DictReader(open("data/tam/tam_hubspot_match.csv")):
    for i in (r.get("hubspot_ids") or r["hubspot_id"]).split(";"):
        auto.setdefault(i, r["radar_id"])
ev = list(csv.DictReader(open("data/eval/deals_2026.tsv"), delimiter="\t"))

out = []
for e in ev:
    rid = auto.get(e["hubspot_id"]) or HAND.get(e["name"], "")
    t = tam.get(rid)
    emp = int(e["employees"]) if e["employees"].strip() else None
    out.append({
        **e, "radar_id": rid, "legal_name": t["name"] if t else "",
        "found": "auto" if e["hubspot_id"] in auto else ("hand" if rid else ""),
        "flags": ";".join(f for f in FLAGS if t and t["flag_" + f] == "1"),
        "emp": emp, "nl": e["country"] in ("Netherlands", "The Netherlands", "NL"),
    })

w = csv.DictWriter(open("data/eval/deals_2026_scored.csv", "w", newline=""), fieldnames=list(out[0].keys()))
w.writeheader(); w.writerows(out)

order = ["won", "open", "nurture", "lost"]
def row(label, keep):
    c = collections.Counter(o["stage"] for o in out if keep(o))
    tot = collections.Counter(o["stage"] for o in out)
    print(f"{label:38}", " ".join(f"{s}:{c[s]:>2}/{tot[s]:<2}" for s in order), f" all:{sum(c.values())}/{len(out)}")

print("list size", len(tam), "groups", len({t["group_key"] for t in tam.values()}))
for f in FLAGS:
    print(" flag", f, sum(t["flag_" + f] == "1" for t in tam.values()))
drop = lambda fs: sum(any(t["flag_" + f] == "1" for f in fs) for t in tam.values())
print(" drop all 5 flags:", drop(FLAGS), " drop foreign+education+staffing:", drop(FLAGS[:3]))
keepg = {t["group_key"] for t in tam.values() if not any(t["flag_" + f] == "1" for f in FLAGS[:3])}
print(" SAM v0 groups:", len(keepg))

row("eval set", lambda o: True)
row("on list (truth, incl. hand)", lambda o: o["radar_id"])
row("on list, found by name match", lambda o: o["found"] == "auto")
for f in FLAGS:
    row(f"  hit by flag {f}", lambda o, f=f: f in o["flags"].split(";"))
row("SAM A: drop all 5 flags", lambda o: o["radar_id"] and not o["flags"])
row("SAM B: drop foreign+edu+staffing", lambda o: o["radar_id"] and not set(o["flags"].split(";")) & set(FLAGS[:3]))
row("sim: B + 51+ staff", lambda o: o["radar_id"] and not set(o["flags"].split(";")) & set(FLAGS[:3]) and (o["emp"] or 0) >= 51)
row("sim: B + 25+ staff", lambda o: o["radar_id"] and not set(o["flags"].split(";")) & set(FLAGS[:3]) and (o["emp"] or 0) >= 25)
row("sim: B + HubSpot country NL", lambda o: o["radar_id"] and not set(o["flags"].split(";")) & set(FLAGS[:3]) and o["nl"])
row("no list: 51+ staff", lambda o: (o["emp"] or 0) >= 51)
row("no list: country NL", lambda o: o["nl"])
print("\nnot on list:")
for o in out:
    if not o["radar_id"]: print(" ", o["stage"], "|", o["name"], "|", o["source"], "|", o["emp"], "|", o["country"], "|", o["reason"])
print("\nby source, on list:")
for s in sorted({o["source"] for o in out}):
    g = [o for o in out if o["source"] == s]
    print(f"  {s or '(blank)':18} {sum(1 for o in g if o['radar_id'])}/{len(g)}")
print("\nunder 51 staff:", [(o["name"], o["stage"], o["emp"]) for o in out if o["emp"] is not None and o["emp"] < 51])
print("flagged:", [(o["name"], o["stage"], o["flags"]) for o in out if o["flags"]])

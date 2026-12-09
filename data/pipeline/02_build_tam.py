import csv, re, sys, unicodedata
from collections import Counter, defaultdict

src, out, snapshot = sys.argv[1], sys.argv[2], sys.argv[3]

LEGAL = [
    ("BV", r"b\.?\s?v\.?"), ("NV", r"n\.?\s?v\.?"), ("UA", r"u\.?\s?a\.?"), ("CV", r"c\.?\s?v\.?"),
    ("VOF", r"v\.?\s?o\.?\s?f\.?"), ("LTD", r"ltd\.?|limited"), ("GMBH", r"gmbh"), ("INC", r"inc\.?|incorporated"),
    ("LLC", r"l\.?l\.?c\.?"), ("PLC", r"plc"), ("CORP", r"corp\.?|corporation"), ("AG", r"ag"),
    ("SA", r"s\.?a\.?"), ("SARL", r"s\.?a\.?r\.?l\.?"), ("SRL", r"s\.?r\.?l\.?"), ("PTE", r"pte\.?"),
    ("PTY", r"pty\.?"), ("AB", r"ab"), ("OY", r"oy"), ("APS", r"aps"), ("AS", r"a/s"), ("SE", r"se"),
    ("STICHTING", r"stichting"), ("COOP", r"co[oö]peratie(?:f|ve)?"),
]
FOREIGN = {"LTD", "GMBH", "INC", "LLC", "PLC", "CORP", "AG", "SA", "SARL", "SRL", "PTE", "PTY", "AB", "OY", "APS", "AS"}
TAIL = re.compile(r"[\s,]+(?:" + "|".join(f"(?P<{k}>{p})" for k, p in LEGAL) + r")\s*$", re.I)
GROUP_NOISE = {"holding", "holdings", "nederland", "netherlands", "europe", "emea", "benelux", "international",
               "group", "groep", "nl", "eu", "the"}
FLAGS = {
    "flag_education": r"universit|hogeschool|university of applied",
    "flag_staffing": r"uitzend|detacher|staffing|recruit|payroll|personeelsdienst|employment",
    "flag_public_nonprofit": r"stichting|gemeente|ministerie|vereniging|provincie|autoriteit|planbureau|staatstoezicht",
    "flag_holding": r"\bholdings?\b",
}


def split_legal(name):
    forms, rest = [], name.strip()
    while True:
        m = TAIL.search(rest)
        if not m:
            break
        forms.append(m.lastgroup)
        rest = rest[: m.start()]
    head = re.match(r"\s*(stichting|co[oö]peratie(?:f|ve)?)\b", rest, re.I)
    if head and not forms:
        forms.append("STICHTING" if head.group(1).lower() == "stichting" else "COOP")
    return rest.strip(" ,"), (forms[0] if forms else "")


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = s.replace("&", " ")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


by_kvk, no_kvk = defaultdict(list), []
for r in csv.DictReader(open(src, encoding="utf-8")):
    (by_kvk[r["kvk"]] if r["kvk"] else no_kvk).append(r["ind_name"])

rows = []
for kvk, names in sorted(by_kvk.items()):
    rows.append((kvk, kvk, names))
for n in sorted(no_kvk):
    rows.append(("nokvk-" + norm(n).replace(" ", "-"), "", [n]))

recs = []
for rid, kvk, names in rows:
    name = names[0]
    core, form = split_legal(name)
    nn = norm(core) or norm(name)
    gk = " ".join(t for t in nn.split() if t not in GROUP_NOISE) or nn
    low = name.lower()
    rec = {
        "radar_id": rid, "kvk_number": kvk, "name": name, "alt_names": " | ".join(names[1:]),
        "name_norm": nn, "legal_form": form, "group_key": gk,
        "flag_foreign_legal_form": int(form in FOREIGN),
        **{k: int(bool(re.search(p, low))) for k, p in FLAGS.items()},
        "sources": "ind_arbeid", "ind_sponsor": 1, "ind_register_date": snapshot,
    }
    if not kvk:
        rec["flag_public_nonprofit"] = 1
    recs.append(rec)

sizes = Counter(r["group_key"] for r in recs)
for r in recs:
    r["group_size"] = sizes[r["group_key"]]
    r["sam_v0"] = int(not (r["flag_foreign_legal_form"] or r["flag_education"] or r["flag_staffing"]))

cols = ["radar_id", "kvk_number", "name", "alt_names", "name_norm", "legal_form", "group_key", "group_size",
        "flag_foreign_legal_form", "flag_education", "flag_staffing", "flag_public_nonprofit", "flag_holding",
        "sam_v0", "sources", "ind_sponsor", "ind_register_date"]
with open(out, "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=cols)
    w.writeheader()
    w.writerows(recs)

print(len(recs), "rows;", sum(1 for r in recs if r["kvk_number"]), "with KvK;", len(sizes), "name groups")
print("legal forms:", Counter(r["legal_form"] or "none" for r in recs).most_common(12))
print("sam_v0:", sum(r["sam_v0"] for r in recs), "rows;", len({r["group_key"] for r in recs if r["sam_v0"]}), "name groups")
for k in ["flag_foreign_legal_form", *FLAGS]:
    print(k, sum(r[k] for r in recs))

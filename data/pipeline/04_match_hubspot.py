"""Match the TAM list to a HubSpot company snapshot on name. Read-only on both inputs.

Usage: python3 04_match_hubspot.py <tam.csv> <hubspot_companies.csv> <out.csv> [aliases.csv]

exact    = same name after removing the legal form
probable = same name after also removing words like Nederland/Holding/Group,
domain   = only the HubSpot web domain equals the TAM name; the HubSpot name differs
prefix   = the HubSpot name or web domain is the start of the legal name (WoodWing -> WoodWing Software B.V.),
           or the legal name is the start of the HubSpot name and of its web domain
alias    = hand-made link from aliases.csv (hubspot_id, kvk_number, note)
"""
import csv, re, sys, unicodedata
from collections import Counter, defaultdict

tam_path, hs_path, out = sys.argv[1:4]
alias_path = sys.argv[4] if len(sys.argv) > 4 else ""

LEGAL = r"b\.?\s?v\.?|n\.?\s?v\.?|u\.?\s?a\.?|c\.?\s?v\.?|v\.?\s?o\.?\s?f\.?|ltd\.?|limited|gmbh|inc\.?|incorporated|l\.?l\.?c\.?|plc|corp\.?|corporation|ag|s\.?a\.?|s\.?a\.?r\.?l\.?|s\.?r\.?l\.?|pte\.?|pty\.?|aps|a/s"
TAIL = re.compile(r"[\s,]+(?:" + LEGAL + r")\s*$", re.I)
NOISE = {"holding", "holdings", "nederland", "netherlands", "europe", "emea", "benelux", "international",
         "group", "groep", "nl", "eu", "the"}
LOOSE = NOISE | {"stichting", "koninklijke", "royal", "vereniging", "cooperatie", "cooperatief", "de", "het"}
MAX_FAMILY = 3
ORDER = {"": 0, "domain": 1, "prefix1": 2, "prefix": 2, "probable": 3, "exact": 4, "alias": 5}
RANK = {"customer": 4, "opportunity": 3, "lead": 2, "subscriber": 1, "": 0}


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().replace("&", " ")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", s)).strip()


def keys(name):
    rest = name.strip()
    while TAIL.search(rest):
        rest = rest[: TAIL.search(rest).start()]
    n = norm(rest) or norm(name)
    g = " ".join(t for t in n.split() if t not in NOISE) or n
    return n, g


def loose(name):
    n = keys(name)[0]
    return [t for t in n.split() if t not in LOOSE] or n.split()


hs = list(csv.DictReader(open(hs_path, encoding="utf-8")))
by_norm, by_group, by_stem, by_loose = defaultdict(list), defaultdict(list), defaultdict(list), defaultdict(list)
for h in hs:
    if h["name"]:
        n, g = keys(h["name"])
        by_norm[n].append(h)
        by_group[g].append(h)
        h["_loose"] = loose(h["name"])
        if h["_loose"]:
            by_loose["".join(h["_loose"])].append(h)
            by_loose[h["_loose"][0]].append(h)
    stem = h["domain"].split(".")[0] if h["domain"] else ""
    if len(stem) >= 4:
        by_stem[stem].append(h)

tam = list(csv.DictReader(open(tam_path, encoding="utf-8")))
family = defaultdict(set)
for t in tam:
    lt = loose(t["name"])
    if lt:
        family[lt[0]].add(" ".join(lt))


SUFFIX = ("", "bv", "nv", "nl", "group", "groep")


def prefix_hits(t):
    lt = loose(t["name"])
    if not lt:
        return [], ""
    small = len(family[lt[0]]) <= MAX_FAMILY
    for k in range(len(lt), 0, -1):
        p = "".join(lt[:k])
        whole = k == len(lt)
        if len(p) < (3 if whole else 5):
            continue
        named = [h for h in by_loose.get(p, []) if "".join(h.get("_loose", [])) == p]
        if whole or k > 1:
            found = named + ([] if whole else by_stem.get(p, []))
            if found:
                return found, "prefix"
        elif small:
            found = [h for h in named if h["domain"].split(".")[0].replace("-", "") in {p + x for x in SUFFIX}]
            if found:
                return found, "prefix1"
    full = "".join(lt)
    if len(full) >= 4 and small:
        return [h for h in by_loose.get(lt[0], []) if h["_loose"][: len(lt)] == lt and len(h["_loose"]) > len(lt)
                and h["domain"].split(".")[0].replace("-", "") in {full + x for x in SUFFIX}], "prefix"
    return [], ""


rows, matched_hs = [], {}
for t in tam:
    names = [t["name"]] + [a for a in t["alt_names"].split(" | ") if a]
    hits, kind = [], ""
    for nm in names:
        hits += by_norm.get(keys(nm)[0], [])
    if hits:
        kind = "exact"
    else:
        g = t["group_key"]
        if len(g) >= 4:
            hits = by_group.get(g, []) + by_stem.get(g.replace(" ", ""), [])
        if hits:
            kind = "probable"
    extra, pkind = prefix_hits(t)
    if not hits:
        hits, kind = extra, pkind
    if not hits:
        continue
    uniq = {h["hubspot_id"]: h for h in hits}
    if kind == "probable":
        named = {i: h for i, h in uniq.items() if t["group_key"].replace(" ", "") in norm(h["name"]).replace(" ", "")}
        if named:
            uniq = named
        else:
            kind = "domain"
    best = max(uniq.values(), key=lambda h: (RANK.get(h["lifecycle_stage"], 0), h["last_contacted"]))
    for h in uniq.values():
        if ORDER[kind] > ORDER[matched_hs.get(h["hubspot_id"], "")]:
            matched_hs[h["hubspot_id"]] = kind
    rows.append({
        "radar_id": t["radar_id"], "match": kind, "hubspot_id": best["hubspot_id"], "hubspot_name": best["name"],
        "hubspot_domain": best["domain"], "lifecycle_stage": best["lifecycle_stage"], "owner": best["owner"],
        "last_contacted": best["last_contacted"], "hubspot_matches": len(uniq),
        "hubspot_ids": ";".join(sorted(set(uniq) | {h["hubspot_id"] for h in extra})),
    })

if alias_path:
    by_id = {h["hubspot_id"]: h for h in hs}
    by_kvk = {t["kvk_number"]: t for t in tam}
    at = {r["radar_id"]: i for i, r in enumerate(rows)}
    for a in csv.DictReader(open(alias_path, encoding="utf-8")):
        h, t = by_id.get(a["hubspot_id"]), by_kvk.get(a["kvk_number"])
        if not h or not t:
            print("alias skipped:", a)
            continue
        row = {"radar_id": t["radar_id"], "match": "alias", "hubspot_id": h["hubspot_id"], "hubspot_name": h["name"],
               "hubspot_domain": h["domain"], "lifecycle_stage": h["lifecycle_stage"], "owner": h["owner"],
               "last_contacted": h["last_contacted"], "hubspot_matches": 1, "hubspot_ids": h["hubspot_id"]}
        if t["radar_id"] in at:
            old = rows[at[t["radar_id"]]]
            old["hubspot_ids"] = ";".join(sorted(set(old["hubspot_ids"].split(";")) | {h["hubspot_id"]}))
        else:
            at[t["radar_id"]] = len(rows)
            rows.append(row)
        matched_hs[h["hubspot_id"]] = "alias"

with open(out, "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(rows)

kinds = Counter(r["match"] for r in rows)
print(f"TAM rows: {len(tam)}  matched: {len(rows)}  exact: {kinds['exact']}  probable: {kinds['probable']}  prefix: {kinds['prefix']}  prefix1: {kinds['prefix1']}  domain only: {kinds['domain']}  alias: {kinds['alias']}")
for k in ("exact", "probable", "prefix", "prefix1", "domain", "alias"):
    print(k, dict(Counter(r["lifecycle_stage"] or "none" for r in rows if r["match"] == k)))
groups = {t["group_key"] for t in tam}
mg = {t["group_key"] for t in tam if t["radar_id"] in {r["radar_id"] for r in rows}}
print(f"TAM name groups: {len(groups)}  matched groups: {len(mg)}")
hk = Counter(matched_hs.values())
print(f"HubSpot companies: {len(hs)}  found in TAM: {len(matched_hs)}  exact: {hk['exact']}  probable: {hk['probable']}  prefix: {hk['prefix']}  domain only: {hk['domain']}  alias: {hk['alias']}")
nl = [h for h in hs if "netherlands" in h["country"].lower()]
print(f"HubSpot NL companies: {len(nl)}  found in TAM: {sum(h['hubspot_id'] in matched_hs for h in nl)}")
for st in ("customer", "opportunity", "lead"):
    s = [h for h in hs if h["lifecycle_stage"] == st]
    print(f"HubSpot {st}: {len(s)}  found in TAM: {sum(h['hubspot_id'] in matched_hs for h in s)}")

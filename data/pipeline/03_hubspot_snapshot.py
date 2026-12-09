"""Turn saved HubSpot connector pages (read-only pull) into one company CSV.

Usage: python3 03_hubspot_snapshot.py <dir with query_crm_data result files> <out.csv>
Company-level fields only. No contacts, no phone numbers.
"""
import csv, glob, json, os, re, sys

src, out = sys.argv[1], sys.argv[2]
rows = {}
for path in sorted(glob.glob(os.path.join(src, "*query_crm_data*.txt"))):
    data = json.load(open(path, encoding="utf-8"))
    for item in data.get("results", []):
        try:
            p = json.loads(item["content"])["properties"]
        except (ValueError, KeyError, TypeError):
            continue
        if "hs_object_id" not in p:
            continue
        domain = re.sub(r"^https?://", "", (p.get("domain") or "").strip().lower())
        domain = re.sub(r"^www\.", "", domain).split("/")[0]
        rows[p["hs_object_id"]] = {
            "hubspot_id": p["hs_object_id"],
            "name": (p.get("name") or "").strip(),
            "domain": domain,
            "lifecycle_stage": p.get("lifecyclestage", ""),
            "owner": p.get("hubspot_owner_id_formatted", ""),
            "last_contacted": (p.get("notes_last_contacted_iso") or "")[:10],
            "country": p.get("country", ""),
        }

with open(out, "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=["hubspot_id", "name", "domain", "lifecycle_stage", "owner", "last_contacted", "country"])
    w.writeheader()
    for k in sorted(rows, key=int):
        w.writerow(rows[k])
print(len(rows), "companies ->", out)

import csv, html, re, sys
src, out = sys.argv[1], sys.argv[2]
t = open(src, encoding="utf-8").read()
rows = re.findall(r'<tr><th scope="row">(.*?)</th><td>(.*?)</td></tr>', t, flags=re.S)
seen, n = set(), 0
with open(out, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["kvk", "ind_name"])
    for name, kvk in rows:
        name = html.unescape(re.sub(r"<[^>]+>", "", name)).strip()
        kvk = re.sub(r"\D", "", kvk)
        if (kvk, name) in seen: continue
        seen.add((kvk, name)); w.writerow([kvk, name]); n += 1
print(n, "rows;", len({k for k, _ in seen}), "unique KvK;", sum(1 for k, _ in seen if not k), "without KvK")

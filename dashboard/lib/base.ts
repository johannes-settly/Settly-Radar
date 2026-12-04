import type { CompanyRow } from "./types.ts";

export type Csv = Record<string, string>[];

export function parseCsv(text: string): Csv {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

export function bareDomain(d: string | null | undefined) {
  const s = (d ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
  return s || null;
}

const NOISE = new Set(["bv", "nv", "b", "v", "n", "nl", "nederland", "netherlands", "holding", "holdings", "group", "groep", "the", "international", "europe", "emea", "benelux", "ltd", "gmbh", "inc", "llc", "sa", "ag", "plc"]);

export function nameKey(name: string | null | undefined) {
  const s = (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/ß/g, "ss")
    .replace(/\(.*?\)/g, " ")
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, " ");
  return s
    .split(" ")
    .filter((w) => w && !NOISE.has(w))
    .join(" ");
}

export function employeesOf(size: string | null | undefined) {
  const s = (size ?? "").replace(/[.,]/g, "");
  const exact = s.match(/^(\d+)\s*staff/i);
  if (exact) return Number(exact[1]);
  const range = s.match(/(\d+)\s*-\s*(\d+)/);
  if (range) return Number(range[2]);
  const plus = s.match(/(\d+)\+/);
  return plus ? Number(plus[1]) : null;
}

const blank = (o: Partial<CompanyRow> & Pick<CompanyRow, "id" | "name">): CompanyRow => ({
  domain: null,
  kvk_number: null,
  linkedin_url: null,
  city: null,
  province: null,
  industry: null,
  employees: null,
  origins: [],
  ind_sponsor: false,
  hubspot_id: null,
  hubspot_stage: null,
  hubspot_owner: null,
  hubspot_last_contacted: null,
  deal_amount: null,
  cooldown_until: null,
  ...o,
});

// One row per IND register entry, keyed like the weekly run (radar_id = KvK number).
export function buildBase(tam: Csv, base: Csv, hubspot: Csv): CompanyRow[] {
  const byGroup = new Map(base.map((b) => [b.group_key, b]));
  const hs = new Map(hubspot.map((h) => [h.radar_id, h]));
  return tam.map((t) => {
    const b = byGroup.get(t.group_key);
    const h = hs.get(t.radar_id);
    const domain = bareDomain(b?.domain);
    return blank({
      id: t.radar_id,
      name: h?.hubspot_name || t.name,
      domain,
      kvk_number: /^\d{8}$/.test(t.kvk_number) ? t.kvk_number : null,
      linkedin_url: domain && b?.linkedin_url ? b.linkedin_url : null,
      industry: b?.industry || null,
      employees: employeesOf(b?.size),
      origins: ["ind"],
      ind_sponsor: true,
      hubspot_id: h?.hubspot_id || null,
      hubspot_stage: h?.lifecycle_stage || null,
      hubspot_owner: h?.owner || null,
      hubspot_last_contacted: h?.last_contacted || null,
    });
  });
}

export type IcpMatch = { name: string; domain: string | null; id: string; how: "domain" | "alias" | "name" | "new" };

// Match ICP sheet rows to known companies: domain, then a hand-made alias, then name. Unmatched rows become new companies.
export function matchIcp(sheet: Csv, known: CompanyRow[], aliases: Csv, preferred: Set<string> = new Set()) {
  const rank = (c: CompanyRow) => [preferred.has(c.id) ? 0 : 1, c.hubspot_id ? 0 : 1, c.id] as const;
  const better = (a: CompanyRow, b: CompanyRow) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]);
  };
  const index = (key: (c: CompanyRow) => string | null) => {
    const m = new Map<string, CompanyRow>();
    for (const c of known) {
      const k = key(c);
      if (!k) continue;
      const cur = m.get(k);
      if (!cur || better(c, cur) < 0) m.set(k, c);
    }
    return m;
  };
  const byDomain = index((c) => bareDomain(c.domain));
  const byName = index((c) => nameKey(c.name) || null);
  const ids = new Set(known.map((c) => c.id));
  const alias = new Map(aliases.map((a) => [bareDomain(a.domain), a.company_id]));

  const matches: IcpMatch[] = [];
  const created: CompanyRow[] = [];
  for (const r of sheet) {
    const name = (r["Company name"] ?? "").trim();
    if (!name) continue;
    const domain = bareDomain(r["Company Domain Name"]);
    const viaDomain = domain ? byDomain.get(domain) : undefined;
    const viaAlias = domain ? alias.get(domain) : undefined;
    const viaName = byName.get(nameKey(name));
    if (viaDomain) matches.push({ name, domain, id: viaDomain.id, how: "domain" });
    else if (viaAlias && ids.has(viaAlias)) matches.push({ name, domain, id: viaAlias, how: "alias" });
    else if (viaName && nameKey(name).length >= 3) matches.push({ name, domain, id: viaName.id, how: "name" });
    else {
      const id = domain ?? `icp:${nameKey(name).replace(/ /g, "-")}`;
      if (ids.has(id)) continue;
      ids.add(id);
      created.push(blank({ id, name, domain, industry: r["Industry"] || null, employees: employeesOf(`${r["Employees"]} staff`), origins: ["icp_sheet"] }));
      matches.push({ name, domain, id, how: "new" });
    }
  }
  return { matches, created };
}

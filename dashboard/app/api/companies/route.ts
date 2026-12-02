import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { FLAG_COLUMN, type Company, type DuoBase, type CompaniesPayload, type FlagKey, type HubspotMatch } from "@/lib/tam";

const FILE = path.join(process.cwd(), "..", "data", "tam", "tam_v0.csv");
const MATCH_FILE = path.join(process.cwd(), "..", "data", "tam", "tam_hubspot_match.csv");

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (c !== "\r") cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export async function GET() {
  await connection();

  let text: string;
  try {
    text = await readFile(FILE, "utf8");
  } catch {
    return Response.json({ error: "missing" }, { status: 404 });
  }

  const matches = new Map<string, HubspotMatch>();
  let hubspotLoaded = false;
  try {
    const [mh, ...ml] = parseCsv(await readFile(MATCH_FILE, "utf8"));
    const mc = Object.fromEntries(mh.map((h, i) => [h, i]));
    for (const l of ml) {
      if (l.length !== mh.length) continue;
      matches.set(l[mc.radar_id], {
        id: l[mc.hubspot_id],
        name: l[mc.hubspot_name],
        stage: l[mc.lifecycle_stage],
        match: l[mc.match] === "exact" ? "exact" : l[mc.match] === "domain" ? "domain" : "probable",
      });
    }
    hubspotLoaded = true;
  } catch {}

  const duo = new Map<string, DuoBase>();
  let duoDate = "";
  try {
    const dir = path.join(process.cwd(), "..", "data", "radar");
    const f = (await readdir(dir)).filter((x) => /^duo_base_status_\d{4}-\d{2}-\d{2}\.csv$/.test(x)).sort().at(-1);
    if (f) {
      duoDate = f.slice(16, 26);
      const [dh, ...dl] = parseCsv(await readFile(path.join(dir, f), "utf8"));
      const dc = Object.fromEntries(dh.map((h, i) => [h, i]));
      for (const l of dl) {
        if (l.length !== dh.length) continue;
        duo.set(l[dc.group_key], {
          status: l[dc.status] as DuoBase["status"],
          domain: l[dc.domain],
          source: l[dc.domain_source] as DuoBase["source"],
          list: dc.list === undefined ? "1" : l[dc.list],
          matchedAs: l[dc.amp_name],
          size: l[dc.size],
          industry: l[dc.industry],
          linkedin: l[dc.linkedin_url],
        });
      }
    }
  } catch {}

  const [header, ...lines] = parseCsv(text);
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  const flagKeys = Object.keys(FLAG_COLUMN) as FlagKey[];

  const duoSeen = new Set<string>();
  const rows: Company[] = lines
    .filter((l) => l.length === header.length)
    .map((l) => ({
      kvk: l[col.kvk_number],
      name: l[col.name],
      alt: l[col.alt_names],
      form: l[col.legal_form],
      group: l[col.group_key],
      groupSize: Number(l[col.group_size]),
      flags: flagKeys.filter((k) => l[col[FLAG_COLUMN[k]]] === "1"),
      sam: col.sam_v0 === undefined || l[col.sam_v0] === "1",
      hubspot: matches.get(l[col.radar_id]),
      duo: l[col.sam_v0] === "1" && !duoSeen.has(l[col.group_key]) && duoSeen.add(l[col.group_key]) ? duo.get(l[col.group_key]) : undefined,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "nl", { sensitivity: "base" }));

  const payload: CompaniesPayload = { registerDate: lines[0]?.[col.ind_register_date] ?? "", hubspotLoaded, duoDate, rows };
  return Response.json(payload);
}

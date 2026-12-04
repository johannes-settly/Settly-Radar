import type { SupabaseClient } from "@supabase/supabase-js";
import { companyIndex, duoKind, isTemplate, matchCompany, ownerName, parseSequence } from "./amplemarket.ts";

const API = "https://api.amplemarket.com";

type Sequence = { id: string; name: string; status: string; url: string | null; created_by_user_email: string | null; created_at: string; updated_at: string };
type User = { email: string; name: string };

export type SyncSummary = { sequences: number; duo: number; manual: number; matched: number; created: number; signals: number; byKind: Record<string, number>; dryRun: boolean };

export async function getAll<T>(apiKey: string, first: string, key: string): Promise<T[]> {
  const out: T[] = [];
  let next: string | undefined = first;
  for (let page = 0; next && page < 200; page++) {
    const res: Response = await fetch(`${API}${encodeURI(decodeURI(next))}`, { headers: { Authorization: `Bearer ${apiKey}` }, cache: "no-store" });
    if (!res.ok) throw new Error(`Amplemarket ${first.split("?")[0]}: HTTP ${res.status}`);
    const body: Record<string, unknown> & { _links?: { next?: { href?: string } } } = await res.json();
    out.push(...((body[key] as T[] | undefined) ?? []));
    next = body._links?.next?.href;
  }
  return out;
}

async function selectAll<T>(db: SupabaseClient, table: string, cols: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(cols).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...(data as T[]));
    if (data.length < 1000) return out;
  }
}

function check(label: string, r: { error: { message: string } | null }) {
  if (r.error) throw new Error(`${label}: ${r.error.message}`);
}

export async function syncAmplemarket(db: SupabaseClient, apiKey: string, { dryRun = false } = {}): Promise<SyncSummary> {
  const [sequences, users] = await Promise.all([getAll<Sequence>(apiKey, "/sequences?page[size]=20", "sequences").then((all) => all.filter((s) => !isTemplate(s.name))), getAll<User>(apiKey, "/users", "users")]);
  const companies = await selectAll<{ id: string; name: string; origins: string[] }>(db, "companies", "id,name,origins");
  const types = await selectAll<{ kind: string | null; strength: number; half_life_days: number }>(db, "signal_types", "kind,strength,half_life_days");
  const typeOf = new Map(types.filter((t) => t.kind).map((t) => [t.kind!, t]));
  const index = companyIndex(companies);
  const byId = new Map(companies.map((c) => [c.id, c]));

  const rows = [];
  const signals = [];
  const touched = new Map<string, { id: string; name: string; origins: string[] }>();
  const byKind: Record<string, number> = {};
  let matched = 0;
  let created = 0;

  for (const s of sequences) {
    const p = parseSequence(s.name);
    const owner = ownerName(s.created_by_user_email, users);
    if (p.origin === "manual") {
      rows.push({ id: s.id, origin: "manual", company_id: null, company_name: null, reason: null, kind: null, sequence_name: s.name.trim(), owner, status: s.status, url: s.url, created_at: s.created_at, updated_at: s.updated_at });
      continue;
    }
    const kind = duoKind(p.reason!);
    const m = matchCompany(p.company!, index);
    if (m.created) {
      if (!touched.has(m.id) && !byId.has(m.id)) created++;
      if (!byId.has(m.id)) index.set(m.id.slice(3).replace(/-/g, " "), m.id);
    } else matched++;
    const existing = byId.get(m.id) ?? touched.get(m.id);
    touched.set(m.id, { id: m.id, name: existing?.name ?? p.company!, origins: [...new Set([...(existing?.origins ?? []), "amplemarket"])] });
    byKind[kind] = (byKind[kind] ?? 0) + 1;
    rows.push({ id: s.id, origin: "duo", company_id: m.id, company_name: p.company, reason: p.reason, kind, sequence_name: null, owner, status: s.status, url: s.url, created_at: s.created_at, updated_at: s.updated_at });
    const t = typeOf.get(kind);
    signals.push({ company_id: m.id, kind, label: p.reason!, detected_at: s.created_at.slice(0, 10), source_url: s.url, strength: t?.strength ?? 0.2, half_life_days: t?.half_life_days ?? 30, source: "amplemarket" });
  }

  const summary: SyncSummary = { sequences: sequences.length, duo: signals.length, manual: sequences.length - signals.length, matched, created, signals: signals.length, byKind, dryRun };
  if (dryRun) return summary;

  if (touched.size) check("companies", await db.from("companies").upsert([...touched.values()], { onConflict: "id" }));
  if (rows.length) check("amplemarket_sequences", await db.from("amplemarket_sequences").upsert(rows.map((r) => ({ ...r, synced_at: new Date().toISOString() })), { onConflict: "id" }));
  if (signals.length) check("signals", await db.from("signals").upsert(signals, { onConflict: "company_id,kind,detected_at,label", ignoreDuplicates: true }));
  return summary;
}

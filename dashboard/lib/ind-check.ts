import type { SupabaseClient } from "@supabase/supabase-js";

export const IND_URL = "https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid";
const MIN_SPONSORS = 1000;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const unescape = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e.toLowerCase()] ?? m),
  );

export function parseRegister(html: string): { updated: string | null; sponsors: Map<string, string> } {
  const updated = html.match(/name="dcterms\.modified" content="(\d{4}-\d{2}-\d{2})"/)?.[1] ?? null;
  const sponsors = new Map<string, string>();
  for (const [, rawName, rawKvk] of html.matchAll(/<tr><th scope="row">([\s\S]*?)<\/th><td>([\s\S]*?)<\/td><\/tr>/g)) {
    const name = unescape(rawName.replace(/<[^>]+>/g, "")).trim();
    const kvk = rawKvk.replace(/\D/g, "");
    const key = kvk || `nokvk:${name.toLowerCase()}`;
    if (!sponsors.has(key)) sponsors.set(key, name);
  }
  return { updated, sponsors };
}

export function newSponsors(current: Map<string, string>, known: Set<string>) {
  return [...current].filter(([kvk]) => !kvk.startsWith("nokvk:") && !known.has(kvk)).map(([kvk, name]) => ({ kvk, name }));
}

export function sponsorSignal(kvk: string, published: string, weights: { strength: number; half_life_days: number }) {
  return {
    company_id: kvk,
    kind: "new_sponsor",
    label: `New on the IND sponsor register (published ${published})`,
    detected_at: published,
    source_url: IND_URL,
    strength: weights.strength,
    half_life_days: weights.half_life_days,
    source: "radar" as const,
  };
}

export type IndCheckResult = { status: "ok" | "empty" | "error" | "skipped"; published: string | null; sponsors: number; new: number; note: string };

const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

async function knownKvks(db: SupabaseClient) {
  const out = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("ind_register").select("kvk").range(from, from + 999);
    if (error) throw new Error(`ind_register: ${error.message}`);
    for (const r of data) out.add(r.kvk);
    if (data.length < 1000) return out;
  }
}

async function check(db: SupabaseClient, now: Date, fetcher: typeof fetch): Promise<IndCheckResult> {
  const today = now.toISOString().slice(0, 10);
  const res = await fetcher(IND_URL, { headers: { "user-agent": "SettlyRadar/0.1 (weekly register check)" }, cache: "no-store", signal: AbortSignal.timeout(60_000) });
  if (!res.ok) return { status: "error", published: null, sponsors: 0, new: 0, note: `The IND page answered ${res.status}.` };
  const { updated, sponsors } = parseRegister(await res.text());
  const published = updated ?? today;
  if (sponsors.size < MIN_SPONSORS) return { status: "error", published, sponsors: sponsors.size, new: 0, note: `Only ${sponsors.size} sponsors read: the IND page layout probably changed.` };

  const known = await knownKvks(db);
  const added = newSponsors(sponsors, known);
  const registerRows = added.map((a) => ({ kvk: a.kvk, name: a.name, first_seen: today, register_date: published }));

  if (!known.size) {
    for (const part of chunks(registerRows, 1000)) {
      const { error } = await db.from("ind_register").upsert(part, { onConflict: "kvk", ignoreDuplicates: true });
      if (error) throw new Error(`ind_register: ${error.message}`);
    }
    return { status: "skipped", published, sponsors: sponsors.size, new: 0, note: `First check: saved ${sponsors.size} sponsors as the starting point.` };
  }
  if (!added.length) return { status: "empty", published, sponsors: sponsors.size, new: 0, note: `Register published ${published}: no new sponsors since the last version.` };

  const { data: type } = await db.from("signal_types").select("strength,half_life_days").eq("kind", "new_sponsor").single();
  const weights = type ?? { strength: 0.7, half_life_days: 60 };
  const existing = new Set<string>();
  for (const part of chunks(added.map((a) => a.kvk), 200)) {
    const { data, error } = await db.from("companies").select("id").in("id", part);
    if (error) throw new Error(`companies: ${error.message}`);
    for (const r of data) existing.add(r.id);
  }
  const fresh = added.filter((a) => !existing.has(a.kvk)).map((a) => ({ id: a.kvk, name: a.name, kvk_number: a.kvk, origins: ["ind"], ind_sponsor: true }));
  for (const part of chunks(fresh, 500)) {
    const { error } = await db.from("companies").upsert(part, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw new Error(`companies: ${error.message}`);
  }
  for (const part of chunks([...existing], 200)) {
    const { error } = await db.from("companies").update({ ind_sponsor: true }).in("id", part);
    if (error) throw new Error(`companies: ${error.message}`);
  }
  for (const part of chunks(added.map((a) => sponsorSignal(a.kvk, published, weights)), 500)) {
    const { error } = await db.from("signals").upsert(part, { onConflict: "company_id,kind,detected_at,label", ignoreDuplicates: true });
    if (error) throw new Error(`signals: ${error.message}`);
  }
  for (const part of chunks(registerRows, 1000)) {
    const { error } = await db.from("ind_register").upsert(part, { onConflict: "kvk", ignoreDuplicates: true });
    if (error) throw new Error(`ind_register: ${error.message}`);
  }
  const note = fresh.length
    ? `Register published ${published}: ${added.length} new sponsors, ${fresh.length} not in the Radar yet. They need a domain and headcount before Duo gets them.`
    : `Register published ${published}: ${added.length} new sponsors, all already in the Radar.`;
  return { status: "ok", published, sponsors: sponsors.size, new: added.length, note };
}

export async function runIndCheck(db: SupabaseClient, opts: { now?: Date; fetcher?: typeof fetch } = {}): Promise<IndCheckResult> {
  const now = opts.now ?? new Date();
  let result: IndCheckResult;
  try {
    result = await check(db, now, opts.fetcher ?? fetch);
  } catch (e) {
    result = { status: "error", published: null, sponsors: 0, new: 0, note: e instanceof Error ? e.message : String(e) };
  }
  await db.from("signal_runs").insert({
    kind: "new_sponsor",
    ran_at: now.toISOString(),
    input: `IND register (Arbeid)${result.published ? `, published ${result.published}` : ""}`,
    input_date: result.published,
    found: result.new,
    new: result.new,
    status: result.status,
    note: result.note,
  });
  return result;
}

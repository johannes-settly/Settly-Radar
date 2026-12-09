// Load the latest Radar run (data/radar/radar_week_*.json + pushed.json) into Supabase.
// Usage: npm run load -- [--dry-run] [--file radar_week_2026-11-30.json]
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { DESCRIPTIVE_KEYS, SIGNAL_INPUT } from "../lib/signal-types.ts";
import { transformRun, type RawPushLog, type RawWeek } from "../lib/transform.ts";

const ROOT = path.join(import.meta.dirname, "..", "..");
const RADAR = path.join(ROOT, "data", "radar");
try {
  process.loadEnvFile(path.join(ROOT, ".env"));
} catch {}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const fileArg = args[args.indexOf("--file") + 1];

async function latestFile() {
  if (args.includes("--file") && fileArg) return fileArg;
  const files = (await readdir(RADAR)).filter((f) => /^radar_week_\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  if (!files.length) throw new Error(`No radar_week_*.json in ${RADAR}`);
  return files.at(-1)!;
}

async function main() {
  const file = await latestFile();
  const week: RawWeek = JSON.parse(await readFile(path.join(RADAR, file), "utf8"));
  const log: RawPushLog = await readFile(path.join(RADAR, "pushed.json"), "utf8").then(JSON.parse, () => ({ pushes: [] }));
  const t = transformRun(week, log);
  const counts = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.length]));
  console.log(`${file}:`, counts);
  if (dryRun) return;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in the repo's .env first.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const check = <T>(label: string, r: { error: { message: string } | null; data?: T | null }) => {
    if (r.error) throw new Error(`${label}: ${r.error.message}`);
    return r.data as T;
  };
  const omit = <T extends object, K extends keyof T>(o: T, ...keys: K[]) => {
    const copy = { ...o };
    for (const k of keys) delete copy[k];
    return copy as Omit<T, K>;
  };
  const chunks = <T>(xs: T[], n = 500) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

  const known = new Set((check<{ code: string }[]>("signal_types", await db.from("signal_types").select("code")) ?? []).map((r) => r.code));
  const fresh = t.signal_types.filter((s) => !known.has(s.code));
  const describe = (keys: readonly string[]) => t.signal_types.filter((s) => known.has(s.code)).map((s) => Object.fromEntries(keys.map((k) => [k, s[k as keyof typeof s] ?? null])));
  let described = await db.from("signal_types").upsert(describe(DESCRIPTIVE_KEYS), { onConflict: "code" });
  if (described.error && /column/i.test(described.error.message)) {
    console.warn("signal_types has no config columns yet (run 20261204100000_signal_config.sql); updating the original columns only.");
    const legacy = DESCRIPTIVE_KEYS.filter((k) => !["source", "source_url", "method", "duo_agent"].includes(k));
    described = await db.from("signal_types").upsert(describe(legacy), { onConflict: "code" });
  }
  check("signal_types", described);
  if (fresh.length) check("signal_types (new)", await db.from("signal_types").insert(fresh));
  const origins = new Map<string, string[]>();
  for (const ids of chunks(t.companies.map((c) => c.id), 200)) {
    const found = check<{ id: string; origins: string[] }[]>("companies", await db.from("companies").select("id,origins").in("id", ids));
    for (const f of found ?? []) origins.set(f.id, f.origins);
  }
  const merged = t.companies.map((c) => ({ ...c, origins: [...new Set([...c.origins, ...(origins.get(c.id) ?? [])])] }));
  for (const c of chunks(merged)) check("companies", await db.from("companies").upsert(c, { onConflict: "id" }));

  const run = omit(t.runs[0], "id", "created_at");
  const saved = check<{ id: number }>("runs", await db.from("runs").upsert(run, { onConflict: "week_of,rules" }).select("id").single());
  const runId = saved.id;

  const rows = t.run_rows.map((r) => ({ ...r, run_id: runId }));
  for (const c of chunks(rows)) check("run_rows", await db.from("run_rows").upsert(c, { onConflict: "run_id,company_id" }));

  const signals = t.signals.map((s) => ({ ...omit(s, "id"), first_run_id: runId }));
  for (const c of chunks(signals))
    check("signals", await db.from("signals").upsert(c, { onConflict: "company_id,kind,detected_at,label", ignoreDuplicates: true }));

  const pushes = t.pushes.map((p) => ({ ...omit(p, "id"), run_id: p.run_id ? runId : null }));
  for (const c of chunks(pushes))
    check("pushes", await db.from("pushes").upsert(c, { onConflict: "company_id,amplemarket_list_id", ignoreDuplicates: true }));

  const excl = t.exclusions.map((e) => omit(e, "id"));
  for (const c of chunks(excl)) check("exclusions", await db.from("exclusions").upsert(c, { onConflict: "company_id,reason" }));

  await loadInternProgrammes(db, week, chunks);
  await logDetectors(db, t, runId, run.week_of, check);
  await loadFit(db, run.week_of, chunks);
  console.log(`Loaded run ${run.week_of} (${run.rules}) as run ${runId}.`);
}

type InternProgramme = { company_key: string; name: string; domain: string | null; intake_month: number; source: string; evidence?: string; evidence_url?: string | null; openings?: number | null; first_seen: string; last_seen: string };

async function loadInternProgrammes(db: Db, week: RawWeek & { intern_programmes?: InternProgramme[] }, chunks: <T>(xs: T[], n?: number) => T[][]) {
  const rows = [...new Map((week.intern_programmes ?? []).map((p) => [`${p.company_key}|${p.intake_month}|${p.source}`, {
    company_key: p.company_key, name: p.name, domain: p.domain ?? null, intake_month: p.intake_month, source: p.source,
    evidence: p.evidence ?? null, evidence_url: p.evidence_url ?? null, openings: p.openings ?? null, first_seen: p.first_seen, last_seen: p.last_seen,
  }])).values()];
  if (!rows.length) return;
  for (const c of chunks(rows)) {
    const { error } = await db.from("intern_programmes").upsert(c, { onConflict: "company_key,intake_month,source" });
    if (error) return console.warn(`intern_programmes not written (run 20261209120000_intern_programmes.sql): ${error.message}`);
  }
  console.log(`Intern programmes: ${rows.length}.`);
}

type FitFile = { companies: Record<string, { fit: number; parts: unknown; base: string | null }> };

async function loadFit(db: Db, week: string, chunks: <T>(xs: T[], n?: number) => T[][]) {
  const fit: FitFile | null = await readFile(path.join(RADAR, `fit_all_${week}.json`), "utf8").then(JSON.parse, () => null);
  if (!fit) return console.warn(`No fit_all_${week}.json: skipped the backlog fit (run 07_radar_week.py first).`);
  const names: { id: string; name: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("companies").select("id,name").range(from, from + 999);
    if (error) throw new Error(`companies: ${error.message}`);
    names.push(...data);
    if (data.length < 1000) break;
  }
  const rows = names.filter((c) => fit.companies[c.id]).map((c) => ({ ...c, fit: fit.companies[c.id].fit, fit_parts: fit.companies[c.id].parts, base_status: fit.companies[c.id].base }));
  for (const c of chunks(rows)) {
    const { error } = await db.from("companies").upsert(c, { onConflict: "id" });
    if (error && /column/i.test(error.message)) return console.warn("companies has no fit columns yet (run 20261204160000_backfill_fit.sql); skipped the backlog fit.");
    if (error) throw new Error(`companies fit: ${error.message}`);
  }
  console.log(`Fit loaded for ${rows.length} companies.`);
}

type Db = ReturnType<typeof createClient<any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Check = <T>(label: string, r: { error: { message: string } | null; data?: T | null }) => T;

async function logDetectors(db: Db, t: ReturnType<typeof transformRun>, runId: number, week: string, check: Check) {
  const manifest = await readFile(path.join(ROOT, "data", "snapshots", week, "manifest.json"), "utf8").then(JSON.parse, () => null);
  const types = check<{ kind: string | null; live: boolean; tool: string }[]>("signal_types", await db.from("signal_types").select("kind,live,tool")) ?? [];
  const firstSeen = new Map<string, number>();
  for (let from = 0; ; from += 1000) {
    const page = check<{ kind: string }[]>("signals", await db.from("signals").select("kind").eq("first_run_id", runId).range(from, from + 999)) ?? [];
    for (const s of page) firstSeen.set(s.kind, (firstSeen.get(s.kind) ?? 0) + 1);
    if (page.length < 1000) break;
  }
  const found = new Map<string, number>();
  for (const s of t.signals) found.set(s.kind, (found.get(s.kind) ?? 0) + 1);
  const inputFor = (kind: string) => {
    const key = SIGNAL_INPUT[kind];
    const files = manifest?.files ?? {};
    const hits = Object.entries(files).filter(([k]) => k === key || k.startsWith(`${key}_`)).map(([, v]) => (v as { file: string }).file);
    return hits.length ? hits.join(", ") : null;
  };
  const rows = types
    .filter((s) => s.kind && s.tool !== "Amplemarket")
    .map((s) => {
      const kind = s.kind!;
      const n = found.get(kind) ?? 0;
      return {
        kind,
        run_id: runId,
        ran_at: manifest?.created ? new Date(manifest.created).toISOString() : new Date().toISOString(),
        input: inputFor(kind),
        input_date: week,
        found: n,
        new: firstSeen.get(kind) ?? 0,
        status: !s.live ? "skipped" : n ? "ok" : "empty",
      };
    });
  const r = await db.from("signal_runs").upsert(rows, { onConflict: "kind,run_id" });
  if (r.error) console.warn(`signal_runs not written: ${r.error.message}`);
  else console.log(`Logged ${rows.length} detector runs.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { transformRun, type RawPushLog, type RawWeek } from "@/lib/transform";
import type { Tables } from "@/lib/types";

const RADAR = path.join(process.cwd(), "..", "data", "radar");
const TABLES: (keyof Tables)[] = ["companies", "signal_types", "runs", "run_rows", "signals", "pushes", "exclusions", "signal_runs", "amplemarket_sequences", "duo_runs"];
const OPTIONAL = new Set<keyof Tables>(["signal_runs", "amplemarket_sequences", "duo_runs"]);
export const RADAR_TAG = "radar";

export type Source = "supabase" | "local" | "none";
export type Loaded = { source: Source; tables: Tables; error?: string };

const EMPTY: Tables = { companies: [], signal_types: [], runs: [], run_rows: [], signals: [], pushes: [], exclusions: [], signal_runs: [], amplemarket_sequences: [], duo_runs: [] };

export function supabaseClient() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function supabaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

async function fromSupabase(): Promise<Tables> {
  const db = supabaseClient();
  const all = async (table: keyof Tables) => {
    const out: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from(table).select("*").range(from, from + 999);
      if (error && OPTIONAL.has(table)) return [];
      if (error) throw new Error(`${table}: ${error.message}`);
      out.push(...data);
      if (data.length < 1000) return out;
    }
  };
  const entries = await Promise.all(TABLES.map(async (t) => [t, await all(t)] as const));
  return Object.fromEntries(entries) as unknown as Tables;
}

async function fromLocal(): Promise<Tables | null> {
  const files = (await readdir(RADAR).catch(() => [] as string[])).filter((f) => /^radar_week_\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const latest = files.at(-1);
  if (!latest) return null;
  const week: RawWeek = JSON.parse(await readFile(path.join(RADAR, latest), "utf8"));
  const log: RawPushLog = await readFile(path.join(RADAR, "pushed.json"), "utf8").then(JSON.parse, () => ({ pushes: [] }));
  return transformRun(week, log);
}

export async function loadTables(): Promise<Loaded> {
  "use cache";
  cacheLife("minutes");
  cacheTag(RADAR_TAG);
  if (supabaseConfigured()) {
    try {
      return { source: "supabase", tables: await fromSupabase() };
    } catch (e) {
      return { source: "supabase", tables: EMPTY, error: e instanceof Error ? e.message : "Supabase request failed." };
    }
  }
  const local = await fromLocal();
  return local ? { source: "local", tables: local } : { source: "none", tables: EMPTY };
}

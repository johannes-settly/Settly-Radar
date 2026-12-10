import { cacheLife, cacheTag } from "next/cache";
import { buildPlan, DEFAULT_REPS } from "@/lib/backfill";
import { loadTables, RADAR_TAG, supabaseClient, supabaseConfigured } from "@/lib/db";
import { latestRun } from "@/lib/queries";
import { buildTargets } from "@/lib/targets";

export type RepRow = { name: string; amplemarket_email: string | null; weekly_target: number; active: boolean };
export type Reps = { rows: RepRow[]; editable: boolean };

const fallback = (): Reps => ({ rows: DEFAULT_REPS.map((r) => ({ name: r.name, amplemarket_email: null, weekly_target: r.target, active: true })), editable: false });

export async function loadReps(): Promise<Reps> {
  "use cache";
  cacheLife("minutes");
  cacheTag(RADAR_TAG);
  if (!supabaseConfigured()) return fallback();
  const { data, error } = await supabaseClient().from("reps").select("name, amplemarket_email, weekly_target, active").order("added_at");
  return error ? fallback() : { rows: data as RepRow[], editable: true };
}

export async function loadPlan(asOf: string) {
  const [loaded, reps] = await Promise.all([loadTables(), loadReps()]);
  const run = latestRun(loaded.tables);
  if (!run || loaded.error) return { loaded, run: null, plan: null, reps } as const;
  const targets = buildTargets(loaded.tables, run, asOf);
  const active = reps.rows.filter((r) => r.active).map((r) => ({ name: r.name, target: r.weekly_target }));
  return { loaded, run, plan: buildPlan(loaded.tables, targets, asOf, { reps: active }), targets, reps } as const;
}

export const today = () => new Date().toISOString().slice(0, 10);

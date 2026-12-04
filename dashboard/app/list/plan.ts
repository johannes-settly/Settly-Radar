import { buildPlan } from "@/lib/backfill";
import { loadTables } from "@/lib/db";
import { latestRun } from "@/lib/queries";
import { buildTargets } from "@/lib/targets";

export async function loadPlan(asOf: string) {
  const loaded = await loadTables();
  const run = latestRun(loaded.tables);
  if (!run || loaded.error) return { loaded, run: null, plan: null } as const;
  const targets = buildTargets(loaded.tables, run, asOf);
  return { loaded, run, plan: buildPlan(loaded.tables, targets, asOf), targets } as const;
}

export const today = () => new Date().toISOString().slice(0, 10);

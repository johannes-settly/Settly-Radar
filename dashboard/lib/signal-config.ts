import { DESCRIPTIVE_KEYS, DUO_WEBHOOK_ENV, SIGNAL_INPUT, SIGNAL_TYPES } from "@/lib/signal-types";
import { shortName } from "@/lib/format";
import type { RunRecord, SignalRunRow, SignalTypeRow, Tables } from "@/lib/types";

export type Lane = "custom" | "duo" | "planned";

export type SignalConfig = SignalTypeRow & {
  lane: Lane;
  settings: Record<string, unknown>;
  hitsTotal: number;
  hitsLastRun: number;
  lastRun: { at: string; found: number; fresh: number | null; status: SignalRunRow["status"]; input: string | null } | null;
  recent: { id: number; companyId: string; company: string; label: string; date: string; url: string | null }[];
  duo: { name: string; connected: boolean; lastPush: { at: string; sent: number } | null } | null;
};

const INPUT_FILE: Record<string, (week: string) => string> = {
  ind_new: () => "IND register diff (ind_new_*.json)",
  jobs: (w) => `amplemarket_jobs_${w}.json`,
  s06: (w) => `s06_${w}.json`,
  discovery: (w) => `amplemarket_discovery_${w}.json`,
  deals: (w) => `deals_not_won_${w}.csv`,
  interns: (w) => `interns_${w}.json`,
};

export function laneOf(t: SignalTypeRow): Lane {
  if (t.tool === "Amplemarket") return "duo";
  return t.kind ? "custom" : "planned";
}

export function configReady(t: Tables) {
  return t.signal_types.some((s) => s.settings !== undefined);
}

export function signalConfigs(t: Tables, run: RunRecord | null): SignalConfig[] {
  const defaults = new Map(SIGNAL_TYPES.map((s) => [s.code, s]));
  const companies = new Map(t.companies.map((c) => [c.id, c.name]));
  const byKind = new Map<string, Tables["signals"]>();
  for (const s of t.signals) byKind.set(s.kind, [...(byKind.get(s.kind) ?? []), s]);
  const runs = new Map<string, SignalRunRow>();
  for (const r of [...t.signal_runs].sort((a, b) => a.ran_at.localeCompare(b.ran_at))) runs.set(r.kind, r);
  const duoPushes = new Map<string, { at: string; sent: number }>();
  for (const p of t.pushes) {
    if (p.channel !== "duo" || !p.list_name) continue;
    const day = p.pushed_at.slice(0, 10);
    const prev = duoPushes.get(p.list_name);
    if (!prev || day > prev.at.slice(0, 10)) duoPushes.set(p.list_name, { at: p.pushed_at, sent: 1 });
    else if (day === prev.at.slice(0, 10)) duoPushes.set(p.list_name, { at: p.pushed_at > prev.at ? p.pushed_at : prev.at, sent: prev.sent + 1 });
  }
  const rows = t.signal_types.length ? t.signal_types : SIGNAL_TYPES;

  return rows.map((row) => {
    const base = defaults.get(row.code);
    const merged: SignalTypeRow = {
      ...base,
      ...Object.fromEntries(Object.entries(row).filter(([k, v]) => v !== undefined && (v !== null || !(DESCRIPTIVE_KEYS as readonly string[]).includes(k)))),
    } as SignalTypeRow;
    if (base && row.weekly_cap === undefined) merged.weekly_cap = base.weekly_cap;
    const settings = { ...(base?.settings ?? {}), ...(row.settings ?? {}) };
    const signals = merged.kind ? byKind.get(merged.kind) ?? [] : [];
    const inRun = run ? signals.filter((s) => s.first_run_id === run.id) : [];
    const logged = merged.kind ? runs.get(merged.kind) : undefined;
    const inputKey = merged.kind ? SIGNAL_INPUT[merged.kind] : undefined;
    const lastRun = logged
      ? { at: logged.ran_at, found: logged.found, fresh: logged.new, status: logged.status, input: logged.input }
      : run && merged.kind
        ? { at: run.created_at ?? run.week_of, found: inRun.length, fresh: null, status: (inRun.length ? "ok" : "empty") as SignalRunRow["status"], input: inputKey ? INPUT_FILE[inputKey](run.week_of) : null }
        : null;
    const recent = [...signals]
      .sort((a, b) => b.detected_at.localeCompare(a.detected_at) || b.strength - a.strength)
      .slice(0, 5)
      .map((s) => ({ id: s.id, companyId: s.company_id, company: shortName(companies.get(s.company_id) ?? s.company_id), label: s.label, date: s.detected_at, url: s.source_url }));
    const lane = laneOf(merged);
    const duo = merged.duo_agent
      ? {
          name: merged.duo_agent,
          connected: lane === "custom" ? Boolean(process.env[DUO_WEBHOOK_ENV[merged.duo_agent] ?? ""]) : false,
          lastPush: lane === "custom" ? duoPushes.get(merged.duo_agent) ?? null : null,
        }
      : null;
    return { ...merged, lane, settings, hitsTotal: signals.length, hitsLastRun: inRun.length, lastRun, recent, duo };
  });
}

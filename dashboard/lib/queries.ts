import { type Sector, sectorOf } from "@/lib/overview";
import { daysBetween, signalWeight } from "@/lib/transform";
import type { CompanyRow, Group, RunRecord, RunRowRecord, SignalRecord, SignalTypeRow, Tables } from "@/lib/types";

export type WeightedSignal = SignalRecord & { age: number; weight: number; grp: Group; code: string | null; typeName: string };
export type Account = RunRowRecord & { company: CompanyRow; signals: WeightedSignal[]; group: Group };

export function latestRun(t: Tables): RunRecord | null {
  return [...t.runs].sort((a, b) => b.week_of.localeCompare(a.week_of) || b.id - a.id)[0] ?? null;
}

export function typeIndex(t: Tables) {
  return new Map(t.signal_types.filter((s) => s.kind).map((s) => [s.kind as string, s]));
}

export function weigh(s: SignalRecord, asOf: string, types: Map<string, SignalTypeRow>): WeightedSignal {
  const type = types.get(s.kind);
  const age = Math.max(0, daysBetween(s.detected_at, asOf));
  return { ...s, age, weight: signalWeight(s.strength, s.half_life_days, age, { start: s.window_start, end: s.window_end, asOf }), grp: type?.grp ?? "rule", code: type?.code ?? null, typeName: type?.name ?? s.kind };
}

export function accounts(t: Tables, run: RunRecord): Account[] {
  const companies = new Map(t.companies.map((c) => [c.id, c]));
  const types = typeIndex(t);
  const byCompany = new Map<string, WeightedSignal[]>();
  for (const s of t.signals) {
    if (s.detected_at > run.week_of && !s.kind.startsWith("reengage")) continue;
    const list = byCompany.get(s.company_id) ?? [];
    list.push(weigh(s, run.week_of, types));
    byCompany.set(s.company_id, list);
  }
  return t.run_rows
    .filter((r) => r.run_id === run.id && companies.has(r.company_id))
    .map((r) => {
      const signals = (byCompany.get(r.company_id) ?? []).sort((a, b) => b.weight - a.weight);
      const lead = signals.find((s) => s.grp === "hiring" || s.grp === "sponsor" || s.grp === "reengage");
      return { ...r, company: companies.get(r.company_id)!, signals, group: lead?.grp ?? "hiring" };
    })
    .sort((a, b) => b.priority - a.priority);
}

export type CalendarDay = { date: string } & Record<Sector, number>;

export function calendar(t: Tables, end: string, weeks = 26): CalendarDay[] {
  const types = typeIndex(t);
  const endDate = new Date(`${end}T00:00:00Z`);
  const lastMonday = new Date(endDate);
  lastMonday.setUTCDate(endDate.getUTCDate() - ((endDate.getUTCDay() + 6) % 7));
  const start = new Date(lastMonday);
  start.setUTCDate(lastMonday.getUTCDate() - (weeks - 1) * 7);
  const days = new Map<string, CalendarDay>();
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    days.set(key, { date: key, sponsor: 0, hiring: 0, duo: 0, reengage: 0 });
  }
  for (const s of t.signals) {
    const day = days.get(s.detected_at);
    if (!day) continue;
    const type = types.get(s.kind);
    const sector = type ? sectorOf({ grp: type.grp, source: s.source }) : null;
    if (sector) day[sector]++;
  }
  return [...days.values()];
}

export const PROVINCES = ["Noord-Holland", "Zuid-Holland", "Utrecht", "Noord-Brabant", "Gelderland", "Overijssel", "Limburg", "Flevoland", "Groningen", "Friesland", "Drenthe", "Zeeland"];

export function sizeBand(n: number | null) {
  if (n == null) return "Unknown";
  if (n < 51) return "1-50";
  if (n < 251) return "51-250";
  if (n < 1001) return "251-1,000";
  if (n < 5001) return "1,001-5,000";
  return "5,000+";
}
export const SIZE_BANDS = ["1-50", "51-250", "251-1,000", "1,001-5,000", "5,000+", "Unknown"];

export function countBy<T>(xs: T[], key: (x: T) => string) {
  const m = new Map<string, number>();
  for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  return m;
}

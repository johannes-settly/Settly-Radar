import { type Plan, weekStart } from "./backfill.ts";
import { buildTargets, type Target, type TargetSignal } from "./targets.ts";
import { daysBetween } from "./transform.ts";
import type { Group, Tables } from "./types.ts";

export type Sector = "sponsor" | "hiring" | "duo" | "reengage";
export type Ring = "week" | "ready" | "warming" | "approaching";

export const SECTORS: Sector[] = ["sponsor", "hiring", "duo", "reengage"];
export const RINGS: Ring[] = ["week", "ready", "warming", "approaching"];
export const SECTOR_META: Record<Sector, { label: string; color: string; from: number; codes: string }> = {
  sponsor: { label: "Sponsor", color: "#1d6fa8", from: -90, codes: "S01, S06, S16" },
  hiring: { label: "Hiring", color: "#0f7a54", from: 0, codes: "S02, S02A, S03" },
  reengage: { label: "Re-engage", color: "#b4690e", from: 90, codes: "R01, R02" },
  duo: { label: "Duo", color: "#8c4a6b", from: 180, codes: "D01 to D06" },
};
export const FRESH_DAYS = 7;
export const DUE_DAYS = 28;
export const PER_SECTOR: Record<Ring, number> = { week: 60, ready: 22, warming: 18, approaching: 16 };

export function sectorOf(s: { grp: Group; source?: string }): Sector | null {
  if (s.source === "amplemarket") return "duo";
  if (s.grp === "sponsor" || s.grp === "hiring" || s.grp === "reengage") return s.grp;
  if (s.grp === "growth" || s.grp === "intent" || s.grp === "people") return "duo";
  return null;
}

export type RadarSignal = { label: string; name: string; sector: Sector; age: number; weight: number };
export type RadarDot = {
  id: string;
  name: string;
  city: string | null;
  employees: number | null;
  sector: Sector;
  ring: Ring;
  score: number;
  fit: number | null;
  owner: string | null;
  fresh: boolean;
  why: string;
  signals: RadarSignal[];
};
export type RadarData = { dots: RadarDot[]; counts: Record<Ring, number>; bySector: Record<Sector, number>; backfill: number; fresh: number };

const zero = <K extends string>(keys: K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

export function buildRadar(t: Tables, targets: Target[], plan: Plan, asOf: string): RadarData {
  const live = new Set(t.signal_types.filter((s) => s.live).map((s) => s.code));
  const companies = new Map(t.companies.map((c) => [c.id, c]));
  const inPlan = new Map(plan.reps.flatMap((r) => r.items.map((i) => [i.id, i] as const)));
  const sequenced = new Set(t.amplemarket_sequences.filter((s) => s.company_id).map((s) => s.company_id!));
  const counts = zero(RINGS);
  const bySector = zero(SECTORS);
  const all: RadarDot[] = [];
  let backfill = 0;

  for (const x of targets) {
    const sigs = x.signals.filter((s) => s.code && live.has(s.code) && sectorOf(s));
    const top: TargetSignal | undefined = sigs[0];
    const item = inPlan.get(x.id);
    const c = companies.get(x.id);
    let ring: Ring | null = null;
    let sector: Sector | null = top ? sectorOf(top) : null;
    let why = top?.label ?? "";

    if (item) {
      if (!sector) {
        backfill++;
        continue;
      }
      ring = "week";
      why = item.pushed ? `In ${item.owner}'s plan, pushed` : `In ${item.owner}'s plan`;
    } else if (x.state === "ready" && sector) ring = "ready";
    else if (sector && (x.state === "no_signal" || x.state === "attempt" || x.state === "backlog")) ring = "warming";
    else if (x.state === "cooldown" && c?.cooldown_until && daysBetween(asOf, c.cooldown_until) <= DUE_DAYS) {
      ring = "approaching";
      sector = "reengage";
      why = `HubSpot cooldown ends ${c.cooldown_until}`;
    } else if (x.duoOnly && !sequenced.has(x.id) && x.state !== "out") {
      ring = "approaching";
      sector = "duo";
      why = top?.label ?? "Found by Duo, no sequence yet";
    }
    if (!ring || !sector) continue;

    counts[ring]++;
    bySector[sector]++;
    all.push({
      id: x.id,
      name: x.name,
      city: x.city,
      employees: x.employees,
      sector,
      ring,
      score: x.score || (top?.weight ?? 0),
      fit: x.fit ?? c?.fit ?? null,
      owner: item?.owner ?? x.owner,
      fresh: Boolean(top && top.age <= FRESH_DAYS),
      why,
      signals: sigs.map((s) => ({ label: s.label, name: s.name, sector: sectorOf(s)!, age: s.age, weight: s.weight })),
    });
  }

  const dots = RINGS.flatMap((r) =>
    SECTORS.flatMap((s) =>
      all
        .filter((d) => d.ring === r && d.sector === s)
        .sort((a, b) => Number(b.fresh) - Number(a.fresh) || b.score - a.score || a.name.localeCompare(b.name))
        .slice(0, PER_SECTOR[r]),
    ),
  );
  return { dots, counts, bySector, backfill, fresh: all.filter((d) => d.fresh).length };
}

export type Delta = { now: number; prev: number | null };
export type DayCount = { date: string; now: number | null; prev: number };
export type TypeWeek = { code: string; name: string; sector: Sector; now: number; prev: number };
export type WeekPulse = { weekOf: string; asOf: string; signals: Delta & { prev: number }; companies: number; days: DayCount[]; types: TypeWeek[]; pushed: Delta };

export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function weekPulse(t: Tables, asOf: string): WeekPulse {
  const types = new Map(t.signal_types.filter((s) => s.kind).map((s) => [s.kind as string, s]));
  const monday = weekStart(asOf);
  const prevMonday = addDays(monday, -7);
  const prevAsOf = addDays(asOf, -7);
  const days: DayCount[] = Array.from({ length: 7 }, (_, i) => ({ date: addDays(monday, i), now: addDays(monday, i) <= asOf ? 0 : null, prev: 0 }));
  const byType = new Map<string, TypeWeek>();
  const companies = new Set<string>();
  const signals = { now: 0, prev: 0 };

  for (const s of t.signals) {
    const type = types.get(s.kind);
    if (!type?.live) continue;
    const sector = sectorOf({ grp: type.grp, source: s.source });
    if (!sector) continue;
    const d = s.detected_at.slice(0, 10);
    const thisWeek = d >= monday && d <= asOf;
    if (!thisWeek && !(d >= prevMonday && d < monday)) continue;
    const day = days[daysBetween(thisWeek ? monday : prevMonday, d)];
    const key = `${type.code}:${sector}`;
    const row = byType.get(key) ?? { code: type.code, name: type.name, sector, now: 0, prev: 0 };
    byType.set(key, row);
    if (thisWeek) {
      day.now!++;
      row.now++;
      signals.now++;
      companies.add(s.company_id);
    } else {
      day.prev++;
      if (d <= prevAsOf) {
        row.prev++;
        signals.prev++;
      }
    }
  }

  const pushedIn = (from: string, to: string) => new Set(t.pushes.filter((p) => p.pushed_at.slice(0, 10) >= from && p.pushed_at.slice(0, 10) <= to).map((p) => p.company_id)).size;
  return {
    weekOf: monday,
    asOf,
    signals,
    companies: companies.size,
    days,
    types: [...byType.values()].filter((x) => x.now || x.prev).sort((a, b) => b.now - a.now || b.prev - a.prev || a.code.localeCompare(b.code)),
    pushed: { now: pushedIn(monday, asOf), prev: pushedIn(prevMonday, prevAsOf) },
  };
}

export function readyAt(t: Tables, asOf: string): number | null {
  const run = [...t.runs].filter((r) => r.week_of <= asOf).sort((a, b) => b.week_of.localeCompare(a.week_of) || b.id - a.id)[0];
  if (!run) return null;
  const known: Tables = {
    ...t,
    signals: t.signals.filter((s) => s.detected_at.slice(0, 10) <= asOf),
    pushes: t.pushes.filter((p) => p.pushed_at.slice(0, 10) <= asOf),
    amplemarket_sequences: t.amplemarket_sequences.filter((s) => s.created_at.slice(0, 10) <= asOf),
  };
  return buildTargets(known, run, asOf).filter((x) => x.state === "ready").length;
}

import { type Plan, weekStart } from "./backfill.ts";
import type { Target, TargetSignal } from "./targets.ts";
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

export type SectorWeek = { sector: Sector; now: number; prev: number };

export function signalsByWeek(t: Tables, asOf: string): SectorWeek[] {
  const types = new Map(t.signal_types.filter((s) => s.kind).map((s) => [s.kind as string, s]));
  const monday = weekStart(asOf);
  const prevMonday = weekStart(new Date(Date.parse(`${monday}T00:00:00Z`) - 86400000).toISOString().slice(0, 10));
  const now = zero(SECTORS);
  const prev = zero(SECTORS);
  for (const s of t.signals) {
    const type = types.get(s.kind);
    if (!type?.live) continue;
    const sector = sectorOf({ grp: type.grp, source: s.source });
    if (!sector) continue;
    if (s.detected_at >= monday && s.detected_at <= asOf) now[sector]++;
    else if (s.detected_at >= prevMonday && s.detected_at < monday) prev[sector]++;
  }
  return SECTORS.map((sector) => ({ sector, now: now[sector], prev: prev[sector] }));
}

export type FlowStep = { key: string; label: string; value: number; note: string };

export function weekFlow(t: Tables, targets: Target[], plan: Plan, asOf: string): FlowStep[] {
  const types = new Map(t.signal_types.filter((s) => s.kind).map((s) => [s.kind as string, s]));
  const monday = plan.weekOf;
  const detected = new Set(t.signals.filter((s) => s.detected_at >= monday && s.detected_at <= asOf && types.get(s.kind)?.live).map((s) => s.company_id));
  const items = plan.reps.flatMap((r) => r.items);
  const withSignal = items.filter((i) => i.lane !== "backfill");
  const started = t.amplemarket_sequences.filter((s) => s.created_at.slice(0, 10) >= monday && s.created_at.slice(0, 10) <= asOf);
  return [
    { key: "detected", label: "New signal", value: detected.size, note: "Companies with a live signal found since Monday" },
    { key: "ready", label: "Ready", value: targets.filter((x) => x.state === "ready").length, note: "Pass fit, timing and exclusions in the latest run" },
    { key: "plan", label: "In this week's plan", value: items.length, note: `${withSignal.length} with a signal or Duo pick, ${items.length - withSignal.length} backfill` },
    { key: "pushed", label: "Pushed", value: items.filter((i) => i.pushed).length, note: "Sent to Amplemarket as a lead list" },
    { key: "sequenced", label: "Duo sequences", value: new Set(started.map((s) => s.company_id ?? s.id)).size, note: "Companies a rep started a Duo sequence for this week" },
  ];
}

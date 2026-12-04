import type { Target } from "./targets.ts";
import { daysBetween, REPS, repOf } from "./transform.ts";
import type { CompanyRow, Tables } from "./types.ts";

export const WEEKLY_TARGET = 100;
const ATTEMPT_DAYS = 90;

export type Lane = "duo" | "signal" | "backfill";
export type PlanItem = { id: string; name: string; domain: string | null; lane: Lane; owner: string; score: number; fit: number | null; why: string; code: string | null; pushed: boolean };
export type RepPlan = { owner: string; items: PlanItem[]; counts: Record<Lane, number>; gap: number; toPush: PlanItem[] };
export type Plan = { weekOf: string; target: number; reps: RepPlan[]; capped: number };

export function weekStart(asOf: string) {
  const d = new Date(`${asOf}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const recent = (at: string | null, asOf: string) => Boolean(at && daysBetween(at.slice(0, 10), asOf) <= ATTEMPT_DAYS);

export function buildPlan(t: Tables, targets: Target[], asOf: string, { target = WEEKLY_TARGET, reps = [...REPS] as string[] } = {}): Plan {
  const weekOf = weekStart(asOf);
  const byId = new Map(targets.map((x) => [x.id, x]));
  const companies = new Map(t.companies.map((c) => [c.id, c]));
  const items = new Map<string, PlanItem[]>(reps.map((r) => [r, []]));
  const used = new Set<string>();
  const room = (rep: string) => target - items.get(rep)!.length;
  const roomiest = () => reps.reduce<string | null>((best, r) => (room(r) > 0 && (!best || room(r) > room(best)) ? r : best), null);
  const add = (rep: string, item: Omit<PlanItem, "owner">) => {
    items.get(rep)!.push({ ...item, owner: rep });
    used.add(item.id);
  };
  const base = (id: string) => {
    const x = byId.get(id);
    const c = companies.get(id);
    return { id, name: x?.name ?? c?.name ?? id, domain: x?.domain ?? c?.domain ?? null, score: x?.score ?? 0, fit: x?.fit ?? c?.fit ?? null };
  };

  for (const p of t.pushes) {
    const rep = repOf(p.owner);
    if (!rep || !items.has(rep) || p.pushed_at.slice(0, 10) < weekOf || used.has(p.company_id)) continue;
    add(rep, { ...base(p.company_id), lane: p.type, why: `Pushed ${p.pushed_at.slice(0, 10)}${p.list_name ? ` · ${p.list_name}` : ""}`, code: null, pushed: true });
  }

  const sequenced = new Set<string>();
  for (const s of [...t.amplemarket_sequences].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (s.origin !== "duo" || !s.company_id) continue;
    sequenced.add(s.company_id);
    const rep = repOf(s.owner);
    if (!rep || !items.has(rep) || s.created_at.slice(0, 10) < weekOf || used.has(s.company_id)) continue;
    add(rep, { ...base(s.company_id), lane: "duo", why: s.reason ?? "Duo pick", code: null, pushed: false });
  }

  const caps = new Map(t.signal_types.filter((s) => s.weekly_cap != null).map((s) => [s.code, s.weekly_cap!]));
  const capUsed = new Map<string, number>();
  let capped = 0;
  const ready = targets.filter((x) => x.state === "ready" && !used.has(x.id) && !recent(x.pushedAt, asOf)).sort((a, b) => b.score - a.score);
  const fixed = (x: Target) => Boolean(x.owner && items.has(x.owner) && !x.suggested);
  for (const x of [...ready.filter(fixed), ...ready.filter((y) => !fixed(y))]) {
    const rep = fixed(x) ? (room(x.owner!) > 0 ? x.owner! : null) : roomiest();
    if (!rep) continue;
    const code = x.signals[0]?.code ?? null;
    const cap = code ? caps.get(code) : undefined;
    if (code && cap != null && (capUsed.get(code) ?? 0) >= cap) {
      capped++;
      continue;
    }
    if (code) capUsed.set(code, (capUsed.get(code) ?? 0) + 1);
    add(rep, { ...base(x.id), lane: "signal", why: x.signals[0]?.label ?? "Radar signal", code, pushed: false });
  }

  const excluded = new Set(t.exclusions.filter((e) => e.company_id && (!e.until || e.until > asOf)).map((e) => e.company_id!));
  const eligible = (c: CompanyRow) => {
    const x = byId.get(c.id);
    return (
      c.base_status === "in" &&
      Boolean(c.domain) &&
      c.hubspot_stage !== "customer" &&
      !excluded.has(c.id) &&
      !(c.cooldown_until && c.cooldown_until > asOf) &&
      !sequenced.has(c.id) &&
      !used.has(c.id) &&
      (!x || (x.source === "none" && x.state === "backlog" && !x.duoOnly && !recent(x.pushedAt, asOf)))
    );
  };
  const pool = t.companies.filter(eligible).sort((a, b) => (b.fit ?? -1) - (a.fit ?? -1) || (b.employees ?? -1) - (a.employees ?? -1) || a.name.localeCompare(b.name));
  for (const c of pool) {
    const own = repOf(c.hubspot_owner);
    const rep = own && items.has(own) && room(own) > 0 ? own : roomiest();
    if (!rep) break;
    const parts = (c.fit_parts ?? []).filter((p) => p.points > 0).map((p) => p.label);
    add(rep, { ...base(c.id), fit: c.fit ?? null, lane: "backfill", why: `Fit ${c.fit ?? "?"}${parts.length ? `: ${parts.join(", ")}` : ""}`, code: null, pushed: false });
  }

  return {
    weekOf,
    target,
    capped,
    reps: reps.map((owner) => {
      const list = items.get(owner)!;
      const counts = { duo: 0, signal: 0, backfill: 0 } as Record<Lane, number>;
      for (const i of list) counts[i.lane]++;
      return { owner, items: list, counts, gap: Math.max(0, target - list.length), toPush: list.filter((i) => !i.pushed && i.lane !== "duo") };
    }),
  };
}

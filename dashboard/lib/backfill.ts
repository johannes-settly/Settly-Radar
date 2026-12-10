import type { Target } from "./targets.ts";
import { daysBetween, REPS, repOf } from "./transform.ts";
import type { AmplemarketSequenceRow, CompanyRow, Tables } from "./types.ts";

export const WEEKLY_TARGET = 100;
const ATTEMPT_DAYS = 90;
const DUO_WEEKS = 4;
const QUEUE_SIZE = 300;

export type Rep = { name: string; target: number };
export type Lane = "duo" | "signal" | "backfill";
export type PlanItem = { id: string; name: string; domain: string | null; lane: Lane; owner: string; score: number; fit: number | null; why: string; code: string | null; pushed: boolean };
export type QueueItem = PlanItem & { draft: boolean; capped: boolean; account: string | null };
export type RepPlan = {
  owner: string;
  target: number;
  pipeline: PlanItem[];
  counts: { pushed: number; duo: number };
  room: number;
  duoAvg: number;
  duoReserve: number;
  recommended: number;
  draft: QueueItem[];
  items: PlanItem[];
};
export type Plan = { weekOf: string; reps: RepPlan[]; queue: QueueItem[]; capped: number };

export const DEFAULT_REPS: Rep[] = REPS.map((name) => ({ name, target: WEEKLY_TARGET }));

export function weekStart(asOf: string) {
  const d = new Date(`${asOf}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const shift = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const recent = (at: string | null | undefined, asOf: string) => Boolean(at && daysBetween(at.slice(0, 10), asOf) <= ATTEMPT_DAYS);

export function duoReserve(seqs: AmplemarketSequenceRow[], rep: string, asOf: string) {
  const weekOf = weekStart(asOf);
  const from = shift(weekOf, -7 * DUO_WEEKS);
  const n = seqs.filter((s) => s.origin === "duo" && repOf(s.owner, [rep]) && s.created_at.slice(0, 10) >= from && s.created_at.slice(0, 10) < weekOf).length;
  const avg = Math.round((n / DUO_WEEKS) * 10) / 10;
  const dow = new Date(`${asOf}T00:00:00Z`).getUTCDay() || 7;
  const workdaysLeft = dow <= 5 ? 6 - dow : 0;
  return { avg, reserve: Math.round((avg * workdaysLeft) / 5) };
}

export function buildPlan(t: Tables, targets: Target[], asOf: string, { reps = DEFAULT_REPS }: { reps?: Rep[] } = {}): Plan {
  const weekOf = weekStart(asOf);
  const names = reps.map((r) => r.name);
  const byId = new Map(targets.map((x) => [x.id, x]));
  const companies = new Map(t.companies.map((c) => [c.id, c]));
  const pipeline = new Map<string, PlanItem[]>(names.map((r) => [r, []]));
  const used = new Set<string>();
  const base = (id: string) => {
    const x = byId.get(id);
    const c = companies.get(id);
    return { id, name: x?.name ?? c?.name ?? id, domain: x?.domain ?? c?.domain ?? null, score: x?.score ?? 0, fit: x?.fit ?? c?.fit ?? null };
  };

  const pushedRecently = new Set<string>();
  for (const p of t.pushes) {
    if (recent(p.pushed_at, asOf)) pushedRecently.add(p.company_id);
    if (p.channel === "duo" || p.pushed_at.slice(0, 10) < weekOf || used.has(p.company_id)) continue;
    const rep = repOf(p.owner, names) ?? repOf(byId.get(p.company_id)?.owner, names);
    if (!rep) continue;
    pipeline.get(rep)!.push({ ...base(p.company_id), owner: rep, lane: p.type, why: `Pushed ${p.pushed_at.slice(0, 10)}${p.list_name ? ` · ${p.list_name}` : ""}`, code: null, pushed: true });
    used.add(p.company_id);
  }

  const sequenced = new Set<string>();
  for (const s of [...t.amplemarket_sequences].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (!s.company_id) continue;
    sequenced.add(s.company_id);
    const rep = repOf(s.owner, names);
    if (s.origin !== "duo" || !rep || s.created_at.slice(0, 10) < weekOf || used.has(s.company_id)) continue;
    pipeline.get(rep)!.push({ ...base(s.company_id), owner: rep, lane: "duo", why: s.reason ?? "Duo pick", code: null, pushed: false });
    used.add(s.company_id);
  }

  const shape = reps.map((r) => {
    const list = pipeline.get(r.name)!;
    const room = Math.max(0, r.target - list.length);
    const duo = duoReserve(t.amplemarket_sequences, r.name, asOf);
    return { rep: r, list, room, duo, recommended: Math.max(0, room - duo.reserve), draft: [] as QueueItem[] };
  });
  const slot = new Map(shape.map((s) => [s.rep.name, s]));
  const free = (name: string) => slot.get(name)!.recommended - slot.get(name)!.draft.length;
  const fill = (name: string) => slot.get(name)!.draft.length / slot.get(name)!.recommended;
  const roomiest = () => shape.reduce<string | null>((best, s) => (free(s.rep.name) > 0 && (!best || fill(s.rep.name) < fill(best)) ? s.rep.name : best), null);
  let turn = 0;
  const rotate = () => names[turn++ % names.length];

  const excluded = new Set(t.exclusions.filter((e) => e.company_id && (!e.until || e.until > asOf)).map((e) => e.company_id!));
  const open = (id: string) => !used.has(id) && !excluded.has(id) && !pushedRecently.has(id) && !recent(byId.get(id)?.pushedAt, asOf);

  const caps = new Map(t.signal_types.filter((s) => s.weekly_cap != null).map((s) => [s.code, s.weekly_cap!]));
  const capUsed = new Map<string, number>();
  let capped = 0;
  const queue: QueueItem[] = [];
  const place = (item: Omit<PlanItem, "owner">, fixed: string | null, strict: boolean, code: string | null) => {
    let blocked = false;
    if (code && caps.has(code)) {
      blocked = (capUsed.get(code) ?? 0) >= caps.get(code)!;
      if (blocked) capped++;
    }
    const target = blocked ? null : fixed && free(fixed) > 0 ? fixed : strict && fixed ? null : roomiest();
    const owner = target ?? fixed ?? rotate();
    const q: QueueItem = { ...item, owner, draft: Boolean(target), capped: blocked, account: fixed };
    if (target) {
      slot.get(target)!.draft.push(q);
      if (code) capUsed.set(code, (capUsed.get(code) ?? 0) + 1);
    }
    queue.push(q);
    used.add(item.id);
  };

  const ready = targets.filter((x) => x.state === "ready" && open(x.id)).sort((a, b) => b.score - a.score);
  for (const x of ready) {
    const fixed = x.suggested ? null : repOf(x.owner, names);
    const code = x.signals[0]?.code ?? null;
    place({ ...base(x.id), lane: "signal", why: x.signals[0]?.label ?? "Radar signal", code, pushed: false }, fixed, true, code);
  }

  const eligible = (c: CompanyRow) => {
    const x = byId.get(c.id);
    return (
      c.base_status === "in" &&
      Boolean(c.domain) &&
      c.hubspot_stage !== "customer" &&
      !(c.cooldown_until && c.cooldown_until > asOf) &&
      !sequenced.has(c.id) &&
      open(c.id) &&
      (!x || (x.source === "none" && x.state === "backlog" && !x.duoOnly))
    );
  };
  const pool = t.companies.filter(eligible).sort((a, b) => (b.fit ?? -1) - (a.fit ?? -1) || (b.employees ?? -1) - (a.employees ?? -1) || a.name.localeCompare(b.name));
  for (const c of pool) {
    if (queue.length >= QUEUE_SIZE && roomiest() == null) break;
    const parts = (c.fit_parts ?? []).filter((p) => p.points > 0).map((p) => p.label);
    place({ ...base(c.id), fit: c.fit ?? null, lane: "backfill", why: `Fit ${c.fit ?? "?"}${parts.length ? `: ${parts.join(", ")}` : ""}`, code: null, pushed: false }, repOf(c.hubspot_owner, names), false, null);
  }

  return {
    weekOf,
    capped,
    queue: [...queue.filter((i) => !i.capped), ...queue.filter((i) => i.capped)],
    reps: shape.map((s) => ({
      owner: s.rep.name,
      target: s.rep.target,
      pipeline: s.list,
      counts: { pushed: s.list.filter((i) => i.pushed).length, duo: s.list.filter((i) => i.lane === "duo").length },
      room: s.room,
      duoAvg: s.duo.avg,
      duoReserve: s.duo.reserve,
      recommended: s.recommended,
      draft: s.draft,
      items: [...s.list, ...s.draft],
    })),
  };
}

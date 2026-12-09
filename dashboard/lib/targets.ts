import { shortName } from "./format.ts";
import { daysBetween, signalWeight } from "./transform.ts";
import type { Group, RunRecord, Status, Tables } from "./types.ts";

export const BOTH_BOOST = 0.1;
export const PAGE = 50;
const PUSH_ATTEMPT_DAYS = 90;

export type TargetState = "ready" | "in_sequence" | "pushed" | "attempt" | "cooldown" | "no_signal" | "out" | "backlog";
export type TargetSource = "radar" | "duo" | "both" | "none";

export function stateOf({ runStatus, inSequence, pushedAt, asOf }: { runStatus: Status | null; inSequence: boolean; pushedAt: string | null; asOf: string }): TargetState {
  if (inSequence) return "in_sequence";
  if (pushedAt && daysBetween(pushedAt.slice(0, 10), asOf) <= PUSH_ATTEMPT_DAYS) return "pushed";
  switch (runStatus) {
    case "list":
    case "reengage":
      return "ready";
    case "attempt":
      return "attempt";
    case "cooldown":
      return "cooldown";
    case "out":
      return "out";
    case null:
      return "backlog";
    default:
      return "no_signal";
  }
}

export function sourceOf(signals: { source?: string }[]): TargetSource {
  const radar = signals.some((s) => (s.source ?? "radar") === "radar");
  const duo = signals.some((s) => s.source === "amplemarket");
  return radar && duo ? "both" : duo ? "duo" : radar ? "radar" : "none";
}

export function scoreOf(priority: number | null, source: TargetSource) {
  const base = priority ?? 0;
  return Math.min(1, Math.round((source === "both" ? base + BOTH_BOOST : base) * 1000) / 1000);
}

export type TargetSignal = { code: string | null; name: string; label: string; grp: Group; source: "radar" | "amplemarket"; date: string; age: number; weight: number; url: string | null };

export type Target = {
  id: string;
  rank: number;
  name: string;
  domain: string | null;
  city: string | null;
  employees: number | null;
  fit: number | null;
  timing: number | null;
  priority: number | null;
  score: number;
  source: TargetSource;
  state: TargetState;
  owner: string | null;
  suggested: boolean;
  duoOnly: boolean;
  pushedAt: string | null;
  latest: string | null;
  signals: TargetSignal[];
};

const ACTIVE = new Set(["active", "paused"]);

export function buildTargets(t: Tables, run: RunRecord, asOf: string): Target[] {
  const types = new Map(t.signal_types.filter((s) => s.kind).map((s) => [s.kind as string, s]));
  const rows = new Map(t.run_rows.filter((r) => r.run_id === run.id).map((r) => [r.company_id, r]));
  const pushed = new Map<string, string>();
  for (const p of t.pushes) if (!pushed.has(p.company_id) || pushed.get(p.company_id)! < p.pushed_at) pushed.set(p.company_id, p.pushed_at);
  const sequences = new Map<string, { active: boolean; owner: string | null }>();
  for (const s of t.amplemarket_sequences) {
    if (s.origin !== "duo" || !s.company_id) continue;
    const prev = sequences.get(s.company_id);
    sequences.set(s.company_id, { active: Boolean(prev?.active) || ACTIVE.has(s.status), owner: prev?.owner ?? s.owner });
  }
  const signals = new Map<string, TargetSignal[]>();
  for (const s of t.signals) {
    const type = types.get(s.kind);
    const age = Math.max(0, daysBetween(s.detected_at, asOf));
    const list = signals.get(s.company_id) ?? [];
    list.push({
      code: type?.code ?? null,
      name: type?.name ?? s.kind,
      label: s.label,
      grp: type?.grp ?? "rule",
      source: s.source ?? "radar",
      date: s.detected_at,
      age,
      weight: signalWeight(s.strength, s.half_life_days, age, { start: s.window_start, end: s.window_end, asOf }),
      url: s.source_url,
    });
    signals.set(s.company_id, list);
  }

  const out: Omit<Target, "rank">[] = [];
  for (const c of t.companies) {
    const id = c.id;
    const r = rows.get(id);
    const sigs = (signals.get(id) ?? []).sort((a, b) => b.weight - a.weight);
    const source = sourceOf(sigs);
    const seq = sequences.get(id);
    out.push({
      id,
      name: shortName(c.name),
      domain: c.domain,
      city: c.city,
      employees: c.employees,
      fit: r?.fit ?? null,
      timing: r ? Number(r.timing) : null,
      priority: r ? Number(r.priority) : null,
      score: scoreOf(r ? Number(r.priority) : null, source),
      source,
      state: stateOf({ runStatus: r?.status ?? null, inSequence: Boolean(seq?.active), pushedAt: pushed.get(id) ?? null, asOf }),
      owner: r?.owner ?? seq?.owner ?? c.hubspot_owner ?? null,
      suggested: r?.owner_source === "round_robin",
      duoOnly: c.origins.length > 0 && c.origins.every((o) => o === "amplemarket"),
      pushedAt: pushed.get(id) ?? null,
      latest: sigs.reduce<string | null>((m, s) => (!m || s.date > m ? s.date : m), null),
      signals: sigs,
    });
  }
  return out.map((x) => ({ ...x, rank: 0 })).sort(byScore).map((x, i) => ({ ...x, rank: i + 1 }));
}

export type TargetSortKey = "name" | "city" | "employees" | "source" | "latest" | "score" | "owner" | "state";
export type TargetFilter = {
  q?: string;
  city?: string;
  source?: TargetSource | "any" | "";
  owner?: string;
  state?: TargetState | "";
  sort?: TargetSortKey;
  desc?: boolean;
};

const SOURCE_ORDER: Record<TargetSource, number> = { both: 3, radar: 2, duo: 1, none: 0 };
const STATE_ORDER: Record<TargetState, number> = { ready: 7, in_sequence: 6, pushed: 5, attempt: 4, cooldown: 3, no_signal: 2, out: 1, backlog: 0 };
const KEY: Record<TargetSortKey, (x: Target) => string | number | null> = {
  name: (x) => x.name.toLowerCase(),
  city: (x) => x.city?.toLowerCase() || null,
  employees: (x) => x.employees,
  source: (x) => SOURCE_ORDER[x.source],
  latest: (x) => x.latest,
  score: (x) => x.score,
  owner: (x) => x.owner,
  state: (x) => STATE_ORDER[x.state],
};

const hasSignal = (x: Target) => (x.source === "none" ? 0 : 1);
const byScore = (a: Target, b: Target) => b.score - a.score || hasSignal(b) - hasSignal(a) || (b.latest ?? "").localeCompare(a.latest ?? "") || (b.fit ?? -1) - (a.fit ?? -1) || a.name.localeCompare(b.name);

function byKey(key: TargetSortKey, desc: boolean) {
  return (a: Target, b: Target) => {
    const x = KEY[key](a);
    const y = KEY[key](b);
    if (x == null || y == null) return x == null && y == null ? byScore(a, b) : x == null ? 1 : -1;
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    return (desc ? -c : c) || byScore(a, b);
  };
}

export function filterTargets(items: Target[], f: TargetFilter) {
  const q = f.q?.trim().toLowerCase();
  const city = f.city?.trim().toLowerCase();
  const keep = (i: Target) => {
    if (f.source === "any" && i.source === "none") return false;
    if (f.source === "radar" && i.source !== "radar" && i.source !== "both") return false;
    if (f.source === "duo" && i.source !== "duo" && i.source !== "both") return false;
    if ((f.source === "both" || f.source === "none") && i.source !== f.source) return false;
    if (f.owner && (f.owner === "none" ? i.owner : i.owner !== f.owner)) return false;
    if (f.state && i.state !== f.state) return false;
    if (city && !i.city?.toLowerCase().includes(city)) return false;
    return !q || `${i.name} ${i.domain ?? ""}`.toLowerCase().includes(q);
  };
  const sort = !f.sort || (f.sort === "score" && f.desc !== false) ? byScore : byKey(f.sort, f.desc ?? true);
  return items.filter(keep).sort(sort);
}

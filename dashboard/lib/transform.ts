import { SIGNAL_TYPES } from "./signal-types.ts";
import type { CompanyRow, ExclusionReason, ExclusionRecord, PushRecordRow, RunRecord, RunRowRecord, SignalRecord, Status, Tables } from "./types.ts";

export const REPS = ["Paul", "Mahshad"] as const;

type RawSignal = { kind: string; label: string; date?: string | null; due?: string; strength: number; half_life: number; url?: string | null; window_start?: string | null; window_end?: string | null };
export type RawRow = {
  key: string;
  name: string;
  domain: string | null;
  linkedin_url?: string | null;
  sources: string[];
  lane?: "new" | "reengage";
  fit: number;
  fit_parts: { label: string; points: number }[];
  timing: number;
  priority: number;
  rank?: number | null;
  re_rank?: number | null;
  signals: RawSignal[];
  hubspot: { id: string; stage: string; last_contacted: string; owner: string } | null;
  status: Status;
  reason: string;
  employees: number | null;
  industry: string | null;
  location: string | null;
  deal_amount?: number | null;
};
export type RawWeek = { summary: Record<string, number | string> & { week_of: string }; rows: RawRow[] };
export type RawPushLog = { pushes: { at: string; week_of: string; list_id: string; list_name: string; owner: string; channel?: "lead_list" | "duo"; companies: { key: string }[] }[] };

const PROVINCES: Record<string, string> = {
  "North Holland": "Noord-Holland",
  "South Holland": "Zuid-Holland",
  "North Brabant": "Noord-Brabant",
  Frisia: "Friesland",
  Friesland: "Friesland",
  Utrecht: "Utrecht",
  Gelderland: "Gelderland",
  Overijssel: "Overijssel",
  Limburg: "Limburg",
  Flevoland: "Flevoland",
  Groningen: "Groningen",
  Drenthe: "Drenthe",
  Zeeland: "Zeeland",
};

export function placeOf(location: string | null): { city: string | null; province: string | null } {
  if (!location) return { city: null, province: null };
  const parts = location.split(",").map((p) => p.trim()).filter(Boolean);
  const city = parts.length > 1 ? parts[0] : null;
  const named = parts.find((p) => PROVINCES[p]);
  if (named) return { city, province: PROVINCES[named] };
  if (parts[0] === "Utrecht") return { city: "Utrecht", province: "Utrecht" };
  return { city, province: null };
}

export function cooldownUntil(reason: string | null): string | null {
  const m = reason?.match(/back on (\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

export function exclusionReason(reason: string | null): ExclusionReason | null {
  if (!reason) return null;
  if (/^customer/i.test(reason)) return "customer";
  if (/amplemarket exclusion/i.test(reason)) return "amplemarket_list";
  if (/^deal in hubspot/i.test(reason)) return "open_deal";
  if (/rules out visa/i.test(reason)) return "no_sponsor";
  if (/partner/i.test(reason)) return "partner";
  return "manual";
}

export function repOf(owner: string | null | undefined, reps: readonly string[] = REPS): string | null {
  const first = owner?.trim().split(/\s+/)[0];
  return first && reps.includes(first) ? first : null;
}

export function assignOwners(rows: { id: string; order: number; hubspotOwner: string | null }[]) {
  const load: Record<string, number> = Object.fromEntries(REPS.map((r) => [r, 0]));
  const out = new Map<string, { owner: string; source: "hubspot" | "round_robin" }>();
  for (const r of rows) {
    const rep = repOf(r.hubspotOwner);
    if (rep) {
      out.set(r.id, { owner: rep, source: "hubspot" });
      load[rep]++;
    }
  }
  for (const r of [...rows].sort((a, b) => a.order - b.order)) {
    if (out.has(r.id)) continue;
    const rep = REPS.reduce((best, x) => (load[x] < load[best] ? x : best), REPS[0]);
    out.set(r.id, { owner: rep, source: "round_robin" });
    load[rep]++;
  }
  return out;
}

export type SignalWindow = { start?: string | null; end?: string | null; asOf: string };

export function signalWeight(strength: number, halfLifeDays: number, ageDays: number, window?: SignalWindow) {
  if (window?.start && window.end) return window.asOf >= window.start && window.asOf <= window.end ? strength : 0;
  return strength * 0.5 ** (Math.max(0, ageDays) / halfLifeDays);
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function transformRun(week: RawWeek, pushLog: RawPushLog = { pushes: [] }, runId = 1): Tables {
  const weekOf = week.summary.week_of;
  const run: RunRecord = { id: runId, week_of: weekOf, rules: String(week.summary.rules ?? "v0"), summary: week.summary, created_at: `${weekOf}T00:00:00Z` };

  const companies: CompanyRow[] = [];
  const runRows: RunRowRecord[] = [];
  const signals: SignalRecord[] = [];
  const exclusions: ExclusionRecord[] = [];
  const seenSignal = new Set<string>();
  const seenExcl = new Set<string>();

  const ranked = week.rows
    .filter((r) => r.rank != null)
    .map((r) => ({ id: r.key, order: r.rank ?? 0, hubspotOwner: r.hubspot?.owner ?? null }));
  const owners = assignOwners(ranked);

  for (const r of week.rows) {
    const { city, province } = placeOf(r.location);
    companies.push({
      id: r.key,
      name: r.name,
      domain: r.domain,
      kvk_number: /^\d{8}$/.test(r.key) ? r.key : null,
      linkedin_url: r.linkedin_url ?? null,
      city,
      province,
      industry: r.industry,
      employees: r.employees,
      origins: r.sources,
      ind_sponsor: r.sources.includes("ind"),
      hubspot_id: r.hubspot?.id ?? null,
      hubspot_stage: r.hubspot?.stage ?? null,
      hubspot_owner: r.hubspot?.owner || null,
      hubspot_last_contacted: r.hubspot?.last_contacted || null,
      deal_amount: r.deal_amount ?? null,
      cooldown_until: r.status === "cooldown" ? cooldownUntil(r.reason) : null,
    });
    const own = owners.get(r.key);
    runRows.push({
      run_id: runId,
      company_id: r.key,
      lane: r.lane ?? null,
      status: r.status,
      reason: r.reason || null,
      fit: r.fit,
      fit_parts: r.fit_parts,
      timing: r.timing,
      priority: r.priority,
      rank: r.rank ?? null,
      re_rank: r.re_rank ?? null,
      owner: own?.owner ?? repOf(r.hubspot?.owner),
      owner_source: own?.source ?? (repOf(r.hubspot?.owner) ? "hubspot" : null),
    });
    for (const s of r.signals) {
      const detected = (s.date || s.due || weekOf).slice(0, 10);
      const k = `${r.key}|${s.kind}|${detected}|${s.label}`;
      if (seenSignal.has(k)) continue;
      seenSignal.add(k);
      signals.push({
        id: signals.length + 1,
        company_id: r.key,
        kind: s.kind,
        label: s.label,
        detected_at: detected,
        source_url: s.url ?? null,
        strength: s.strength,
        half_life_days: s.half_life,
        window_start: s.window_start ?? null,
        window_end: s.window_end ?? null,
        first_run_id: runId,
      });
    }
    if (r.status === "out") {
      const reason = exclusionReason(r.reason);
      const k = `${r.key}|${reason}`;
      if (reason && !seenExcl.has(k)) {
        seenExcl.add(k);
        exclusions.push({ id: exclusions.length + 1, company_id: r.key, domain: r.domain, reason, detail: r.reason, source: `Radar run ${weekOf}`, added_at: `${weekOf}T00:00:00Z`, until: null });
      }
    }
  }

  const known = new Set(companies.map((c) => c.id));
  const pushes: PushRecordRow[] = [];
  const seenPush = new Set<string>();
  for (const p of pushLog.pushes) {
    for (const c of p.companies) {
      const k = `${c.key}|${p.list_id}`;
      if (!known.has(c.key) || seenPush.has(k)) continue;
      seenPush.add(k);
      pushes.push({
        id: pushes.length + 1,
        company_id: c.key,
        run_id: p.week_of === weekOf ? runId : null,
        pushed_at: p.at,
        week_of: p.week_of,
        owner: repOf(p.owner),
        list_name: p.list_name,
        amplemarket_list_id: p.list_id,
        channel: p.channel ?? "lead_list",
        type: "signal",
      });
    }
  }

  const kinds = new Set(SIGNAL_TYPES.map((t) => t.kind));
  const unknown = [...new Set(signals.map((s) => s.kind))].filter((k) => !kinds.has(k));
  if (unknown.length) throw new Error(`Signal kinds missing from lib/signal-types.ts: ${unknown.join(", ")}`);

  return { companies, signal_types: SIGNAL_TYPES, runs: [run], run_rows: runRows, signals, pushes, exclusions, signal_runs: [], amplemarket_sequences: [], duo_runs: [] };
}

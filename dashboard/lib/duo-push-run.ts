import type { SupabaseClient } from "@supabase/supabase-js";
import { duoCandidates, duoPayload, postSignal, samplePayload, weekOf, type PickCompany, type PickExclusion, type PickPush, type PickSignal } from "./duo-push.ts";
import { DUO_WEBHOOK_ENV, SIGNAL_TYPES } from "./signal-types.ts";

export type AgentResult = {
  code: string;
  agent: string;
  status: "sent" | "nothing_new" | "not_enriched" | "not_connected" | "off" | "test_sent" | "dry_run" | "error";
  sent: string[];
  waiting?: number;
  error?: string;
};

export type DuoRunInsert = {
  ran_at: string;
  week_of: string;
  trigger: "cron" | "manual";
  code: string;
  agent: string;
  status: AgentResult["status"];
  sent: number;
  waiting: number;
  companies: string[];
  error: string | null;
};

export function duoRunRows(results: AgentResult[], now: Date, trigger: "cron" | "manual"): DuoRunInsert[] {
  return results
    .filter((r) => r.status !== "dry_run" && r.status !== "test_sent")
    .map((r) => ({
      ran_at: now.toISOString(),
      week_of: weekOf(now),
      trigger,
      code: r.code,
      agent: r.agent,
      status: r.status,
      sent: r.sent.length,
      waiting: r.waiting ?? 0,
      companies: r.sent,
      error: r.error ?? null,
    }));
}

export async function recordDuoRuns(db: SupabaseClient, results: AgentResult[], now: Date, trigger: "cron" | "manual"): Promise<string | null> {
  const rows = duoRunRows(results, now, trigger);
  if (!rows.length) return null;
  const { error } = await db.from("duo_runs").insert(rows);
  return error ? `Could not store the run in duo_runs: ${error.message}` : null;
}

type TypeRow = { code: string; kind: string | null; tool: string; live: boolean; duo_agent: string | null; weekly_cap: number | null; settings: Record<string, unknown> | null };

async function selectAll<T>(db: SupabaseClient, table: string, cols: string, only?: { column: string; values: string[] }): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const base = db.from(table).select(cols);
    const { data, error } = await (only ? base.in(only.column, only.values) : base).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...(data as T[]));
    if (data.length < 1000) return out;
  }
}

export function pushTargets(types: TypeRow[]) {
  const defaults = new Map(SIGNAL_TYPES.map((s) => [s.code, s]));
  return types
    .filter((t) => t.kind && t.duo_agent && t.tool !== "Amplemarket")
    .map((t) => {
      const base = defaults.get(t.code);
      const settings = { ...(base?.settings ?? {}), ...(t.settings ?? {}) };
      const maxAge = Number(settings.max_age_days);
      return {
        code: t.code,
        kind: t.kind!,
        agent: t.duo_agent!,
        live: t.live,
        cap: t.weekly_cap,
        maxAgeDays: Number.isFinite(maxAge) && maxAge > 0 ? maxAge : null,
        webhook: process.env[DUO_WEBHOOK_ENV[t.duo_agent!] ?? ""] ?? "",
      };
    });
}

export async function pushDuo(db: SupabaseClient, opts: { now?: Date; dryRun?: boolean; test?: boolean; codes?: string[]; limit?: number } = {}): Promise<AgentResult[]> {
  const now = opts.now ?? new Date();
  const week = weekOf(now);
  const types = await selectAll<TypeRow>(db, "signal_types", "code,kind,tool,live,duo_agent,weekly_cap,settings");
  const targets = pushTargets(types).filter((t) => !opts.codes?.length || opts.codes.includes(t.code));
  const results: AgentResult[] = [];

  const ready = targets.filter((t) => t.live && t.webhook);
  for (const t of targets) {
    if (!t.live) results.push({ code: t.code, agent: t.agent, status: "off", sent: [] });
    else if (!t.webhook) results.push({ code: t.code, agent: t.agent, status: "not_connected", sent: [] });
  }
  if (!ready.length) return results;

  if (opts.test) {
    for (const t of ready) {
      try {
        if (!opts.dryRun) await postSignal(t.webhook, samplePayload(t.kind, week));
        results.push({ code: t.code, agent: t.agent, status: "test_sent", sent: ["example.com"] });
      } catch (e) {
        results.push({ code: t.code, agent: t.agent, status: "error", sent: [], error: e instanceof Error ? e.message : String(e) });
      }
    }
    return results;
  }

  const kinds = ready.map((t) => t.kind);
  const [signals, companies, pushes, exclusions] = await Promise.all([
    selectAll<PickSignal>(db, "signals", "company_id,kind,label,detected_at,source_url", { column: "kind", values: kinds }),
    selectAll<PickCompany>(db, "companies", "id,name,domain,fit,cooldown_until,employees,city"),
    selectAll<PickPush>(db, "pushes", "company_id,pushed_at,channel,list_name,week_of"),
    selectAll<PickExclusion>(db, "exclusions", "company_id,domain,until"),
  ]);

  for (const t of ready) {
    const found = duoCandidates({ kind: t.kind, agent: t.agent, cap: t.cap, maxAgeDays: t.maxAgeDays, now, signals, companies, pushes, exclusions });
    const picks = found.picks.slice(0, opts.limit ?? Infinity);
    const waiting = found.waiting;
    if (!picks.length) {
      results.push({ code: t.code, agent: t.agent, status: waiting ? "not_enriched" : "nothing_new", sent: [], waiting });
      continue;
    }
    if (opts.dryRun) {
      results.push({ code: t.code, agent: t.agent, status: "dry_run", sent: picks.map((p) => p.company.name), waiting });
      continue;
    }
    const sent: string[] = [];
    let error: string | undefined;
    for (const p of picks) {
      try {
        await postSignal(t.webhook, duoPayload(p, t.kind, week));
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
        break;
      }
      const at = new Date().toISOString();
      const row = { company_id: p.company.id, pushed_at: at, week_of: week, channel: "duo", type: "signal", list_name: t.agent, amplemarket_list_id: `duo:${t.kind}:${week}` };
      const { error: dbError } = await db.from("pushes").upsert(row, { onConflict: "company_id,amplemarket_list_id", ignoreDuplicates: true });
      if (dbError) {
        error = `Sent ${p.company.name} but could not record it: ${dbError.message}`;
        sent.push(p.company.name);
        break;
      }
      pushes.push(row);
      sent.push(p.company.name);
    }
    results.push({ code: t.code, agent: t.agent, status: error ? "error" : "sent", sent, waiting, error });
  }
  return results;
}

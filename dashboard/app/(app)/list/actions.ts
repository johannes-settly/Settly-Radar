"use server";

import { updateTag } from "next/cache";
import { currentAdmin } from "@/lib/auth";
import { repEmail } from "@/lib/amplemarket";
import { getAll } from "@/lib/amplemarket-sync";
import type { QueueItem } from "@/lib/backfill";
import { RADAR_TAG, supabaseClient } from "@/lib/db";
import { AmplemarketError, appendPush, config, createLeadList, findPeopleFor, leadsFor } from "@/lib/push";
import type { RadarRow } from "@/lib/radar";
import { loadPlan, today } from "./plan";

export type PushResult = { ok: true; listName: string; sent: number; leads: number; noPeople: number } | { ok: false; error: string };
export type Done = { ok: true } | { ok: false; error: string };

const SKIP_DAYS = 30;
const NOT_ADMIN = "Sign in as a Radar admin first.";

const asRow = (i: QueueItem, rank: number): RadarRow =>
  ({
    key: i.id,
    rank,
    name: i.name,
    domain: i.domain,
    fit: i.fit ?? 0,
    timing: 0,
    signals: [{ label: i.why, url: null }],
  }) as unknown as RadarRow;

export async function pushCompanies(owner: string, ids: string[]): Promise<PushResult> {
  if (!(await currentAdmin())) return { ok: false, error: NOT_ADMIN };
  const cfg = config();
  if (!cfg.apiKey) return { ok: false, error: "AMPLEMARKET_API_KEY is missing from .env." };
  const { plan, reps } = await loadPlan(today());
  if (!plan) return { ok: false, error: "No Radar run loaded yet." };
  const rep = plan.reps.find((r) => r.owner === owner);
  if (!rep) return { ok: false, error: `${owner} is not an active rep.` };
  const queue = new Map(plan.queue.map((i) => [i.id, i]));
  const wanted = [...new Set(ids)];
  const picked = wanted.map((id) => queue.get(id)).filter((i): i is QueueItem => Boolean(i));
  if (!wanted.length) return { ok: false, error: "Select at least one company." };
  if (picked.length < wanted.length) return { ok: false, error: "Some companies left the queue since the page loaded. Reload and try again." };
  if (picked.length > rep.room) return { ok: false, error: `${owner} has room for ${rep.room} more this week; ${picked.length} selected.` };

  const listName = `Radar · week of ${plan.weekOf} · ${owner} · ${picked.length} companies`;
  try {
    const users = await getAll<{ email: string; name: string }>(cfg.apiKey, "/users", "users");
    const listOwner = reps.rows.find((r) => r.name === owner)?.amplemarket_email ?? repEmail(owner, users) ?? cfg.owner;
    if (!listOwner) return { ok: false, error: `No Amplemarket user found for ${owner}. Add their Amplemarket email under Reps.` };
    const rows = picked.map((i, n) => asRow(i, n + 1));
    const people = await findPeopleFor(rows, cfg.perCompany);
    const leads = leadsFor(rows, people, plan.weekOf);
    if (!leads.length) return { ok: false, error: "Amplemarket found no HR or recruitment people in the Netherlands for these companies." };
    const list = await createLeadList(listName, listOwner, leads);
    const id = String(list?.id ?? list?.lead_list?.id ?? "");
    if (!id) return { ok: false, error: "Amplemarket accepted the request but returned no list id." };
    const sent = picked.filter((i) => people.get(i.id)?.length);
    const at = new Date().toISOString();
    await appendPush({ at, week_of: plan.weekOf, list_id: id, list_name: listName, owner, people_per_company: cfg.perCompany, companies: sent.map((i) => ({ key: i.id, name: i.name, domain: i.domain })) });
    const { error } = await supabaseClient()
      .from("pushes")
      .upsert(
        sent.map((i) => ({ company_id: i.id, pushed_at: at, week_of: plan.weekOf, owner, list_name: listName, amplemarket_list_id: id, channel: "lead_list", type: i.lane === "signal" ? "signal" : "backfill" })),
        { onConflict: "company_id,amplemarket_list_id", ignoreDuplicates: true },
      );
    if (error) return { ok: false, error: `Lead list ${id} was created, but saving the push failed: ${error.message}` };
    updateTag(RADAR_TAG);
    return { ok: true, listName, sent: sent.length, leads: leads.length, noPeople: picked.length - sent.length };
  } catch (e) {
    if (e instanceof AmplemarketError) return { ok: false, error: e.message };
    return { ok: false, error: e instanceof Error ? e.message : "Could not reach Amplemarket." };
  }
}

export async function skipCompany(id: string): Promise<Done> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, error: NOT_ADMIN };
  const until = new Date(Date.now() + SKIP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const { error } = await supabaseClient()
    .from("exclusions")
    .upsert({ company_id: id, reason: "manual", detail: `Skipped on the Monday list by ${admin}`, source: "monday_list", until }, { onConflict: "company_id,reason" });
  if (error) return { ok: false, error: error.message };
  updateTag(RADAR_TAG);
  return { ok: true };
}

export async function saveRep(input: { name: string; weekly_target: number; active: boolean; amplemarket_email?: string | null }): Promise<Done> {
  if (!(await currentAdmin())) return { ok: false, error: NOT_ADMIN };
  const first = input.name.trim().split(/\s+/)[0] ?? "";
  if (!/^\p{L}[\p{L}'-]{0,39}$/u.test(first)) return { ok: false, error: "Use the rep's first name, as it appears as owner in HubSpot." };
  const target = Math.round(Number(input.weekly_target));
  if (!Number.isFinite(target) || target < 0 || target > 500) return { ok: false, error: "Weekly target must be between 0 and 500." };
  const email = input.amplemarket_email?.trim().toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "That Amplemarket email does not look right." };
  const row = {
    name: first[0].toUpperCase() + first.slice(1),
    weekly_target: target,
    active: input.active,
    updated_at: new Date().toISOString(),
    ...(input.amplemarket_email !== undefined ? { amplemarket_email: email } : {}),
  };
  const { error } = await supabaseClient().from("reps").upsert(row, { onConflict: "name" });
  if (error) return { ok: false, error: error.message };
  updateTag(RADAR_TAG);
  return { ok: true };
}

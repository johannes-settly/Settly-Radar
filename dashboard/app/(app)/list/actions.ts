"use server";

import { currentAdmin } from "@/lib/auth";
import { updateTag } from "next/cache";
import { repEmail } from "@/lib/amplemarket";
import { getAll } from "@/lib/amplemarket-sync";
import type { PlanItem } from "@/lib/backfill";
import { RADAR_TAG, supabaseClient } from "@/lib/db";
import { AmplemarketError, appendPush, config, createLeadList, findPeopleFor, leadsFor } from "@/lib/push";
import type { RadarRow } from "@/lib/radar";
import { REPS } from "@/lib/transform";
import { loadPlan, today } from "./plan";

export type PushPreview = { ok: true; owner: string; listName: string; companies: number; signal: number; backfill: number; perCompany: number } | { ok: false; error: string };
export type PushResult = { ok: true; listName: string; sent: number; leads: number; noPeople: number } | { ok: false; error: string };

const asRow = (i: PlanItem, rank: number): RadarRow =>
  ({
    key: i.id,
    rank,
    name: i.name,
    domain: i.domain,
    fit: i.fit ?? 0,
    timing: 0,
    signals: [{ label: i.why, url: null }],
  }) as unknown as RadarRow;

async function prepare(owner: string) {
  if (!(REPS as readonly string[]).includes(owner)) return { error: `Unknown rep: ${owner}.` } as const;
  const cfg = config();
  if (!cfg.apiKey) return { error: "AMPLEMARKET_API_KEY is missing from .env." } as const;
  const { plan } = await loadPlan(today());
  const rep = plan?.reps.find((r) => r.owner === owner);
  if (!plan || !rep) return { error: "No Radar run loaded yet." } as const;
  if (!rep.toPush.length) return { error: `Nothing left to push for ${owner} this week.` } as const;
  const listName = `Radar · week of ${plan.weekOf} · ${owner} · ${rep.toPush.length} companies`;
  return { cfg, plan, rep, listName } as const;
}

export async function previewPush(owner: string): Promise<PushPreview> {
  if (!(await currentAdmin())) return { ok: false, error: "Sign in as a Radar admin first." };
  const p = await prepare(owner);
  if ("error" in p) return { ok: false, error: p.error! };
  const n = (lane: string) => p.rep.toPush.filter((i) => i.lane === lane).length;
  return { ok: true, owner, listName: p.listName, companies: p.rep.toPush.length, signal: n("signal"), backfill: n("backfill"), perCompany: p.cfg.perCompany };
}

export async function pushRep(owner: string): Promise<PushResult> {
  if (!(await currentAdmin())) return { ok: false, error: "Sign in as a Radar admin first." };
  const p = await prepare(owner);
  if ("error" in p) return { ok: false, error: p.error! };
  const { cfg, plan, rep, listName } = p;
  try {
    const users = await getAll<{ email: string; name: string }>(cfg.apiKey, "/users", "users");
    const listOwner = repEmail(owner, users) ?? cfg.owner;
    if (!listOwner) return { ok: false, error: `No Amplemarket user found for ${owner}, and AMPLEMARKET_OWNER_EMAIL is not set.` };
    const rows = rep.toPush.map((i, n) => asRow(i, n + 1));
    const people = await findPeopleFor(rows, cfg.perCompany);
    const leads = leadsFor(rows, people, plan.weekOf);
    if (!leads.length) return { ok: false, error: "Amplemarket found no HR or recruitment people in the Netherlands for these companies." };
    const list = await createLeadList(listName, listOwner, leads);
    const id = String(list?.id ?? list?.lead_list?.id ?? "");
    if (!id) return { ok: false, error: "Amplemarket accepted the request but returned no list id." };
    const sent = rep.toPush.filter((i) => people.get(i.id)?.length);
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
    return { ok: true, listName, sent: sent.length, leads: leads.length, noPeople: rep.toPush.length - sent.length };
  } catch (e) {
    if (e instanceof AmplemarketError) return { ok: false, error: e.message };
    return { ok: false, error: e instanceof Error ? e.message : "Could not reach Amplemarket." };
  }
}

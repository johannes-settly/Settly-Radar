import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPlan, weekStart } from "./backfill.ts";
import type { Target } from "./targets.ts";
import type { CompanyRow, Tables } from "./types.ts";

const asOf = "2026-12-04";

const company = (id: string, o: Partial<CompanyRow> = {}): CompanyRow => ({
  id, name: id, domain: `${id}.nl`, kvk_number: null, linkedin_url: null, city: null, province: null, industry: null, employees: 100,
  origins: ["ind"], ind_sponsor: true, hubspot_id: null, hubspot_stage: null, hubspot_owner: null, hubspot_last_contacted: null,
  deal_amount: null, cooldown_until: null, fit: 55, fit_parts: [], base_status: "in", ...o,
});

const target = (id: string, o: Partial<Target> = {}): Target => ({
  id, rank: 0, name: id, domain: `${id}.nl`, city: null, employees: null, fit: null, timing: null, priority: null, score: 0,
  source: "none", state: "backlog", owner: null, suggested: false, duoOnly: false, pushedAt: null, latest: null, signals: [], ...o,
});

const signal = (code: string) => ({ code, name: code, label: code, grp: "hiring" as const, source: "radar" as const, date: asOf, age: 0, weight: 0.5, url: null });

const tables = (o: Partial<Tables> = {}): Tables =>
  ({ companies: [], signal_types: [], runs: [], run_rows: [], signals: [], pushes: [], exclusions: [], signal_runs: [], amplemarket_sequences: [], duo_runs: [], ...o }) as Tables;

test("weekStart returns the Monday of the week", () => {
  assert.equal(weekStart("2026-12-04"), "2026-11-30");
  assert.equal(weekStart("2026-11-30"), "2026-11-30");
  assert.equal(weekStart("2026-12-06"), "2026-11-30");
});

test("each rep gets 100: Duo sequences this week count, then signal picks, then backfill by fit", () => {
  const companies = [company("duo1"), company("sig1"), company("sig2"), ...Array.from({ length: 300 }, (_, i) => company(`b${String(i).padStart(3, "0")}`, { fit: 80 - (i % 3) * 25 }))];
  const t = tables({
    companies,
    amplemarket_sequences: [
      { id: "s1", origin: "duo", company_id: "duo1", company_name: "duo1", reason: null, kind: "duo_news", sequence_name: null, owner: "Paul", status: "active", url: null, created_at: "2026-12-01T09:00:00Z", updated_at: "2026-12-01T09:00:00Z", synced_at: "2026-12-04T09:00:00Z" },
      { id: "s0", origin: "duo", company_id: "b001", company_name: "b001", reason: null, kind: "duo_news", sequence_name: null, owner: "Paul", status: "active", url: null, created_at: "2026-11-20T09:00:00Z", updated_at: "2026-11-20T09:00:00Z", synced_at: "2026-12-04T09:00:00Z" },
    ],
  });
  const targets = [
    target("duo1", { source: "duo", state: "in_sequence", owner: "Paul" }),
    target("sig1", { source: "radar", state: "ready", owner: "Paul", score: 0.6, signals: [signal("S01")] }),
    target("sig2", { source: "radar", state: "ready", owner: "Mahshad", score: 0.5, signals: [signal("S01")] }),
    ...companies.slice(3).map((c) => target(c.id)),
  ];
  const plan = buildPlan(t, targets, asOf);
  assert.equal(plan.weekOf, "2026-11-30");
  const paul = plan.reps.find((r) => r.owner === "Paul")!;
  const mahshad = plan.reps.find((r) => r.owner === "Mahshad")!;
  assert.equal(paul.items.length, 100);
  assert.equal(mahshad.items.length, 100);
  assert.deepEqual(paul.counts, { duo: 1, signal: 1, backfill: 98 });
  assert.deepEqual(mahshad.counts, { duo: 0, signal: 1, backfill: 99 });
  assert.equal(paul.gap, 0);
  const backfill = [...paul.items, ...mahshad.items].filter((i) => i.lane === "backfill");
  assert.ok(backfill.every((i) => i.fit! >= 55), "best fit first: no fit-30 companies needed while 200 fit-55+ exist");
  assert.equal(new Set([...paul.items, ...mahshad.items].map((i) => i.id)).size, 200, "no company twice");
  assert.ok(!backfill.some((i) => i.id === "b001"), "a company with a Duo sequence is never backfilled");
});

test("backfill skips customers, no-domain, excluded, cooling-down and recently pushed companies", () => {
  const companies = [
    company("ok"),
    company("cust", { base_status: "customer_or_deal" }),
    company("nodomain", { base_status: "no_domain", domain: null }),
    company("excl"),
    company("cool", { cooldown_until: "2027-01-01" }),
    company("pushed"),
    company("custstage", { hubspot_stage: "customer" }),
  ];
  const t = tables({
    companies,
    exclusions: [{ id: 1, company_id: "excl", domain: null, reason: "manual", detail: null, source: "x", added_at: "2026-11-01T00:00:00Z", until: null }],
  });
  const targets = companies.map((c) => target(c.id, c.id === "pushed" ? { pushedAt: "2026-11-01T00:00:00Z" } : {}));
  const plan = buildPlan(t, targets, asOf, { target: 5 });
  const ids = plan.reps.flatMap((r) => r.items.map((i) => i.id));
  assert.deepEqual(ids, ["ok"]);
  assert.equal(plan.reps.reduce((n, r) => n + r.gap, 0), 9);
});

test("weekly cap per signal type limits signal picks across both reps", () => {
  const t = tables({ signal_types: [{ code: "S01", kind: "hiring", name: "Hiring", grp: "hiring", tool: "x", frequency: null, strength: 0.5, half_life_days: 30, persona: null, live: true, weekly_cap: 2 }] });
  const targets = ["a", "b", "c"].map((id, i) => target(id, { source: "radar", state: "ready", owner: "Paul", score: 0.9 - i / 10, signals: [signal("S01")] }));
  const plan = buildPlan(t, targets, asOf, { target: 10 });
  const picked = plan.reps.flatMap((r) => r.items.filter((i) => i.lane === "signal").map((i) => i.id));
  assert.deepEqual(picked, ["a", "b"]);
  assert.equal(plan.capped, 1);
});

test("suggested owners are balanced; a HubSpot owner keeps the company", () => {
  const targets = [
    target("hs1", { source: "radar", state: "ready", owner: "Paul", suggested: false, score: 0.9 }),
    target("hs2", { source: "radar", state: "ready", owner: "Paul", suggested: false, score: 0.8 }),
    target("rr1", { source: "radar", state: "ready", owner: "Paul", suggested: true, score: 0.7 }),
  ];
  const plan = buildPlan(tables(), targets, asOf, { target: 2 });
  const of = (o: string) => plan.reps.find((r) => r.owner === o)!.items.map((i) => i.id);
  assert.deepEqual(of("Paul"), ["hs1", "hs2"]);
  assert.deepEqual(of("Mahshad"), ["rr1"]);
});

test("companies pushed this week count toward the 100 and are not planned again", () => {
  const companies = Array.from({ length: 10 }, (_, i) => company(`c${i}`));
  const t = tables({
    companies,
    pushes: [0, 1, 2].map((i) => ({ id: i, company_id: `c${i}`, run_id: null, pushed_at: "2026-12-01T10:00:00Z", week_of: "2026-11-30", owner: "Paul", list_name: "x", amplemarket_list_id: "L1", channel: "lead_list" as const, type: "backfill" as const })),
  });
  const targets = companies.map((c, i) => target(c.id, i < 3 ? { pushedAt: "2026-12-01T10:00:00Z" } : {}));
  const plan = buildPlan(t, targets, asOf, { target: 5 });
  const paul = plan.reps.find((r) => r.owner === "Paul")!;
  assert.equal(paul.items.filter((i) => i.pushed).length, 3);
  assert.equal(paul.items.length, 5);
  assert.equal(paul.toPush.length, 2);
});

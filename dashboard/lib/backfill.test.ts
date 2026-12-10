import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPlan, duoReserve, weekStart } from "./backfill.ts";
import type { Target } from "./targets.ts";
import type { AmplemarketSequenceRow, CompanyRow, PushRecordRow, Tables } from "./types.ts";

const monday = "2026-12-07";
const wednesday = "2026-12-09";

const company = (id: string, o: Partial<CompanyRow> = {}): CompanyRow => ({
  id, name: id, domain: `${id}.nl`, kvk_number: null, linkedin_url: null, city: null, province: null, industry: null, employees: 100,
  origins: ["ind"], ind_sponsor: true, hubspot_id: null, hubspot_stage: null, hubspot_owner: null, hubspot_last_contacted: null,
  deal_amount: null, cooldown_until: null, fit: 55, fit_parts: [], base_status: "in", ...o,
});

const target = (id: string, o: Partial<Target> = {}): Target => ({
  id, rank: 0, name: id, domain: `${id}.nl`, city: null, employees: null, fit: null, timing: null, priority: null, score: 0,
  source: "none", state: "backlog", owner: null, suggested: false, duoOnly: false, pushedAt: null, latest: null, signals: [], ...o,
});

const signal = (code: string) => ({ code, name: code, label: code, grp: "hiring" as const, source: "radar" as const, date: monday, age: 0, weight: 0.5, url: null });

const duo = (id: string, owner: string, created: string, company_id: string | null = id): AmplemarketSequenceRow => ({
  id, origin: "duo", company_id, company_name: id, reason: `Duo ${id}`, kind: "duo_news", sequence_name: null, owner, status: "active", url: null, created_at: `${created}T09:00:00Z`, updated_at: `${created}T09:00:00Z`, synced_at: `${created}T10:00:00Z`,
});

const push = (company_id: string, owner: string | null, at = `${monday}T10:00:00Z`): PushRecordRow => ({
  id: 0, company_id, run_id: null, pushed_at: at, week_of: weekStart(at.slice(0, 10)), owner, list_name: "x", amplemarket_list_id: "L1", channel: "lead_list", type: "backfill",
});

const tables = (o: Partial<Tables> = {}): Tables =>
  ({ companies: [], signal_types: [], runs: [], run_rows: [], signals: [], pushes: [], exclusions: [], signal_runs: [], amplemarket_sequences: [], duo_runs: [], ...o }) as Tables;

const backlog = (n: number, prefix = "b") => Array.from({ length: n }, (_, i) => company(`${prefix}${String(i).padStart(3, "0")}`, { fit: 90 - i }));
const rep = (plan: ReturnType<typeof buildPlan>, name: string) => plan.reps.find((r) => r.owner === name)!;

test("weekStart returns the Monday of the week", () => {
  assert.equal(weekStart("2026-12-04"), "2026-11-30");
  assert.equal(weekStart("2026-11-30"), "2026-11-30");
  assert.equal(weekStart("2026-12-06"), "2026-11-30");
});

test("pushes and Duo sequences started this week are the rep's pipeline; room is target minus pipeline", () => {
  const companies = backlog(20);
  const t = tables({
    companies,
    pushes: [push("b000", "Paul"), push("b001", "Paul"), push("b002", "Mahshad", "2026-12-01T10:00:00Z")],
    amplemarket_sequences: [duo("b003", "Paul", "2026-12-08"), duo("b004", "Mahshad", "2026-12-08"), duo("x", "Paul", "2026-12-08", null)],
  });
  const plan = buildPlan(t, companies.map((c) => target(c.id)), wednesday, { reps: [{ name: "Paul", target: 10 }, { name: "Mahshad", target: 10 }] });
  assert.deepEqual(rep(plan, "Paul").pipeline.map((i) => i.id), ["b000", "b001", "b003"]);
  assert.deepEqual(rep(plan, "Paul").counts, { pushed: 2, duo: 1 });
  assert.equal(rep(plan, "Paul").room, 7);
  assert.deepEqual(rep(plan, "Mahshad").pipeline.map((i) => i.id), ["b004"], "last week's push is not this week's pipeline");
  assert.equal(rep(plan, "Mahshad").room, 9);
});

test("duoReserve expects the rep's 4-week Duo average, spread over the workdays left", () => {
  const seqs = [
    ...Array.from({ length: 8 }, (_, i) => duo(`a${i}`, "Paul", "2026-11-10")),
    ...Array.from({ length: 12 }, (_, i) => duo(`c${i}`, "Paul", "2026-11-24")),
    ...Array.from({ length: 30 }, (_, i) => duo(`old${i}`, "Paul", "2026-10-01")),
    duo("this", "Paul", "2026-12-07"),
  ];
  assert.deepEqual(duoReserve(seqs, "Paul", monday), { avg: 5, reserve: 5 });
  assert.deepEqual(duoReserve(seqs, "Paul", wednesday), { avg: 5, reserve: 3 });
  assert.deepEqual(duoReserve(seqs, "Paul", "2026-12-12"), { avg: 5, reserve: 0 });
  assert.deepEqual(duoReserve(seqs, "Mahshad", monday), { avg: 0, reserve: 0 });
});

test("recommended push = room minus the Duo reserve, never below zero", () => {
  const companies = backlog(50);
  const t = tables({ companies, amplemarket_sequences: Array.from({ length: 20 }, (_, i) => duo(`d${i}`, "Paul", "2026-11-17")) });
  const plan = buildPlan(t, companies.map((c) => target(c.id)), monday, { reps: [{ name: "Paul", target: 12 }, { name: "Mahshad", target: 3 }] });
  assert.equal(rep(plan, "Paul").duoReserve, 5);
  assert.equal(rep(plan, "Paul").recommended, 7);
  assert.equal(rep(plan, "Mahshad").recommended, 3);
  const tight = buildPlan(t, companies.map((c) => target(c.id)), monday, { reps: [{ name: "Paul", target: 4 }] });
  assert.equal(rep(tight, "Paul").recommended, 0);
});

test("queue ranks signal picks by score, then backfill by fit, each company once", () => {
  const companies = [company("sig1"), company("sig2"), company("seq"), ...backlog(5)];
  const t = tables({ companies, amplemarket_sequences: [duo("seq", "Paul", "2026-11-20")] });
  const targets = [
    target("sig1", { source: "radar", state: "ready", owner: "Paul", score: 0.4, signals: [signal("S01")] }),
    target("sig2", { source: "radar", state: "ready", owner: "Paul", score: 0.7, signals: [signal("S02")] }),
    target("seq"),
    ...backlog(5).map((c) => target(c.id)),
  ];
  const plan = buildPlan(t, targets, monday);
  assert.deepEqual(plan.queue.map((i) => i.id), ["sig2", "sig1", "b000", "b001", "b002", "b003", "b004"]);
  assert.deepEqual(plan.queue.map((i) => i.lane), ["signal", "signal", "backfill", "backfill", "backfill", "backfill", "backfill"]);
});

test("draft pre-selects the top of the queue up to each rep's recommendation; a HubSpot owner keeps the company", () => {
  const targets = [
    target("hs1", { source: "radar", state: "ready", owner: "Paul", score: 0.9 }),
    target("hs2", { source: "radar", state: "ready", owner: "Paul", score: 0.8 }),
    target("hs3", { source: "radar", state: "ready", owner: "Paul", score: 0.75 }),
    target("rr1", { source: "radar", state: "ready", owner: "Paul", suggested: true, score: 0.7 }),
    target("rr2", { source: "radar", state: "ready", owner: "Mahshad", suggested: true, score: 0.6 }),
  ];
  const plan = buildPlan(tables(), targets, monday, { reps: [{ name: "Paul", target: 2 }, { name: "Mahshad", target: 2 }] });
  assert.deepEqual(rep(plan, "Paul").draft.map((i) => i.id), ["hs1", "hs2"]);
  assert.deepEqual(rep(plan, "Mahshad").draft.map((i) => i.id), ["rr1", "rr2"]);
  const hs3 = plan.queue.find((i) => i.id === "hs3")!;
  assert.equal(hs3.owner, "Paul", "stays with its HubSpot owner, just not pre-selected");
  assert.equal(hs3.draft, false);
  assert.equal(hs3.account, "Paul", "HubSpot owner is shown so nobody pushes a colleague's account");
  assert.equal(plan.queue.find((i) => i.id === "rr1")!.account, null);
});

test("queue leaves out customers, no-domain, excluded, skipped, cooling-down and recently pushed companies", () => {
  const companies = [
    company("ok"),
    company("cust", { base_status: "customer_or_deal" }),
    company("nodomain", { base_status: "no_domain", domain: null }),
    company("excl"),
    company("skipped"),
    company("skipdone"),
    company("cool", { cooldown_until: "2027-01-01" }),
    company("pushed"),
    company("custstage", { hubspot_stage: "customer" }),
    company("sigskip"),
  ];
  const excl = (id: number, company_id: string, until: string | null) => ({ id, company_id, domain: null, reason: "manual" as const, detail: null, source: "x", added_at: "2026-11-01T00:00:00Z", until });
  const t = tables({ companies, exclusions: [excl(1, "excl", null), excl(2, "skipped", "2027-01-05"), excl(3, "skipdone", "2026-12-01"), excl(4, "sigskip", "2027-01-05")] });
  const targets = companies.map((c) =>
    c.id === "pushed" ? target(c.id, { pushedAt: "2026-11-01T00:00:00Z" }) : c.id === "sigskip" ? target(c.id, { source: "radar", state: "ready", score: 0.9 }) : target(c.id),
  );
  const plan = buildPlan(t, targets, monday);
  assert.deepEqual(plan.queue.map((i) => i.id).sort(), ["ok", "skipdone"]);
});

test("weekly cap per signal type keeps capped picks out of the draft but in the queue", () => {
  const t = tables({ signal_types: [{ code: "S01", kind: "hiring", name: "Hiring", grp: "hiring", tool: "x", frequency: null, strength: 0.5, half_life_days: 30, persona: null, live: true, weekly_cap: 2 }] });
  const targets = [
    ...["a", "b", "c"].map((id, i) => target(id, { source: "radar", state: "ready", owner: "Paul", score: 0.9 - i / 10, signals: [signal("S01")] })),
    target("z", { source: "radar", state: "ready", owner: "Paul", score: 0.1, signals: [signal("S02")] }),
  ];
  const plan = buildPlan(t, targets, monday, { reps: [{ name: "Paul", target: 10 }, { name: "Mahshad", target: 10 }] });
  assert.deepEqual(plan.reps.flatMap((r) => r.draft.map((i) => i.id)), ["a", "b", "z"]);
  assert.deepEqual(plan.queue.map((i) => [i.id, i.capped]), [["a", false], ["b", false], ["z", false], ["c", true]], "held-back picks go to the end");
  assert.equal(plan.capped, 1);
});

test("a push without an owner counts for the company's Radar owner", () => {
  const companies = backlog(3);
  const t = tables({ companies, pushes: [push("b000", null)] });
  const plan = buildPlan(t, [target("b000", { owner: "Mahshad", pushedAt: `${monday}T10:00:00Z` }), target("b001"), target("b002")], monday);
  assert.deepEqual(rep(plan, "Mahshad").pipeline.map((i) => i.id), ["b000"]);
});

test("a company handed to a Duo agent is not pipeline until the rep starts the sequence", () => {
  const companies = backlog(3);
  const t = tables({ companies, pushes: [{ ...push("b000", null), channel: "duo" }] });
  const plan = buildPlan(t, [target("b000", { owner: "Paul" }), target("b001"), target("b002")], monday);
  assert.deepEqual(rep(plan, "Paul").pipeline, []);
  assert.ok(!plan.queue.some((i) => i.id === "b000"), "still not offered again while Duo has it");
});

test("the draft alternates from the top, even when one rep has more room", () => {
  const companies = backlog(10);
  const plan = buildPlan(tables({ companies }), companies.map((c) => target(c.id)), monday, { reps: [{ name: "Paul", target: 6 }, { name: "Mahshad", target: 10 }] });
  const top = plan.queue.slice(0, 4).map((i) => i.owner);
  assert.equal(top.filter((o) => o === "Paul").length, 2, `top 4 split evenly, got ${top}`);
});

test("reps come from the options, with their own targets", () => {
  const companies = backlog(30);
  const plan = buildPlan(tables({ companies }), companies.map((c) => target(c.id)), monday, { reps: [{ name: "Paul", target: 5 }, { name: "Sam", target: 3 }] });
  assert.deepEqual(plan.reps.map((r) => [r.owner, r.target, r.draft.length]), [["Paul", 5, 5], ["Sam", 3, 3]]);
});

test("items keep pipeline plus draft for the overview radar", () => {
  const companies = backlog(10);
  const t = tables({ companies, pushes: [push("b009", "Paul")] });
  const plan = buildPlan(t, companies.map((c) => target(c.id, c.id === "b009" ? { pushedAt: `${monday}T10:00:00Z` } : {})), monday, { reps: [{ name: "Paul", target: 3 }] });
  assert.deepEqual(rep(plan, "Paul").items.map((i) => [i.id, i.pushed]), [["b009", true], ["b000", false], ["b001", false]]);
});

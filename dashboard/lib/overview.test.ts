import assert from "node:assert/strict";
import { test } from "node:test";
import type { Plan, PlanItem } from "./backfill.ts";
import { buildRadar, sectorOf, signalsByWeek, weekFlow } from "./overview.ts";
import type { Target, TargetSignal } from "./targets.ts";
import type { CompanyRow, SignalTypeRow, Tables } from "./types.ts";

const asOf = "2026-12-04";

const type = (code: string, grp: SignalTypeRow["grp"], live = true): SignalTypeRow => ({
  code, kind: code.toLowerCase(), name: code, grp, tool: "x", frequency: null, strength: 0.5, half_life_days: 30, persona: null, live, weekly_cap: null,
});
const TYPES = [type("S01", "sponsor"), type("S03", "hiring"), type("S05", "growth", false), type("R01", "reengage"), type("D03", "intent"), type("X01", "rule")];

const company = (id: string, o: Partial<CompanyRow> = {}): CompanyRow => ({
  id, name: id, domain: `${id}.nl`, kvk_number: null, linkedin_url: null, city: null, province: null, industry: null, employees: 100,
  origins: ["ind"], ind_sponsor: true, hubspot_id: null, hubspot_stage: null, hubspot_owner: null, hubspot_last_contacted: null,
  deal_amount: null, cooldown_until: null, fit: 55, fit_parts: [], base_status: "in", ...o,
});

const sig = (code: string, o: Partial<TargetSignal> = {}): TargetSignal => {
  const t = TYPES.find((x) => x.code === code)!;
  return { code, name: code, label: `${code} label`, grp: t.grp, source: "radar", date: asOf, age: 2, weight: 0.5, url: null, ...o };
};

const target = (id: string, o: Partial<Target> = {}): Target => ({
  id, rank: 0, name: id, domain: `${id}.nl`, city: null, employees: null, fit: null, timing: null, priority: null, score: 0,
  source: "none", state: "backlog", owner: null, suggested: false, duoOnly: false, pushedAt: null, latest: null, signals: [], ...o,
});

const item = (id: string, lane: PlanItem["lane"], owner = "Paul", pushed = false): PlanItem => ({ id, name: id, domain: null, lane, owner, score: 0.5, fit: 55, why: "", code: null, pushed });

const plan = (items: PlanItem[]): Plan => ({
  weekOf: "2026-11-30",
  target: 100,
  capped: 0,
  reps: ["Paul", "Mahshad"].map((owner) => {
    const list = items.filter((i) => i.owner === owner);
    return { owner, items: list, counts: { duo: 0, signal: 0, backfill: 0 }, gap: 0, toPush: list };
  }),
});

const tables = (o: Partial<Tables> = {}): Tables =>
  ({ companies: [], signal_types: TYPES, runs: [], run_rows: [], signals: [], pushes: [], exclusions: [], signal_runs: [], amplemarket_sequences: [], ...o }) as Tables;

test("sectorOf maps live groups to four sectors and Duo signals to duo", () => {
  assert.equal(sectorOf({ grp: "sponsor" }), "sponsor");
  assert.equal(sectorOf({ grp: "hiring" }), "hiring");
  assert.equal(sectorOf({ grp: "reengage" }), "reengage");
  assert.equal(sectorOf({ grp: "growth", source: "amplemarket" }), "duo");
  assert.equal(sectorOf({ grp: "hiring", source: "amplemarket" }), "duo");
  assert.equal(sectorOf({ grp: "rule" }), null);
});

test("rings: plan with signal is this week, ready is ready, signal but not ready is warming", () => {
  const targets = [
    target("wk", { state: "ready", score: 0.7, signals: [sig("S01")] }),
    target("bf"),
    target("rd", { state: "ready", score: 0.6, signals: [sig("S03")] }),
    target("wm", { state: "no_signal", signals: [sig("S03", { age: 20 })] }),
    target("dead", { state: "no_signal", signals: [sig("S05")] }),
    target("rule", { state: "no_signal", signals: [sig("X01")] }),
  ];
  const r = buildRadar(tables({ companies: targets.map((x) => company(x.id)) }), targets, plan([item("wk", "signal"), item("bf", "backfill", "Mahshad")]), asOf);
  const ring = Object.fromEntries(r.dots.map((d) => [d.id, d.ring]));
  assert.deepEqual(ring, { wk: "week", rd: "ready", wm: "warming" }, "non-live (S05) and rule-only signals stay off the radar");
  assert.equal(r.backfill, 1, "backfill without a signal is counted, not plotted");
  assert.deepEqual(r.counts, { week: 1, ready: 1, warming: 1, approaching: 0 });
  assert.equal(r.dots.find((d) => d.id === "wk")!.owner, "Paul");
  assert.equal(r.dots.find((d) => d.id === "wm")!.fresh, false);
  assert.equal(r.dots.find((d) => d.id === "rd")!.fresh, true);
});

test("approaching: re-engage due within 28 days and unsequenced Duo-only companies", () => {
  const targets = [
    target("due", { state: "cooldown" }),
    target("later", { state: "cooldown" }),
    target("duo", { duoOnly: true, source: "duo", signals: [sig("D03", { source: "amplemarket" })], state: "backlog" }),
    target("duoseq", { duoOnly: true, state: "in_sequence" }),
  ];
  const t = tables({
    companies: [company("due", { cooldown_until: "2026-12-20" }), company("later", { cooldown_until: "2027-03-01" }), company("duo"), company("duoseq")],
    amplemarket_sequences: [{ id: "s", origin: "duo", company_id: "duoseq", company_name: "duoseq", reason: null, kind: null, sequence_name: null, owner: "Paul", status: "active", url: null, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z", synced_at: "2026-12-04T00:00:00Z" }],
  });
  const r = buildRadar(t, targets, plan([]), asOf);
  const by = Object.fromEntries(r.dots.map((d) => [d.id, [d.ring, d.sector]]));
  assert.deepEqual(by.due, ["approaching", "reengage"]);
  assert.equal(by.later, undefined);
  assert.deepEqual(by.duo, ["warming", "duo"], "a Duo-only company with a live Duo signal is warming");
  assert.equal(by.duoseq, undefined);
});

test("signalsByWeek counts live signals per sector this week and last week", () => {
  const s = (kind: string, detected_at: string, source?: "radar" | "amplemarket") => ({ id: 1, company_id: "c", kind, label: "", strength: 0.5, half_life_days: 30, detected_at, source_url: null, source }) as unknown as Tables["signals"][number];
  const t = tables({ signals: [s("s01", "2026-12-01"), s("s01", "2026-12-03"), s("s01", "2026-11-25"), s("d03", "2026-12-02", "amplemarket"), s("s05", "2026-12-02"), s("s03", "2026-11-29")] });
  const w = Object.fromEntries(signalsByWeek(t, asOf).map((x) => [x.sector, [x.now, x.prev]]));
  assert.deepEqual(w, { sponsor: [2, 1], hiring: [0, 1], duo: [1, 0], reengage: [0, 0] });
});

test("weekFlow reports detected, ready, plan, pushed and Duo sequences", () => {
  const s = (company_id: string, detected_at: string) => ({ id: 1, company_id, kind: "s01", label: "", strength: 0.5, half_life_days: 30, detected_at, source_url: null }) as unknown as Tables["signals"][number];
  const t = tables({ signals: [s("a", "2026-12-01"), s("a", "2026-12-02"), s("b", "2026-11-20")] });
  const f = Object.fromEntries(weekFlow(t, [target("a", { state: "ready" }), target("b")], plan([item("a", "signal", "Paul", true), item("b", "backfill")]), asOf).map((x) => [x.key, x.value]));
  assert.deepEqual(f, { detected: 1, ready: 1, plan: 2, pushed: 1, sequenced: 0 });
});

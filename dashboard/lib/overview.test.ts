import assert from "node:assert/strict";
import { test } from "node:test";
import type { Plan, PlanItem } from "./backfill.ts";
import { buildRadar, readyAt, sectorOf, weekPulse } from "./overview.ts";
import type { Target, TargetSignal } from "./targets.ts";
import type { CompanyRow, RunRowRecord, SignalTypeRow, Tables } from "./types.ts";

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
  capped: 0,
  queue: [],
  reps: ["Paul", "Mahshad"].map((owner) => {
    const list = items.filter((i) => i.owner === owner);
    return { owner, target: 100, pipeline: [], counts: { pushed: 0, duo: 0 }, room: 100, duoAvg: 0, duoReserve: 0, recommended: 100, draft: [], items: list };
  }),
});

const tables = (o: Partial<Tables> = {}): Tables =>
  ({ companies: [], signal_types: TYPES, runs: [], run_rows: [], signals: [], pushes: [], exclusions: [], signal_runs: [], amplemarket_sequences: [], duo_runs: [], ...o }) as Tables;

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

test("weekPulse counts live signals per day and per type, against the same days last week", () => {
  const s = (kind: string, detected_at: string, company_id = "c", source?: "radar" | "amplemarket") => ({ id: 1, company_id, kind, label: "", strength: 0.5, half_life_days: 30, detected_at, source_url: null, source }) as unknown as Tables["signals"][number];
  const t = tables({
    signals: [
      s("s01", "2026-12-01", "a"),
      s("s01", "2026-12-03", "b"),
      s("s01", "2026-11-25"),
      s("s01", "2026-11-28"),
      s("d03", "2026-12-02", "a", "amplemarket"),
      s("s05", "2026-12-02"),
      s("s03", "2026-11-24"),
      s("s03", "2026-11-23"),
    ],
  });
  const w = weekPulse(t, asOf);
  assert.equal(w.weekOf, "2026-11-30");
  assert.deepEqual(w.signals, { now: 3, prev: 3 }, "Saturday 28 Nov is past Friday, so it is not in last week's comparison");
  assert.equal(w.companies, 2);
  assert.deepEqual(w.days.map((d) => [d.now, d.prev]), [[0, 1], [1, 1], [1, 1], [1, 0], [0, 0], [null, 1], [null, 0]]);
  assert.deepEqual(w.types.map((x) => [x.code, x.sector, x.now, x.prev]), [["S01", "sponsor", 2, 1], ["D03", "duo", 1, 0], ["S03", "hiring", 0, 2]]);
});

test("weekPulse counts companies pushed this week against the same days last week", () => {
  const p = (company_id: string, pushed_at: string) => ({ id: 1, company_id, run_id: 1, pushed_at, week_of: "", owner: "Paul", list_name: null, amplemarket_list_id: null, channel: "lead_list", type: "signal" }) as Tables["pushes"][number];
  const t = tables({ pushes: [p("a", "2026-11-30T09:00:00Z"), p("a", "2026-12-01T09:00:00Z"), p("b", "2026-12-04T10:00:00Z"), p("c", "2026-11-23T09:00:00Z"), p("d", "2026-11-28T09:00:00Z")] });
  assert.deepEqual(weekPulse(t, asOf).pushed, { now: 2, prev: 1 });
});

test("readyAt rebuilds last week's ready count from the run and data known at that date", () => {
  const run = (id: number, week_of: string) => ({ id, week_of, rules: "v1", summary: {}, created_at: `${week_of}T06:00:00Z` });
  const row = (run_id: number, company_id: string, status: RunRowRecord["status"]) => ({ run_id, company_id, lane: "new", status, reason: null, fit: 50, fit_parts: [], timing: 0.5, priority: 0.5, rank: 1, re_rank: null, owner: null, owner_source: null }) as RunRowRecord;
  const t = tables({
    companies: ["a", "b", "c"].map((id) => company(id)),
    runs: [run(1, "2026-11-23"), run(2, "2026-11-30")],
    run_rows: [row(1, "a", "list"), row(1, "b", "list"), row(1, "c", "wait"), row(2, "a", "list")],
    pushes: [{ id: 1, company_id: "b", run_id: 2, pushed_at: "2026-12-01T09:00:00Z", week_of: "2026-11-30", owner: "Paul", list_name: null, amplemarket_list_id: null, channel: "lead_list", type: "signal" }],
  });
  assert.equal(readyAt(t, "2026-11-27"), 2, "b was pushed after last Friday, so it still counted as ready then");
  assert.equal(readyAt(t, asOf), 1);
  assert.equal(readyAt(t, "2026-11-20"), null, "no run yet");
});

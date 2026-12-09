import assert from "node:assert/strict";
import { test } from "node:test";
import { lastSunday, sundayRun } from "./sunday.ts";
import type { DuoRunRow, PushRecordRow, SignalRunRow, SignalTypeRow, Tables } from "./types.ts";

const type = (code: string, kind: string, o: Partial<SignalTypeRow> = {}): SignalTypeRow => ({
  code, kind, name: `${code} name`, grp: "sponsor", tool: "Custom scrape", frequency: null, strength: 0.5, half_life_days: 30, persona: null, live: true, duo_agent: null, ...o,
});
const TYPES = [
  type("S01", "new_sponsor", { duo_agent: "Sponsor agent" }),
  type("S06", "foreign_entrant", { duo_agent: "Entity agent" }),
  type("S03", "hiring", { live: false, duo_agent: "Hiring agent" }),
  type("S16", "pre_sponsor", { duo_agent: "Pre agent" }),
  type("R01", "reengage_due", { duo_agent: "Re-engage" }),
  type("R02", "stalled_deal", { duo_agent: "Re-engage" }),
  type("D01", "duo_news", { tool: "Amplemarket", duo_agent: "News and events" }),
];

const srun = (kind: string, ran_at: string, n: number, o: Partial<SignalRunRow> = {}): SignalRunRow => ({ id: 0, kind, run_id: null, ran_at, input: null, input_date: null, found: n, new: n, status: n ? "ok" : "empty", note: null, ...o });
const push = (company_id: string, list_name: string, pushed_at: string, channel: PushRecordRow["channel"] = "duo"): PushRecordRow => ({ id: 0, company_id, run_id: null, pushed_at, week_of: "", owner: null, list_name, amplemarket_list_id: null, channel, type: "signal" });
const drun = (code: string, agent: string, ran_at: string, status: DuoRunRow["status"], o: Partial<DuoRunRow> = {}): DuoRunRow => ({ id: 0, ran_at, week_of: "", trigger: "cron", code, agent, status, sent: 0, waiting: 0, companies: [], error: null, ...o });
const tables = (o: Partial<Tables>): Tables => ({ companies: [], signal_types: TYPES, runs: [], run_rows: [], signals: [], pushes: [], exclusions: [], signal_runs: [], amplemarket_sequences: [], duo_runs: [], ...o });

test("lastSunday is the most recent Sunday whose 10:00 Amsterdam run has passed", () => {
  assert.equal(lastSunday(new Date("2026-12-09T12:00:00Z")), "2026-12-06");
  assert.equal(lastSunday(new Date("2026-12-06T09:30:00Z")), "2026-12-06");
  assert.equal(lastSunday(new Date("2026-12-06T08:30:00Z")), "2026-11-29");
  assert.equal(lastSunday(new Date("2026-12-05T23:00:00Z")), "2026-11-29");
  assert.equal(lastSunday(new Date("2027-06-06T08:30:00Z")), "2027-06-06");
});

test("sundayRun counts signals caught in the week up to each Sunday, live types only", () => {
  const t = tables({
    signal_runs: [
      srun("new_sponsor", "2026-12-06T09:00:05Z", 4),
      srun("new_sponsor", "2026-12-04T09:00:00Z", 100),
      srun("new_sponsor", "2026-11-29T09:00:00Z", 2),
      srun("hiring", "2026-12-06T09:00:00Z", 500),
      srun("new_sponsor", "2026-11-22T09:00:00Z", 9),
      srun("new_sponsor", "2026-12-06T12:00:00Z", 7),
    ],
  });
  const run = sundayRun(t, new Date("2026-12-06T11:00:00Z"));
  assert.equal(run.sunday, "2026-12-06");
  assert.equal(run.prevSunday, "2026-11-29");
  assert.deepEqual(run.caught, { now: 104, prev: 2 });
  assert.deepEqual(run.rows.find((r) => r.code === "S01")!.caught, { now: 104, prev: 2 });
  assert.equal(run.rows.find((r) => r.code === "S03"), undefined);
});

test("sundayRun counts distinct companies sent to each Duo agent and maps them back to the signal", () => {
  const t = tables({
    pushes: [
      push("a", "Sponsor agent", "2026-12-06T09:00:27Z"),
      push("b", "Sponsor agent", "2026-12-06T09:00:28Z"),
      push("c", "Entity agent", "2026-12-04T14:37:11Z"),
      push("d", "Entity agent", "2026-11-29T09:00:00Z"),
      push("e", "Paul list", "2026-12-07T08:00:00Z", "lead_list"),
      push("f", "Re-engage", "2026-12-06T09:00:30Z"),
    ],
  });
  const run = sundayRun(t, new Date("2026-12-09T12:00:00Z"));
  assert.deepEqual(run.sent, { now: 4, prev: 1 });
  assert.deepEqual(run.rows.find((r) => r.code === "S01")!.sent, { now: 2, prev: 0 });
  assert.deepEqual(run.rows.find((r) => r.code === "S06")!.sent, { now: 1, prev: 1 });
  assert.deepEqual(run.rows.find((r) => r.code === "R01")!.sent, { now: 1, prev: 0 });
  assert.equal(run.rows.find((r) => r.code === "R02"), undefined);
});

test("sundayRun takes each agent's status from the Sunday run record, or says it has none", () => {
  const t = tables({
    duo_runs: [
      drun("S01", "Sponsor agent", "2026-12-06T09:00:31Z", "sent", { sent: 15, waiting: 3 }),
      drun("S06", "Entity agent", "2026-12-06T09:00:31Z", "not_enriched", { waiting: 4 }),
      drun("S16", "Pre agent", "2026-12-06T09:00:31Z", "not_connected"),
      drun("S06", "Entity agent", "2026-11-29T09:00:31Z", "sent", { sent: 2 }),
    ],
  });
  const run = sundayRun(t, new Date("2026-12-09T12:00:00Z"));
  const row = (code: string) => run.rows.find((r) => r.code === code)!;
  assert.equal(row("S01").status, "sent");
  assert.equal(row("S06").status, "not_enriched");
  assert.equal(row("S06").waiting, 4);
  assert.equal(row("S16").status, "not_connected");
  assert.equal(row("R01").status, null);
  assert.equal(run.waiting, 7);
  assert.equal(run.recorded, true);
});

test("sundayRun leaves out Amplemarket's own agents and counts Duo sequences started that week", () => {
  const seq = (created_at: string, origin: "duo" | "manual" = "duo") => ({ id: created_at, origin, company_id: null, company_name: null, reason: null, kind: null, sequence_name: null, owner: null, status: "active", url: null, created_at, updated_at: created_at, synced_at: created_at });
  const t = tables({ amplemarket_sequences: [seq("2026-12-01T10:00:00Z"), seq("2026-12-06T10:00:00Z"), seq("2026-11-25T10:00:00Z"), seq("2026-12-02T10:00:00Z", "manual")] });
  const run = sundayRun(t, new Date("2026-12-09T12:00:00Z"));
  assert.equal(run.rows.find((r) => r.code === "D01"), undefined);
  assert.deepEqual(run.started, { now: 2, prev: 1 });
  assert.equal(run.recorded, false);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { assignOwners, cooldownUntil, exclusionReason, placeOf, signalWeight, transformRun, type RawWeek } from "./transform.ts";

test("placeOf maps English province names to Dutch and keeps the city", () => {
  assert.deepEqual(placeOf("Amsterdam, North Holland, Netherlands"), { city: "Amsterdam", province: "Noord-Holland" });
  assert.deepEqual(placeOf("Utrecht, Netherlands"), { city: "Utrecht", province: "Utrecht" });
  assert.deepEqual(placeOf("Leeuwarden, Frisia, Netherlands"), { city: "Leeuwarden", province: "Friesland" });
  assert.deepEqual(placeOf(null), { city: null, province: null });
});

test("cooldownUntil reads the back-on date from the run reason", () => {
  assert.equal(cooldownUntil("Attempt ended 2026-09-25 without a deal, back on 2026-12-24"), "2026-12-24");
  assert.equal(cooldownUntil("No signal yet"), null);
});

test("exclusionReason maps run reasons to the schema's reasons", () => {
  assert.equal(exclusionReason("Customer"), "customer");
  assert.equal(exclusionReason("On the Amplemarket exclusion list"), "amplemarket_list");
  assert.equal(exclusionReason("Deal in HubSpot (8 - Nurture), not due for a new attempt"), "open_deal");
  assert.equal(exclusionReason("Job ad rules out visa sponsorship"), "no_sponsor");
});

test("assignOwners keeps HubSpot reps and balances the rest by rank", () => {
  const out = assignOwners([
    { id: "a", order: 1, hubspotOwner: null },
    { id: "b", order: 2, hubspotOwner: "Paul Conway" },
    { id: "c", order: 3, hubspotOwner: "Marieke van Iperen" },
    { id: "d", order: 4, hubspotOwner: null },
  ]);
  assert.deepEqual(out.get("b"), { owner: "Paul", source: "hubspot" });
  assert.deepEqual(out.get("a"), { owner: "Mahshad", source: "round_robin" });
  assert.deepEqual(out.get("c"), { owner: "Paul", source: "round_robin" });
  assert.deepEqual(out.get("d"), { owner: "Mahshad", source: "round_robin" });
});

test("signalWeight halves every half-life, matching the pipeline", () => {
  assert.equal(Number(signalWeight(0.6, 30, 2).toFixed(3)), 0.573);
  assert.equal(Number(signalWeight(0.6, 120, 67).toFixed(3)), 0.407);
});

test("signalWeight with an outreach window: full strength inside, zero outside, no decay", () => {
  const w = { start: "2027-01-01", end: "2027-06-01" };
  assert.equal(signalWeight(0.5, 60, 200, { ...w, asOf: "2027-05-31" }), 0.5);
  assert.equal(signalWeight(0.5, 60, 0, { ...w, asOf: "2026-12-31" }), 0);
  assert.equal(signalWeight(0.5, 60, 0, { ...w, asOf: "2027-06-02" }), 0);
  assert.equal(Number(signalWeight(0.6, 30, 2, { start: null, end: null, asOf: "2027-01-01" }).toFixed(3)), 0.573);
});

test("transformRun builds linked rows and rejects unknown signal kinds", () => {
  const base = { key: "12345678", name: "Example B.V.", domain: "example.nl", sources: ["ind"], fit: 80, fit_parts: [], timing: 0.5, priority: 0.4, hubspot: null, employees: 300, industry: null, location: "Delft, South Holland, Netherlands" };
  const week: RawWeek = {
    summary: { week_of: "2026-11-30", rules: "v1" },
    rows: [
      { ...base, rank: 1, status: "list", reason: "", signals: [{ kind: "hiring", label: "3 roles", date: "2026-11-28", strength: 0.36, half_life: 30 }] },
      { ...base, key: "87654321", status: "out", reason: "Customer", signals: [] },
    ],
  };
  const t = transformRun(week, { pushes: [{ at: "2026-12-01T10:00:00Z", week_of: "2026-11-30", list_id: "L1", list_name: "test", owner: "all owners", companies: [{ key: "12345678" }] }] });
  assert.equal(t.companies[0].province, "Zuid-Holland");
  assert.equal(t.companies[0].kvk_number, "12345678");
  assert.equal(t.run_rows[0].owner, "Paul");
  assert.equal(t.signals.length, 1);
  assert.equal(t.exclusions[0].reason, "customer");
  assert.equal(t.pushes[0].run_id, 1);
  assert.equal(t.pushes[0].owner, null);
  week.rows[0].signals[0].kind = "made_up";
  assert.throws(() => transformRun(week), /made_up/);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPatch } from "./signal-patch.ts";

test("checkPatch rejects unknown and planned signals", () => {
  assert.equal(checkPatch("NOPE", { live: true }), "Unknown signal.");
  assert.match(checkPatch("S05", { live: true }) as string, /no detector/);
});

test("checkPatch bounds strength, half-life and weekly cap", () => {
  assert.match(checkPatch("S01", { strength: 1.5 }) as string, /between 0 and 1/);
  assert.match(checkPatch("S01", { half_life_days: 0 }) as string, /Half-life/);
  assert.match(checkPatch("S01", { half_life_days: 30.5 }) as string, /Half-life/);
  assert.match(checkPatch("S01", { weekly_cap: -1 }) as string, /Weekly cap/);
  assert.deepEqual(checkPatch("S01", { strength: 0.456, half_life_days: 90, weekly_cap: null, live: false }), { strength: 0.46, half_life_days: 90, weekly_cap: null, live: false });
});

test("checkPatch keeps only known settings and validates them", () => {
  assert.deepEqual(checkPatch("S01", { settings: { max_age_days: 120, junk: 1 } }), { settings: { max_age_days: 120 } });
  assert.match(checkPatch("S01", { settings: { max_age_days: 5 } }) as string, /Fresh for/);
  assert.match(checkPatch("S03", { settings: { per_role: 2 } }) as string, /Weight per role/);
});

test("checkPatch cleans keyword lists", () => {
  assert.deepEqual(checkPatch("S02", { settings: { keywords: [" Visa ", "", "visa", "work permit"] } }), { settings: { keywords: ["visa", "work permit"] } });
  assert.match(checkPatch("S02", { settings: { keywords: ["  "] } }) as string, /at least one/);
});

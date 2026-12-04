import assert from "node:assert/strict";
import { test } from "node:test";
import { stageOf } from "./signal-stage.ts";

const push = { at: "2026-12-06T09:00:00Z" };

test("live needs the switch on, a connected agent and a push", () => {
  assert.equal(stageOf({ live: true, duo: { connected: true, lastPush: push } }), "live");
  assert.equal(stageOf({ live: false, duo: { connected: true, lastPush: push } }), "configured");
  assert.equal(stageOf({ live: true, duo: { connected: true, lastPush: null } }), "configured");
});

test("scoring-only signals are configured, never live", () => {
  assert.equal(stageOf({ live: true, duo: null }), "configured");
});

test("an agent without a webhook is waiting, even with old pushes", () => {
  assert.equal(stageOf({ live: true, duo: { connected: false, lastPush: push } }), "waiting");
});

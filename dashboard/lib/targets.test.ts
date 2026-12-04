import assert from "node:assert/strict";
import { test } from "node:test";
import { BOTH_BOOST, filterTargets, scoreOf, sourceOf, stateOf, type Target } from "./targets.ts";

test("stateOf: a running Duo sequence wins, then a recent push, then the run status", () => {
  const asOf = "2026-12-04";
  assert.equal(stateOf({ runStatus: "list", inSequence: true, pushedAt: null, asOf }), "in_sequence");
  assert.equal(stateOf({ runStatus: "list", inSequence: false, pushedAt: "2026-11-20T10:00:00Z", asOf }), "pushed");
  assert.equal(stateOf({ runStatus: "list", inSequence: false, pushedAt: "2026-07-01T10:00:00Z", asOf }), "ready");
  assert.equal(stateOf({ runStatus: "reengage", inSequence: false, pushedAt: null, asOf }), "ready");
  assert.equal(stateOf({ runStatus: "cooldown", inSequence: false, pushedAt: null, asOf }), "cooldown");
  assert.equal(stateOf({ runStatus: "attempt", inSequence: false, pushedAt: null, asOf }), "attempt");
  assert.equal(stateOf({ runStatus: "wait", inSequence: false, pushedAt: null, asOf }), "no_signal");
  assert.equal(stateOf({ runStatus: "out", inSequence: false, pushedAt: null, asOf }), "out");
  assert.equal(stateOf({ runStatus: null, inSequence: false, pushedAt: null, asOf }), "backlog");
});

test("sourceOf tells Radar, Duo and both apart", () => {
  assert.equal(sourceOf([{ source: "radar" }, { source: "radar" }]), "radar");
  assert.equal(sourceOf([{ source: "amplemarket" }]), "duo");
  assert.equal(sourceOf([{ source: "radar" }, { source: "amplemarket" }]), "both");
  assert.equal(sourceOf([]), "none");
});

test("scoreOf adds a boost when Duo and Radar both flag a company, capped at 1", () => {
  assert.equal(scoreOf(0.5, "radar"), 0.5);
  assert.equal(scoreOf(0.5, "both"), 0.5 + BOTH_BOOST);
  assert.equal(scoreOf(0.98, "both"), 1);
  assert.equal(scoreOf(null, "duo"), 0);
});

const t = (id: string, o: Partial<Target> = {}): Target => ({
  id, rank: 0, name: id, domain: `${id}.nl`, city: null, employees: null, fit: null, timing: null, priority: null,
  score: 0, source: "none", state: "backlog", owner: null, suggested: false, duoOnly: false, pushedAt: null, latest: null, signals: [], ...o,
});

test("filterTargets: column filters for name/domain, city, source, owner and status", () => {
  const all = [
    t("acme", { score: 0.5, source: "radar", city: "Amsterdam", owner: "Paul", state: "ready" }),
    t("bolt", { score: 0.2, source: "duo", city: "Utrecht", owner: "Mahshad", state: "in_sequence" }),
    t("crux", { score: 0.7, source: "both", city: "Amsterdam", owner: "Paul", state: "in_sequence" }),
    t("dune"),
  ];
  const ids = (f: Parameters<typeof filterTargets>[1]) => filterTargets(all, f).map((x) => x.id);
  assert.deepEqual(ids({ source: "radar" }), ["crux", "acme"]);
  assert.deepEqual(ids({ source: "duo" }), ["crux", "bolt"]);
  assert.deepEqual(ids({ source: "none" }), ["dune"]);
  assert.deepEqual(ids({ source: "any" }), ["crux", "acme", "bolt"]);
  assert.deepEqual(ids({ q: "BOLT.nl" }), ["bolt"]);
  assert.deepEqual(ids({ city: "amster" }), ["crux", "acme"]);
  assert.deepEqual(ids({ owner: "Mahshad" }), ["bolt"]);
  assert.deepEqual(ids({ owner: "none" }), ["dune"]);
  assert.deepEqual(ids({ state: "in_sequence" }), ["crux", "bolt"]);
  assert.equal(filterTargets(all, {}).length, 4);
});

test("filterTargets: sorts by any column, nulls last in both directions", () => {
  const all = [t("bolt", { score: 0.2, latest: "2026-12-01", employees: 50 }), t("acme", { score: 0.5, latest: "2026-11-01", employees: 900 }), t("crux")];
  const ids = (f: Parameters<typeof filterTargets>[1]) => filterTargets(all, f).map((x) => x.id);
  assert.deepEqual(ids({}), ["acme", "bolt", "crux"]);
  assert.deepEqual(ids({ sort: "latest", desc: true }), ["bolt", "acme", "crux"]);
  assert.deepEqual(ids({ sort: "latest", desc: false }), ["acme", "bolt", "crux"]);
  assert.deepEqual(ids({ sort: "name", desc: false }), ["acme", "bolt", "crux"]);
  assert.deepEqual(ids({ sort: "name", desc: true }), ["crux", "bolt", "acme"]);
  assert.deepEqual(ids({ sort: "employees", desc: false }), ["bolt", "acme", "crux"]);
  assert.deepEqual(ids({ sort: "employees", desc: true }), ["acme", "bolt", "crux"]);
});

test("filterTargets: at equal score, a company with a signal ranks above the backlog", () => {
  const all = [t("aaa"), t("zed", { source: "duo", latest: "2026-12-01" }), t("top", { score: 0.4, source: "radar" })];
  assert.deepEqual(filterTargets(all, {}).map((x) => x.id), ["top", "zed", "aaa"]);
});

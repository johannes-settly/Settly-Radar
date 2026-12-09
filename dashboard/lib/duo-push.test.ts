import assert from "node:assert/strict";
import { test } from "node:test";
import { duoCandidates, duoPayload, isPushHour, pickDuo, weekOf, type PickInput } from "./duo-push.ts";

const NOW = new Date("2026-12-06T09:00:00Z");

function input(over: Partial<PickInput> = {}): PickInput {
  return {
    kind: "new_sponsor",
    agent: "Settly · New recognised sponsor",
    cap: 2,
    maxAgeDays: 180,
    now: NOW,
    signals: [
      { company_id: "a", kind: "new_sponsor", label: "New on the register", detected_at: "2026-11-03", source_url: "https://ind.nl" },
      { company_id: "b", kind: "new_sponsor", label: "New on the register", detected_at: "2026-11-03", source_url: "https://ind.nl" },
      { company_id: "c", kind: "new_sponsor", label: "New on the register", detected_at: "2026-11-03", source_url: "https://ind.nl" },
    ],
    companies: [
      { id: "a", name: "Alpha", domain: "alpha.nl", fit: 50, cooldown_until: null, employees: 60 },
      { id: "b", name: "Beta", domain: "beta.nl", fit: 80, cooldown_until: null, employees: 120 },
      { id: "c", name: "Gamma", domain: "gamma.nl", fit: 70, cooldown_until: null, employees: 90 },
    ],
    pushes: [],
    exclusions: [],
    ...over,
  };
}

test("weekOf is the Monday the push feeds: Sunday rolls to the next day", () => {
  assert.equal(weekOf(new Date("2026-12-06T09:00:00Z")), "2026-12-07");
  assert.equal(weekOf(new Date("2026-12-09T12:00:00Z")), "2026-12-07");
  assert.equal(weekOf(new Date("2026-12-07T06:00:00Z")), "2026-12-07");
});

test("isPushHour is 10:00 in Amsterdam, in winter and in summer", () => {
  assert.equal(isPushHour(new Date("2026-12-06T09:00:00Z")), true);
  assert.equal(isPushHour(new Date("2026-12-06T08:00:00Z")), false);
  assert.equal(isPushHour(new Date("2027-06-06T08:00:00Z")), true);
  assert.equal(isPushHour(new Date("2027-06-06T09:00:00Z")), false);
});

test("pickDuo takes the best fit first, up to the cap", () => {
  assert.deepEqual(pickDuo(input()).map((p) => p.company.id), ["b", "c"]);
});

test("pickDuo needs a domain", () => {
  const companies = input().companies.map((c) => (c.id === "b" ? { ...c, domain: null } : c));
  assert.deepEqual(pickDuo(input({ companies })).map((p) => p.company.id), ["c", "a"]);
});

test("pickDuo holds back companies without a headcount: they are not enriched yet", () => {
  const companies = input().companies.map((c) => (c.id === "b" ? { ...c, employees: null } : c));
  assert.deepEqual(pickDuo(input({ companies })).map((p) => p.company.id), ["c", "a"]);
});

test("duoCandidates counts companies held back for a missing domain or headcount", () => {
  const companies = input().companies.map((c) => (c.id === "b" ? { ...c, employees: null } : c.id === "c" ? { ...c, domain: null } : c));
  const out = duoCandidates(input({ companies, cap: 5 }));
  assert.deepEqual(out.picks.map((p) => p.company.id), ["a"]);
  assert.equal(out.waiting, 2);
});

test("duoCandidates does not count excluded or recently pushed companies as waiting", () => {
  const companies = input().companies.map((c) => ({ ...c, employees: null }));
  const exclusions = [{ company_id: "a", domain: null, until: null }];
  const pushes = [{ company_id: "b", pushed_at: "2026-11-01T09:00:00Z", channel: "duo", list_name: "x", week_of: "2026-10-26" }];
  assert.equal(duoCandidates(input({ companies, exclusions, pushes })).waiting, 1);
});

test("pickDuo skips signals older than the fresh window", () => {
  assert.equal(pickDuo(input({ maxAgeDays: 30 })).length, 0);
});

test("pickDuo skips companies pushed in the last 90 days on any channel", () => {
  const pushes = [
    { company_id: "b", pushed_at: "2026-10-01T09:00:00Z", channel: "lead_list", list_name: "x", week_of: "2026-09-28" },
    { company_id: "c", pushed_at: "2026-08-01T09:00:00Z", channel: "duo", list_name: "x", week_of: "2026-07-27" },
  ];
  assert.deepEqual(pickDuo(input({ pushes })).map((p) => p.company.id), ["c", "a"]);
});

test("pickDuo counts this week's sends to the same agent against the cap", () => {
  const pushes = [{ company_id: "z", pushed_at: "2026-12-06T08:00:00Z", channel: "duo", list_name: "Settly · New recognised sponsor", week_of: "2026-12-07" }];
  assert.deepEqual(pickDuo(input({ pushes })).map((p) => p.company.id), ["b"]);
});

test("pickDuo leaves out excluded companies and those in cooldown", () => {
  const exclusions = [{ company_id: "b", domain: null, until: null }];
  const companies = input().companies.map((c) => (c.id === "c" ? { ...c, cooldown_until: "2027-01-01" } : c));
  assert.deepEqual(pickDuo(input({ exclusions, companies })).map((p) => p.company.id), ["a"]);
});

test("pickDuo ignores an exclusion that has expired and matches exclusions by domain", () => {
  const exclusions = [
    { company_id: "b", domain: null, until: "2026-11-01" },
    { company_id: null, domain: "GAMMA.nl", until: null },
  ];
  assert.deepEqual(pickDuo(input({ exclusions })).map((p) => p.company.id), ["b", "a"]);
});

test("pickDuo sends a company once even with several signals", () => {
  const signals = [...input().signals, { company_id: "b", kind: "new_sponsor", label: "Again", detected_at: "2026-11-20", source_url: null }];
  const picked = pickDuo(input({ signals, cap: 5 }));
  assert.deepEqual(picked.map((p) => p.company.id), ["b", "c", "a"]);
  assert.equal(picked[0].signal.label, "Again");
});

test("duoPayload sends strings only, with the fields the agent maps", () => {
  const body = duoPayload(
    { company: { id: "b", name: "Beta", domain: "beta.nl", fit: 80, cooldown_until: null, employees: 40, city: "Delft" }, signal: input().signals[1] },
    "new_sponsor",
    "2026-12-07",
  );
  assert.equal(body.company_name, "Beta");
  assert.equal(body.company_domain, "beta.nl");
  assert.equal(body.signal_type, "new_sponsor");
  assert.equal(body.why_now, "New on the register");
  assert.equal(body.evidence_url, "https://ind.nl");
  assert.equal(body.employees, "40");
  assert.equal(body.location, "Delft");
  assert.equal(body.fit, "80");
  assert.equal(body.radar_key, "b");
  assert.equal(body.radar_week, "2026-12-07");
  for (const v of Object.values(body)) assert.equal(typeof v, "string");
});

test("duoRunRows stores one row per agent and skips dry runs and tests", async () => {
  const { duoRunRows } = await import("./duo-push-run.ts");
  const rows = duoRunRows(
    [
      { code: "S01", agent: "A", status: "sent", sent: ["Beta", "Gamma"], waiting: 3 },
      { code: "S06", agent: "B", status: "not_enriched", sent: [], waiting: 4 },
      { code: "S16", agent: "C", status: "error", sent: ["Alpha"], error: "Duo answered 500." },
      { code: "S03", agent: "D", status: "dry_run", sent: ["X"] },
      { code: "S02", agent: "E", status: "test_sent", sent: ["example.com"] },
    ],
    NOW,
    "cron",
  );
  assert.deepEqual(
    rows.map((r) => [r.code, r.status, r.sent, r.waiting, r.companies, r.error]),
    [
      ["S01", "sent", 2, 3, ["Beta", "Gamma"], null],
      ["S06", "not_enriched", 0, 4, [], null],
      ["S16", "error", 1, 0, ["Alpha"], "Duo answered 500."],
    ],
  );
  assert.equal(rows[0].week_of, "2026-12-07");
  assert.equal(rows[0].ran_at, NOW.toISOString());
  assert.equal(rows[0].trigger, "cron");
});

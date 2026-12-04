import assert from "node:assert/strict";
import { test } from "node:test";
import { bareDomain, buildBase, employeesOf, matchIcp, nameKey, parseCsv } from "./base.ts";

test("parseCsv handles quotes, escaped quotes and CRLF", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n1,\n'), [
    { a: "x, y", b: 'say "hi"' },
    { a: "1", b: "" },
  ]);
});

test("bareDomain strips scheme, www and path", () => {
  assert.equal(bareDomain("https://www.Settly.nl/jobs"), "settly.nl");
  assert.equal(bareDomain(""), null);
});

test("nameKey drops legal forms, noise words and brackets", () => {
  assert.equal(nameKey("Mazars Nederland B.V."), "mazars");
  assert.equal(nameKey("MARIN (Maritime Research Institute Netherlands)"), "marin");
  assert.equal(nameKey("Ørsted NL"), "orsted");
});

test("employeesOf reads exact counts and the top of a range", () => {
  assert.equal(employeesOf("201 staff"), 201);
  assert.equal(employeesOf("1,900 staff"), 1900);
  assert.equal(employeesOf("51-200 employees"), 200);
  assert.equal(employeesOf("10001+ employees"), 10001);
  assert.equal(employeesOf(""), null);
});

const tam = [
  { radar_id: "11111111", kvk_number: "11111111", name: "Acme Holding B.V.", group_key: "acme" },
  { radar_id: "22222222", kvk_number: "22222222", name: "Acme Nederland B.V.", group_key: "acme" },
  { radar_id: "33333333", kvk_number: "33333333", name: "N.V. Nederlandse Gasunie", group_key: "nederlandse gasunie" },
  { radar_id: "nokvk-foo", kvk_number: "", name: "Foo", group_key: "foo" },
];
const base = [{ group_key: "acme", domain: "acme.com", size: "51-200 employees", industry: "Software", linkedin_url: "https://linkedin.com/company/acme" }];
const hs = [{ radar_id: "22222222", hubspot_id: "9", hubspot_name: "Acme", lifecycle_stage: "lead", owner: "Paul", last_contacted: "2026-10-01" }];

test("buildBase makes one IND row per KvK with domain and HubSpot fields", () => {
  const rows = buildBase(tam, base, hs);
  assert.equal(rows.length, 4);
  const acme = rows.find((r) => r.id === "22222222")!;
  assert.equal(acme.name, "Acme");
  assert.equal(acme.domain, "acme.com");
  assert.equal(acme.employees, 200);
  assert.equal(acme.hubspot_owner, "Paul");
  assert.deepEqual(acme.origins, ["ind"]);
  assert.equal(rows.find((r) => r.id === "nokvk-foo")!.kvk_number, null);
});

test("matchIcp prefers domain, then alias, then name, and creates the rest", () => {
  const known = buildBase(tam, base, hs);
  const sheet: Record<string, string>[] = [
    { "Company name": "Acme", "Company Domain Name": "acme.com" },
    { "Company name": "Gasunie", "Company Domain Name": "gasunie.nl" },
    { "Company name": "Foo B.V.", "Company Domain Name": "foo.io" },
    { "Company name": "Workato", "Company Domain Name": "workato.com", Employees: "1,200", Industry: "Software" },
  ];
  const { matches, created } = matchIcp(sheet, known, [{ domain: "gasunie.nl", company_id: "33333333" }]);
  assert.deepEqual(
    matches.map((m) => [m.id, m.how]),
    [
      ["22222222", "domain"],
      ["33333333", "alias"],
      ["nokvk-foo", "name"],
      ["workato.com", "new"],
    ],
  );
  assert.equal(created.length, 1);
  assert.deepEqual(created[0].origins, ["icp_sheet"]);
  assert.equal(created[0].employees, 1200);
});

test("matchIcp picks the company already in the run when a domain is shared", () => {
  const known = buildBase(tam, base, []);
  const { matches } = matchIcp([{ "Company name": "Acme", "Company Domain Name": "acme.com" }], known, [], new Set(["22222222"]));
  assert.equal(matches[0].id, "22222222");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { newSponsors, parseRegister, sponsorSignal } from "./ind-check.ts";

const PAGE = `<html><head><meta name="dcterms.modified" content="2026-12-01"></head><body><table>
<tr><th scope="row">Alpha B.V.</th><td>12345678</td></tr>
<tr><th scope="row"><span>Beta &amp; Co</span></th><td>8765 4321</td></tr>
<tr><th scope="row">No Number Ltd</th><td></td></tr>
<tr><th scope="row">Alpha duplicate</th><td>12345678</td></tr>
</table></body></html>`;

test("parseRegister reads the publication date, names and KvK numbers", () => {
  const reg = parseRegister(PAGE);
  assert.equal(reg.updated, "2026-12-01");
  assert.deepEqual([...reg.sponsors], [
    ["12345678", "Alpha B.V."],
    ["87654321", "Beta & Co"],
    ["nokvk:no number ltd", "No Number Ltd"],
  ]);
});

test("parseRegister returns no date when the page has none", () => {
  assert.equal(parseRegister("<tr><th scope=\"row\">A</th><td>1</td></tr>").updated, null);
});

test("newSponsors lists KvK numbers not seen before and skips rows without a number", () => {
  const reg = parseRegister(PAGE);
  assert.deepEqual(newSponsors(reg.sponsors, new Set(["12345678"])), [{ kvk: "87654321", name: "Beta & Co" }]);
});

test("sponsorSignal matches the label and weights of the weekly run", () => {
  assert.deepEqual(sponsorSignal("87654321", "2026-12-01", { strength: 0.7, half_life_days: 60 }), {
    company_id: "87654321",
    kind: "new_sponsor",
    label: "New on the IND sponsor register (published 2026-12-01)",
    detected_at: "2026-12-01",
    source_url: "https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid",
    strength: 0.7,
    half_life_days: 60,
    source: "radar",
  });
});

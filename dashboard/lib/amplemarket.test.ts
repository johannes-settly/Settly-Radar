import assert from "node:assert/strict";
import { test } from "node:test";
import { duoKind, matchCompany, ownerName, parseSequence } from "./amplemarket.ts";
import { isTemplate, repEmail } from "./amplemarket.ts";

test("parseSequence reads Duo names and never keeps the person", () => {
  assert.deepEqual(parseSequence("Huawei, Peng Guanglu – Company was recently in the news"), { origin: "duo", company: "Huawei", reason: "Company was recently in the news" });
  assert.deepEqual(parseSequence("Toshiba Global Commerce Solutions, Jan de Vries – Raised funding (Series C)"), {
    origin: "duo",
    company: "Toshiba Global Commerce Solutions",
    reason: "Raised funding (Series C)",
  });
  const commaCompany = parseSequence("Acme, Inc., Tanja van der Pols-de Meza – Follows Settly on LinkedIn");
  assert.equal(commaCompany.origin, "duo");
  assert.equal(commaCompany.company, "Acme, Inc.");
  assert.ok(!JSON.stringify(commaCompany).includes("Tanja"));
});

test("parseSequence treats campaign names as manual sequences", () => {
  assert.deepEqual(parseSequence("HR heads/Directors  seq Dec 26"), { origin: "manual", company: null, reason: null });
  assert.deepEqual(parseSequence("TAs Seq dec 2026 | relocation support "), { origin: "manual", company: null, reason: null });
  assert.deepEqual(parseSequence("Nurture – Q1 follow-up"), { origin: "manual", company: null, reason: null });
});

test("duoKind maps Duo reasons to signal kinds", () => {
  assert.equal(duoKind("Company was recently in the news"), "duo_news");
  assert.equal(duoKind("Raised funding (Unknown Series)"), "duo_funding");
  assert.equal(duoKind("Follows Settly on LinkedIn"), "duo_follow");
  assert.equal(duoKind("Engaged with a post about European Blue Card"), "duo_post");
  assert.equal(duoKind("Engaged with a post from Expat Management Group"), "duo_post");
  assert.equal(duoKind("Past customer changed jobs"), "duo_job_change");
  assert.equal(duoKind("Something new Duo invented"), "duo_other");
});

test("ownerName turns Amplemarket users into rep first names", () => {
  const users = [
    { email: "paul@settly.example", name: "paul conway" },
    { email: "m@settly.example", name: "Mahshad Sharoleslam" },
  ];
  assert.equal(ownerName("paul@settly.example", users), "Paul");
  assert.equal(ownerName("m@settly.example", users), "Mahshad");
  assert.equal(ownerName("unknown@settly.example", users), null);
});

test("matchCompany finds known companies by name key, else proposes a Duo-only company", () => {
  const known = [
    { id: "123", name: "Koninklijke Philips N.V." },
    { id: "456", name: "Huawei Technologies Netherlands B.V." },
    { id: "789", name: "Philips" },
  ];
  assert.deepEqual(matchCompany("Philips", known), { id: "789", created: false });
  assert.deepEqual(matchCompany("Nokia", known), { id: "am:nokia", created: true });
  assert.deepEqual(matchCompany("Palo Alto Networks", known), { id: "am:palo-alto-networks", created: true });
});

test("repEmail finds a rep's Amplemarket login by first name", () => {
  const users = [{ email: "paul@settly.example", name: "Paul de Vries" }, { email: "m@settly.example", name: "mahshad K" }];
  assert.equal(repEmail("Paul", users), "paul@settly.example");
  assert.equal(repEmail("Mahshad", users), "m@settly.example");
  assert.equal(repEmail("Johannes", users), null);
});

test("isTemplate spots Amplemarket's example sequences only", () => {
  assert.equal(isTemplate("Getting Started with AI Copy"), true);
  assert.equal(isTemplate(" Branched Multi-Channel Sequence "), true);
  assert.equal(isTemplate("Settly | International Relocation Outreach"), false);
});

import { nameKey } from "./base.ts";

// Example sequences Amplemarket creates in every workspace.
const TEMPLATES = new Set(["getting started with ai copy", "branched multi-channel sequence"]);

export function isTemplate(name: string) {
  return TEMPLATES.has(name.trim().toLowerCase());
}

export type ParsedSequence = { origin: "duo" | "manual"; company: string | null; reason: string | null };

// Duo names its sequences "Company, Person – reason". Only company and reason are kept.
export function parseSequence(name: string): ParsedSequence {
  const dash = name.indexOf(" – ");
  if (dash > 0) {
    const left = name.slice(0, dash);
    const reason = name.slice(dash + 3).trim();
    const comma = left.lastIndexOf(", ");
    if (comma > 0 && reason) return { origin: "duo", company: left.slice(0, comma).trim(), reason };
  }
  return { origin: "manual", company: null, reason: null };
}

const KINDS: [RegExp, string][] = [
  [/recently in the news|in the news/i, "duo_news"],
  [/raised funding|funding round/i, "duo_funding"],
  [/follows settly/i, "duo_follow"],
  [/engaged with a post/i, "duo_post"],
  [/changed jobs|job change/i, "duo_job_change"],
];

export function duoKind(reason: string): string {
  return KINDS.find(([re]) => re.test(reason))?.[1] ?? "duo_other";
}

export function ownerName(email: string | null | undefined, users: { email: string; name: string }[]): string | null {
  const user = users.find((u) => u.email.toLowerCase() === (email ?? "").toLowerCase());
  const first = user?.name.trim().split(/\s+/)[0];
  return first ? first[0].toUpperCase() + first.slice(1).toLowerCase() : null;
}

export function repEmail(rep: string, users: { email: string; name: string }[]): string | null {
  return users.find((u) => ownerName(u.email, users) === rep)?.email ?? null;
}

export function companyIndex(known: { id: string; name: string }[]) {
  const index = new Map<string, string>();
  for (const c of known) {
    const k = nameKey(c.name);
    if (k && !index.has(k)) index.set(k, c.id);
  }
  return index;
}

export function matchCompany(name: string, known: { id: string; name: string }[] | Map<string, string>): { id: string; created: boolean } {
  const index = known instanceof Map ? known : companyIndex(known);
  const key = nameKey(name);
  const hit = index.get(key);
  return hit ? { id: hit, created: false } : { id: `am:${key.replace(/ /g, "-")}`, created: true };
}

import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RadarPayload, RadarRow } from "@/lib/radar";

export const DATA = path.join(process.cwd(), "..", "data");
const PUSHED = path.join(DATA, "radar", "pushed.json");
const API = "https://api.amplemarket.com";
export const ATTEMPT_DAYS = 90;
const SEARCH_TITLES = [
  "Global Mobility",
  "HR Manager",
  "HR Director",
  "Head of HR",
  "Head of People",
  "People & Culture",
  "Talent Acquisition",
  "Recruitment",
  "Recruiter",
  "HR Business Partner",
  "HR",
];
const SEARCH_CACHE_MS = 15 * 60_000;

export type PushRecord = {
  at: string;
  week_of: string;
  list_id: string;
  list_name: string;
  owner: string;
  people_per_company?: number;
  channel?: "lead_list" | "duo";
  companies: { key: string; name: string; domain: string | null }[];
};

export type PushLog = { pushes: PushRecord[] };

export async function latestWeek(): Promise<RadarPayload | null> {
  const files = (await readdir(path.join(DATA, "radar"))).filter((f) => /^radar_week_\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const f = files.at(-1);
  return f ? JSON.parse(await readFile(path.join(DATA, "radar", f), "utf8")) : null;
}

export async function readPushLog(): Promise<PushLog> {
  try {
    return JSON.parse(await readFile(PUSHED, "utf8"));
  } catch {
    return { pushes: [] };
  }
}

export async function appendPush(rec: PushRecord) {
  const log = await readPushLog();
  log.pushes.push(rec);
  await writeFile(PUSHED, JSON.stringify(log, null, 1));
}

export function recentlyPushed(log: PushLog, now = new Date()) {
  const cutoff = now.getTime() - ATTEMPT_DAYS * 86_400_000;
  const out = new Map<string, string>();
  for (const p of log.pushes) {
    if (new Date(p.at).getTime() < cutoff) continue;
    for (const c of p.companies) out.set(c.key, p.at.slice(0, 10));
  }
  return out;
}

export function ownerOf(r: RadarRow) {
  return r.hubspot?.owner || "Unassigned";
}

export function config() {
  const perCompany = Number(process.env.AMPLEMARKET_PEOPLE_PER_COMPANY || 2);
  return {
    apiKey: process.env.AMPLEMARKET_API_KEY || "",
    owner: process.env.AMPLEMARKET_OWNER_EMAIL || "",
    perCompany: Number.isFinite(perCompany) && perCompany > 0 ? Math.min(5, Math.round(perCompany)) : 2,
  };
}

export type Person = { name: string; title: string; linkedin_url: string; score: number };

const TITLE_RANK: [RegExp, number][] = [
  [/global mobility|relocation|expat|immigration/, 100],
  [/\b(chief|cpo|chro)\b|\bhead of (hr|human|people|talent|recruit)|(hr|people|talent|recruitment) (director|lead)\b|directeur hr|hr-?directeur|\bvp\b.*(hr|people|talent)/, 90],
  [/talent acquisition (manager|lead)|recruitment (manager|lead)|manager recruitment|(hr|people) manager|manager (hr|people|p&o)/, 80],
  [/business ?partner|hrbp/, 60],
  [/talent acquisition|recruit/, 50],
  [/\bhr\b|human resources|people|p&o|personeel/, 35],
];
const TITLE_PENALTY: [RegExp, number][] = [
  [/\ba\.?i\.?\b|interim|freelance|ad interim/, 30],
  [/officer|medewerker|support|administra|assistant|coordinator|co[oö]rdinator|intern\b|stagiair|student|trainee/, 40],
  [/\bit recruit|tech recruit/, 10],
];

export function scoreTitle(title: string) {
  const t = title.toLowerCase();
  const base = TITLE_RANK.find(([re]) => re.test(t))?.[1] ?? 10;
  return base - TITLE_PENALTY.reduce((sum, [re, p]) => sum + (re.test(t) ? p : 0), 0);
}

type SearchHit = { name?: string; title?: string; linkedin_url?: string };
const searchCache = new Map<string, { at: number; people: Person[] }>();

export async function findPeople(r: RadarRow, perCompany: number): Promise<Person[]> {
  const cacheKey = r.domain || r.name;
  const hit = searchCache.get(cacheKey);
  if (hit && Date.now() - hit.at < SEARCH_CACHE_MS) return hit.people.slice(0, perCompany);
  const res = await call("/people/search", {
    method: "POST",
    body: JSON.stringify({
      ...(r.domain ? { company_domains: [r.domain] } : { company_names: [r.name] }),
      person_titles: SEARCH_TITLES,
      person_locations: ["Netherlands"],
      page_size: 25,
    }),
  });
  const seen = new Set<string>();
  const people = ((res?.results ?? []) as SearchHit[])
    .filter((p): p is Required<SearchHit> => Boolean(p.linkedin_url && p.title && p.name))
    .filter((p) => !seen.has(p.linkedin_url) && seen.add(p.linkedin_url))
    .map((p) => ({ name: p.name, title: p.title.trim(), linkedin_url: p.linkedin_url, score: scoreTitle(p.title) }))
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score);
  searchCache.set(cacheKey, { at: Date.now(), people });
  return people.slice(0, perCompany);
}

export async function findPeopleFor(rows: RadarRow[], perCompany: number) {
  const out = new Map<string, Person[]>();
  for (let i = 0; i < rows.length; i += 5) {
    const batch = rows.slice(i, i + 5);
    const found = await Promise.all(batch.map((r) => findPeople(r, perCompany)));
    batch.forEach((r, j) => out.set(r.key, found[j]));
  }
  return out;
}

export function leadsFor(rows: RadarRow[], people: Map<string, Person[]>, week: string) {
  return rows.flatMap((r) => {
    const top = r.signals[0];
    const context = {
      radar_key: r.key,
      radar_company: r.name,
      radar_week: week,
      radar_rank: String(r.rank ?? ""),
      radar_fit: String(r.fit),
      radar_timing: String(r.timing),
      radar_why_now: top?.label ?? "",
      radar_signals: r.signals.slice(0, 3).map((s) => s.label).join(" · "),
      radar_evidence_url: top?.url ?? "",
    };
    return (people.get(r.key) ?? []).map((p) => ({ linkedin_url: p.linkedin_url, context }));
  });
}

export class AmplemarketError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call(pathname: string, init: RequestInit = {}) {
  const { apiKey } = config();
  const res = await fetch(`${API}${pathname}`, {
    ...init,
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", accept: "application/json", ...init.headers },
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = body?._errors?.[0]?.title || body?._errors?.[0]?.detail || body?.error || body?.message || res.statusText;
    const hint =
      res.status === 401 ? "The API key was refused. Check AMPLEMARKET_API_KEY."
      : res.status === 402 ? "Amplemarket says there are not enough credits."
      : res.status === 429 ? "Amplemarket rate limit hit. Try again in a minute."
      : `Amplemarket answered ${res.status}: ${detail}`;
    throw new AmplemarketError(res.status, hint);
  }
  return body;
}

export async function createLeadList(name: string, owner: string, leads: ReturnType<typeof leadsFor>) {
  return call("/lead-lists", {
    method: "POST",
    body: JSON.stringify({ name, owner, shared: false, visible: true, type: "linkedin", leads }),
  });
}

export async function getLeadList(id: string) {
  return call(`/lead-lists/${encodeURIComponent(id)}`);
}

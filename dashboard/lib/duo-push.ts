export const ATTEMPT_DAYS = 90;
export const PUSH_HOUR = 10;
export const PUSH_TZ = "Europe/Amsterdam";

export type PickSignal = { company_id: string; kind: string; label: string; detected_at: string; source_url: string | null };
export type PickCompany = {
  id: string;
  name: string;
  domain: string | null;
  fit?: number | null;
  cooldown_until: string | null;
  employees?: number | null;
  city?: string | null;
};
export type PickPush = { company_id: string; pushed_at: string; channel: string; list_name: string | null; week_of: string };
export type PickExclusion = { company_id: string | null; domain: string | null; until: string | null };

export type PickInput = {
  kind: string;
  agent: string;
  cap: number | null;
  maxAgeDays: number | null;
  now: Date;
  signals: PickSignal[];
  companies: PickCompany[];
  pushes: PickPush[];
  exclusions: PickExclusion[];
};

export type Pick = { company: PickCompany; signal: PickSignal };

const DAY = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export function weekOf(now: Date) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return isoDay(d);
}

export function isPushHour(now: Date, hour = PUSH_HOUR, tz = PUSH_TZ) {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(now);
  return Number(h) === hour;
}

export function pickDuo(i: PickInput): Pick[] {
  return duoCandidates(i).picks;
}

export function duoCandidates(i: PickInput): { picks: Pick[]; waiting: number } {
  const today = isoDay(i.now);
  const week = weekOf(i.now);
  const sentThisWeek = i.pushes.filter((p) => p.channel === "duo" && p.list_name === i.agent && p.week_of === week).length;
  const room = i.cap == null ? Infinity : Math.max(0, i.cap - sentThisWeek);

  const cutoff = i.now.getTime() - ATTEMPT_DAYS * DAY;
  const recent = new Set(i.pushes.filter((p) => new Date(p.pushed_at).getTime() >= cutoff).map((p) => p.company_id));
  const live = i.exclusions.filter((e) => !e.until || e.until >= today);
  const excludedIds = new Set(live.map((e) => e.company_id).filter(Boolean));
  const excludedDomains = new Set(live.map((e) => e.domain?.toLowerCase()).filter(Boolean));
  const oldest = i.maxAgeDays == null ? "" : isoDay(new Date(i.now.getTime() - i.maxAgeDays * DAY));
  const companies = new Map(i.companies.map((c) => [c.id, c]));

  const latest = new Map<string, PickSignal>();
  for (const s of i.signals) {
    if (s.kind !== i.kind || s.detected_at < oldest) continue;
    const prev = latest.get(s.company_id);
    if (!prev || s.detected_at > prev.detected_at) latest.set(s.company_id, s);
  }

  const out: Pick[] = [];
  let waiting = 0;
  for (const [id, signal] of latest) {
    const company = companies.get(id);
    if (!company) continue;
    if (recent.has(id) || excludedIds.has(id) || (company.domain && excludedDomains.has(company.domain.toLowerCase()))) continue;
    if (company.cooldown_until && company.cooldown_until > today) continue;
    if (!company.domain || company.employees == null) {
      waiting++;
      continue;
    }
    out.push({ company, signal });
  }
  const picks = out
    .sort((a, b) => (b.company.fit ?? -1) - (a.company.fit ?? -1) || b.signal.detected_at.localeCompare(a.signal.detected_at) || a.company.name.localeCompare(b.company.name))
    .slice(0, room);
  return { picks, waiting };
}

export function duoPayload({ company, signal }: Pick, kind: string, week: string) {
  return {
    company_name: company.name,
    company_domain: company.domain ?? "",
    signal_type: kind,
    why_now: signal.label,
    evidence_quote: "",
    evidence_url: signal.source_url ?? "",
    hiring: "",
    other_signals: "",
    employees: company.employees != null ? String(company.employees) : "",
    location: company.city ?? "",
    previous_deal: "",
    fit: company.fit != null ? String(company.fit) : "",
    timing: "",
    priority: "",
    radar_key: company.id,
    radar_week: week,
  };
}

export function samplePayload(kind: string, week: string) {
  return duoPayload(
    {
      company: { id: "example", name: "Example Company", domain: "example.com", fit: 70, cooldown_until: null, employees: 80, city: "Amsterdam" },
      signal: { company_id: "example", kind, label: "Example reason why this company is relevant this week", detected_at: week, source_url: "https://example.com/news" },
    },
    kind,
    week,
  );
}

export async function postSignal(url: string, body: object) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  if (res.ok) return;
  throw new Error(
    res.status === 404 ? "Duo did not recognise the webhook URL. Copy it again from the agent's Signal step."
    : res.status === 413 ? "The payload is too large for Duo (max 1 MB)."
    : `Duo answered ${res.status}.`,
  );
}

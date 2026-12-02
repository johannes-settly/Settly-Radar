import type { RadarPayload, RadarRow } from "@/lib/radar";

export type AgentKey = "reengage" | "not_sponsor" | "new_entity" | "new_sponsor" | "small_fast";

export type Agent = { key: AgentKey; label: string; env: string; why: string };

export const AGENTS: Agent[] = [
  { key: "reengage", label: "Settly · Re-engage deal", env: "DUO_WEBHOOK_REENGAGE", why: "Kaleido and Polarsteps, €105k" },
  { key: "not_sponsor", label: "Settly · Not a sponsor yet", env: "DUO_WEBHOOK_NOT_SPONSOR", why: "EUCLYD and Orion, €120k" },
  { key: "new_entity", label: "Settly · New Dutch entity", env: "DUO_WEBHOOK_NEW_ENTITY", why: "CCE, Nourish and Boundless, €70k" },
  { key: "new_sponsor", label: "Settly · New recognised sponsor", env: "DUO_WEBHOOK_NEW_SPONSOR", why: "First highly skilled migrants are about to start" },
  { key: "small_fast", label: "Settly · Fast hiring, small team", env: "DUO_WEBHOOK_SMALL_FAST", why: "5 of 12 wins had under 55 staff" },
];

export const PER_AGENT_WEEK = 15;

const has = (r: RadarRow, kind: string) => r.signals.some((s) => s.kind === kind && s.weight > 0);

export function agentOf(r: RadarRow): AgentKey | null {
  if (!r.domain && !r.name) return null;
  if (r.status === "reengage") return "reengage";
  if (r.status !== "list") return null;
  if (has(r, "foreign_entrant")) return "new_entity";
  if (r.pre_sponsor === "verified") return "not_sponsor";
  if (has(r, "new_sponsor") && r.domain) return "new_sponsor";
  if ((r.nl_reloc ?? 0) >= 2 && r.employees != null && r.employees < 100) return "small_fast";
  return null;
}

export function webhook(key: AgentKey) {
  const a = AGENTS.find((x) => x.key === key)!;
  return process.env[a.env] || "";
}

export function candidates(week: RadarPayload, pushed: Map<string, string>) {
  const out = Object.fromEntries(AGENTS.map((a) => [a.key, [] as RadarRow[]])) as Record<AgentKey, RadarRow[]>;
  const order = (r: RadarRow) => (r.status === "reengage" ? r.re_rank ?? 1e6 : -r.priority);
  for (const r of [...week.rows].sort((a, b) => order(a) - order(b))) {
    const k = agentOf(r);
    if (k && !pushed.has(r.key)) out[k].push(r);
  }
  return out;
}

const roleList = (r: RadarRow) => {
  const s = r.signals.find((x) => x.kind === "visa_ad" || x.kind === "hiring");
  return s?.label ?? "";
};

export function payload(r: RadarRow, key: AgentKey, weekOf: string) {
  const top = r.signals[0];
  const evidence = r.signals.find((s) => s.snippet || s.url);
  return {
    company_name: r.name,
    ...(r.domain ? { company_domain: r.domain } : {}),
    ...(r.linkedin_url ? { company_linkedin_url: r.linkedin_url } : {}),
    signal_type: key,
    why_now: (key === "reengage" ? r.reason : top?.label) ?? "",
    evidence_quote: evidence?.snippet ?? "",
    evidence_url: evidence?.url ?? "",
    hiring: roleList(r),
    other_signals: r.signals.filter((s) => s !== top && s.weight > 0).slice(0, 3).map((s) => s.label).join(" · "),
    employees: r.employees != null ? String(r.employees) : "",
    location: r.location ?? "",
    previous_deal: r.hubspot && key === "reengage" ? `${r.hubspot.stage}${r.deal_amount ? `, €${Math.round(r.deal_amount).toLocaleString("en-GB")}` : ""}` : "",
    fit: String(r.fit),
    timing: String(r.timing),
    priority: String(r.priority),
    radar_key: r.key,
    radar_week: weekOf,
  };
}

export function samplePayload(key: AgentKey, weekOf: string) {
  return {
    company_name: "Example Company",
    company_domain: "example.com",
    company_linkedin_url: "https://www.linkedin.com/company/example",
    signal_type: key,
    why_now: "Example reason why this company is relevant this week",
    evidence_quote: "Example quote from a job ad or announcement",
    evidence_url: "https://example.com/news",
    hiring: "3 open NL roles we often relocate for",
    other_signals: "Example second signal · Example third signal",
    employees: "80",
    location: "Amsterdam, Netherlands",
    previous_deal: key === "reengage" ? "opportunity, €25,000" : "",
    fit: "70",
    timing: "0.5",
    priority: "0.35",
    radar_key: "example",
    radar_week: weekOf,
  };
}

export async function postSignal(url: string, body: object) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  if (res.status === 202 || res.ok) return;
  const hint =
    res.status === 404 ? "Duo did not recognise the webhook URL. Copy it again from the agent's Signal step."
    : res.status === 413 ? "The payload is too large for Duo (max 1 MB)."
    : `Duo answered ${res.status}.`;
  throw new Error(hint);
}

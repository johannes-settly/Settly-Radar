export type RadarSignal = {
  kind: "visa_ad" | "hiring" | "english_ad" | "no_sponsor" | "pre_sponsor" | "foreign_entrant" | "new_sponsor" | "reengage_due" | "stalled_deal";
  label: string;
  date: string;
  age: number;
  strength: number;
  half_life: number;
  weight: number;
  url?: string | null;
  snippet?: string | null;
};

export type RadarRow = {
  key: string;
  rank?: number;
  re_rank?: number;
  lane?: "new" | "reengage";
  pre_sponsor?: "verified" | "likely" | null;
  ind_guess?: string | null;
  deal_amount?: number | null;
  radar_id: string | null;
  name: string;
  domain: string | null;
  linkedin_url?: string | null;
  sources: ("ind" | "job_search" | "s06" | "hubspot")[];
  new_to_tam: boolean;
  fit: number;
  fit_parts: { label: string; points: number }[];
  timing: number;
  priority: number;
  signals: RadarSignal[];
  hubspot: { id: string; stage: string; last_contacted: string; owner: string } | null;
  status: "list" | "cooldown" | "attempt" | "reengage" | "wait" | "out";
  reason: string;
  employees: number | null;
  nl_reloc?: number | null;
  industry: string | null;
  location: string | null;
};

export type RadarSummary = {
  week_of: string;
  tam_all?: number;
  sam_drop_foreign?: number;
  sam_drop_education?: number;
  sam_drop_staffing?: number;
  sam_grouped?: number;
  tam: number;
  discovery_total: number;
  discovery_pulled: number;
  discovery_on_tam: number;
  discovery_new: number;
  sampled: number;
  checked_search: number;
  sample_found: number;
  sample_nl_jobs: number;
  sample_reloc: number;
  sample_visa: number;
  candidates: number;
  with_signal: number;
  cooldown: number;
  out: number;
  on_list: number;
  list_size: number;
  cooldown_days: number;
  rules?: "v0" | "v1";
  attempt?: number;
  attempt_days?: number | null;
  pre_sponsor_verified?: number;
  pre_sponsor_likely?: number;
  pre_sponsor_on_list?: number;
  ind_guess?: number;
  foreign_entrants?: number;
  reengage_due?: number;
  reengage_on_list?: number;
  reengage_size?: number;
  deals_checked?: number;
  new_sponsors?: number;
  new_sponsors_on_list?: number;
  pushed?: number;
};

export type CompareMove = { key: string; name: string; rank_v0?: number | null; rank_v1?: number | null; status_v0?: string | null; status_v1?: string | null; reason_v1: string; reason_v0: string };

export type BacktestWin = {
  name: string;
  amount: number;
  source: string;
  first_touch: string;
  fit_v0: number;
  fit_v0_jobs: number;
  fit_v1: number;
  fit_v1_jobs: number;
  pre_sponsor_v1?: "verified" | "likely" | null;
  reengage_first_due?: string | null;
  reengage_lead_days?: number | null;
  gate_v0_at_reply?: string;
  gate_v1_at_reply?: string;
};

export type ComparePayload = {
  compare: {
    week_of: string;
    stayed: number;
    entered: CompareMove[];
    left: CompareMove[];
    status_moves: { from: string; to: string; n: number }[];
    fit100_v0: number;
    fit100_v1: number;
    candidates_v0: number;
    candidates_v1: number;
    summary_v0: RadarSummary;
    summary_v1: RadarSummary;
  } | null;
  backtest: {
    wins: BacktestWin[];
    summary: Record<"v0" | "v0_jobs" | "v1" | "v1_jobs", { eligible: number; eligible_eur: number; mean_fit: number }>;
    deals_2026_fit: Record<"v0" | "v1", Record<string, { n: number; mean: number; at_100: number }>>;
  } | null;
};

export type RadarPayload = { summary: RadarSummary; rows: RadarRow[]; pushed?: Record<string, string> };

export const SIGNAL_LABEL: Record<RadarSignal["kind"], string> = {
  visa_ad: "Visa or relocation in a job ad",
  hiring: "Hiring roles we relocate for",
  english_ad: "English-language job ad",
  no_sponsor: "Ad rules out visa sponsorship",
  pre_sponsor: "Hires abroad, not a sponsor yet",
  foreign_entrant: "New Dutch base announced",
  new_sponsor: "New on the IND sponsor register",
  reengage_due: "HubSpot deal due for a new attempt",
  stalled_deal: "Open deal gone quiet",
};

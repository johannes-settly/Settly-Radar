export type Group = "hiring" | "sponsor" | "reengage" | "growth" | "people" | "intent" | "rule";
export type Status = "list" | "reengage" | "cooldown" | "attempt" | "wait" | "out";
export type ExclusionReason = "customer" | "open_deal" | "partner" | "amplemarket_list" | "no_sponsor" | "manual";

export type CompanyRow = {
  id: string;
  name: string;
  domain: string | null;
  kvk_number: string | null;
  linkedin_url: string | null;
  city: string | null;
  province: string | null;
  industry: string | null;
  employees: number | null;
  origins: string[];
  ind_sponsor: boolean;
  hubspot_id: string | null;
  hubspot_stage: string | null;
  hubspot_owner: string | null;
  hubspot_last_contacted: string | null;
  deal_amount: number | null;
  cooldown_until: string | null;
  fit?: number | null;
  fit_parts?: { label: string; points: number }[] | null;
  base_status?: string | null;
};

export type SignalTypeRow = {
  code: string;
  kind: string | null;
  name: string;
  grp: Group;
  tool: string;
  frequency: string | null;
  strength: number;
  half_life_days: number;
  persona: string | null;
  live: boolean;
  source?: string | null;
  source_url?: string | null;
  method?: string | null;
  duo_agent?: string | null;
  weekly_cap?: number | null;
  settings?: Record<string, unknown>;
  updated_at?: string;
  updated_by?: string | null;
};

export type SignalRunRow = {
  id: number;
  kind: string;
  run_id: number | null;
  ran_at: string;
  input: string | null;
  input_date: string | null;
  found: number;
  new: number;
  status: "ok" | "empty" | "error" | "skipped";
  note: string | null;
};

export type RunRecord = { id: number; week_of: string; rules: string; summary: Record<string, number | string>; created_at: string };

export type RunRowRecord = {
  run_id: number;
  company_id: string;
  lane: "new" | "reengage" | null;
  status: Status;
  reason: string | null;
  fit: number;
  fit_parts: { label: string; points: number }[];
  timing: number;
  priority: number;
  rank: number | null;
  re_rank: number | null;
  owner: string | null;
  owner_source: "hubspot" | "round_robin" | null;
};

export type SignalRecord = {
  id: number;
  company_id: string;
  kind: string;
  label: string;
  detected_at: string;
  source_url: string | null;
  strength: number;
  half_life_days: number;
  window_start?: string | null;
  window_end?: string | null;
  first_run_id: number | null;
  source?: "radar" | "amplemarket";
};

export type AmplemarketSequenceRow = {
  id: string;
  origin: "duo" | "manual";
  company_id: string | null;
  company_name: string | null;
  reason: string | null;
  kind: string | null;
  sequence_name: string | null;
  owner: string | null;
  status: string;
  url: string | null;
  created_at: string;
  updated_at: string;
  synced_at: string;
};

export type PushRecordRow = {
  id: number;
  company_id: string;
  run_id: number | null;
  pushed_at: string;
  week_of: string;
  owner: string | null;
  list_name: string | null;
  amplemarket_list_id: string | null;
  channel: "lead_list" | "duo";
  type: "signal" | "backfill";
};

export type ExclusionRecord = {
  id: number;
  company_id: string | null;
  domain: string | null;
  reason: ExclusionReason;
  detail: string | null;
  source: string;
  added_at: string;
  until: string | null;
};

export type DuoRunRow = {
  id: number;
  ran_at: string;
  week_of: string;
  trigger: "cron" | "manual" | "reconstructed";
  code: string;
  agent: string;
  status: "sent" | "nothing_new" | "not_enriched" | "not_connected" | "off" | "error";
  sent: number;
  waiting: number;
  companies: string[];
  error: string | null;
};

export type Tables = {
  companies: CompanyRow[];
  signal_types: SignalTypeRow[];
  runs: RunRecord[];
  run_rows: RunRowRecord[];
  signals: SignalRecord[];
  pushes: PushRecordRow[];
  exclusions: ExclusionRecord[];
  signal_runs: SignalRunRow[];
  amplemarket_sequences: AmplemarketSequenceRow[];
  duo_runs: DuoRunRow[];
};

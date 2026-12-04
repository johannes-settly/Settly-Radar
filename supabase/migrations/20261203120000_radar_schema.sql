-- Radar schema: company-level data only. No personal contact data (GDPR).
-- Read and written server-side with the secret key. RLS is on with no policies,
-- so the publishable key cannot read anything.

create table public.companies (
  id text primary key,
  name text not null,
  domain text,
  kvk_number text,
  linkedin_url text,
  city text,
  province text,
  industry text,
  employees integer,
  origins text[] not null default '{}',
  ind_sponsor boolean not null default false,
  hubspot_id text,
  hubspot_stage text,
  hubspot_owner text,
  hubspot_last_contacted date,
  deal_amount numeric,
  cooldown_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column public.companies.id is 'Radar key: KvK number, or the domain when there is no KvK number';
comment on column public.companies.origins is 'Where the company came from: ind, job_search, hubspot, s06, manual';
create index companies_domain_idx on public.companies (lower(domain));
create index companies_cooldown_idx on public.companies (cooldown_until) where cooldown_until is not null;

create table public.signal_types (
  code text primary key,
  kind text unique,
  name text not null,
  grp text not null check (grp in ('hiring', 'sponsor', 'reengage', 'growth', 'people', 'intent', 'rule')),
  tool text not null,
  frequency text,
  strength numeric not null default 0.5 check (strength between 0 and 1),
  half_life_days integer not null default 30 check (half_life_days > 0),
  persona text,
  live boolean not null default false
);
comment on column public.signal_types.kind is 'Detector name used by the Radar run; null while the signal is planned';
comment on column public.signal_types.strength is 'Default weight on the day the signal fires (hiring scales with role count); it halves every half_life_days. Values match data/pipeline/07_radar_week.py';

create table public.runs (
  id bigint generated always as identity primary key,
  week_of date not null,
  rules text not null,
  summary jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (week_of, rules)
);

create table public.run_rows (
  run_id bigint not null references public.runs (id) on delete cascade,
  company_id text not null references public.companies (id) on delete cascade,
  lane text check (lane in ('new', 'reengage')),
  status text not null check (status in ('list', 'reengage', 'cooldown', 'attempt', 'wait', 'out')),
  reason text,
  fit integer not null,
  fit_parts jsonb not null default '[]',
  timing numeric not null,
  priority numeric not null,
  rank integer,
  re_rank integer,
  owner text,
  owner_source text check (owner_source in ('hubspot', 'round_robin')),
  primary key (run_id, company_id)
);
create index run_rows_priority_idx on public.run_rows (run_id, priority desc);

create table public.signals (
  id bigint generated always as identity primary key,
  company_id text not null references public.companies (id) on delete cascade,
  kind text not null references public.signal_types (kind),
  label text not null,
  detected_at date not null,
  source_url text,
  strength numeric not null,
  half_life_days integer not null,
  first_run_id bigint references public.runs (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (company_id, kind, detected_at, label)
);
create index signals_detected_idx on public.signals (detected_at desc);
create index signals_company_idx on public.signals (company_id);

create table public.pushes (
  id bigint generated always as identity primary key,
  company_id text not null references public.companies (id) on delete cascade,
  run_id bigint references public.runs (id) on delete set null,
  pushed_at timestamptz not null,
  week_of date not null,
  owner text,
  list_name text,
  amplemarket_list_id text,
  channel text not null default 'lead_list' check (channel in ('lead_list', 'duo')),
  type text not null default 'signal' check (type in ('signal', 'backfill')),
  unique (company_id, amplemarket_list_id)
);
create index pushes_company_idx on public.pushes (company_id, pushed_at desc);

create table public.exclusions (
  id bigint generated always as identity primary key,
  company_id text references public.companies (id) on delete cascade,
  domain text,
  reason text not null check (reason in ('customer', 'open_deal', 'partner', 'amplemarket_list', 'no_sponsor', 'manual')),
  detail text,
  source text not null,
  added_at timestamptz not null default now(),
  until date,
  unique (company_id, reason),
  check (company_id is not null or domain is not null)
);

alter table public.companies enable row level security;
alter table public.signal_types enable row level security;
alter table public.runs enable row level security;
alter table public.run_rows enable row level security;
alter table public.signals enable row level security;
alter table public.pushes enable row level security;
alter table public.exclusions enable row level security;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger companies_touch before update on public.companies
for each row execute function public.touch_updated_at();

-- signal_types rows are loaded by dashboard/scripts/load-run.ts from dashboard/lib/signal-types.ts,
-- so the dashboard and the database share one list.

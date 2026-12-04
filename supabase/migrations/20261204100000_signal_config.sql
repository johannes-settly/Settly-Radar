-- Signal configuration lives in the database: the dashboard edits it, the weekly run reads it.
-- Descriptive columns (name, source, method…) are seeded from dashboard/lib/signal-types.ts;
-- tuning columns (live, strength, half_life_days, weekly_cap, settings) are only changed from the dashboard.

alter table public.signal_types
  add column source text,
  add column source_url text,
  add column method text,
  add column duo_agent text,
  add column weekly_cap integer check (weekly_cap is null or weekly_cap >= 0),
  add column settings jsonb not null default '{}',
  add column updated_at timestamptz not null default now(),
  add column updated_by text;

comment on column public.signal_types.source is 'Where the data comes from, e.g. IND public register, Amplemarket job search, HubSpot deals';
comment on column public.signal_types.method is 'How the detector decides, in one or two sentences';
comment on column public.signal_types.duo_agent is 'Amplemarket Duo Custom API agent this signal feeds, if any';
comment on column public.signal_types.weekly_cap is 'Max companies sent to the Duo agent per week; null = no cap';
comment on column public.signal_types.settings is 'Detector parameters (keywords, thresholds), read by data/pipeline/07_radar_week.py';

create trigger signal_types_touch before update on public.signal_types
for each row execute function public.touch_updated_at();

create table public.signal_runs (
  id bigint generated always as identity primary key,
  kind text not null references public.signal_types (kind) on update cascade,
  run_id bigint references public.runs (id) on delete set null,
  ran_at timestamptz not null,
  input text,
  input_date date,
  found integer not null default 0,
  new integer not null default 0,
  status text not null default 'ok' check (status in ('ok', 'empty', 'error', 'skipped')),
  note text,
  unique (kind, run_id)
);
comment on table public.signal_runs is 'One row per detector per weekly run: when it ran, on which input, what it found';
comment on column public.signal_runs.new is 'Signals not seen in an earlier run';
create index signal_runs_kind_idx on public.signal_runs (kind, ran_at desc);

alter table public.signal_runs enable row level security;

grant select, insert, update, delete on public.signal_runs to service_role;
grant usage, select on public.signal_runs_id_seq to service_role;

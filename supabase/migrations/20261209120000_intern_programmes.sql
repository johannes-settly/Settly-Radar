-- S15 internship signal: a signal can carry an outreach window instead of decaying from detected_at,
-- and recurring intern programmes are remembered per company so they come back every year.

alter table public.signals
  add column window_start date,
  add column window_end date,
  add constraint signals_window_check check (window_start is null or window_end is null or window_start <= window_end);

comment on column public.signals.window_start is 'Window signals (e.g. intern_programme): full strength from this date, zero before';
comment on column public.signals.window_end is 'Window signals: zero strength after this date';

create table public.intern_programmes (
  id bigint generated always as identity primary key,
  company_key text not null,
  name text not null,
  domain text,
  intake_month integer not null check (intake_month between 1 and 12),
  source text not null,
  evidence text,
  evidence_url text,
  openings integer,
  first_seen date not null,
  last_seen date not null,
  unique (company_key, intake_month, source)
);
comment on table public.intern_programmes is 'Internship intakes seen per company (career fairs, ATS job boards); read by the weekly run to time outreach';
comment on column public.intern_programmes.company_key is 'Same key as run_rows / companies.id where the company is known, else intern:<name>';
comment on column public.intern_programmes.source is 'delft_career_days, maastricht_stem_day, greenhouse, lever, recruitee, teamtailor, personio';
create index intern_programmes_key_idx on public.intern_programmes (company_key);

alter table public.intern_programmes enable row level security;

grant select, insert, update, delete on public.intern_programmes to service_role;
grant usage, select on public.intern_programmes_id_seq to service_role;

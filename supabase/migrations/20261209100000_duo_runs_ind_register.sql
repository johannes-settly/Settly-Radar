-- Sunday run visibility: one row per Duo agent per push, and the IND register the Sunday check compares against.

create table public.duo_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null,
  week_of date not null,
  trigger text not null check (trigger in ('cron', 'manual', 'reconstructed')),
  code text not null,
  agent text not null,
  status text not null check (status in ('sent', 'nothing_new', 'not_enriched', 'not_connected', 'off', 'error')),
  sent integer not null default 0,
  waiting integer not null default 0,
  companies text[] not null default '{}',
  error text
);
comment on table public.duo_runs is 'One row per Duo Custom API agent per push (Sunday cron or manual). Dry runs and tests are not stored';
comment on column public.duo_runs.waiting is 'Companies with a fresh signal that were held back because they have no domain or headcount yet';
comment on column public.duo_runs.companies is 'Company names sent (company level only, no people)';
create index duo_runs_ran_idx on public.duo_runs (ran_at desc);

create table public.ind_register (
  kvk text primary key,
  name text not null,
  first_seen date not null,
  register_date date not null
);
comment on table public.ind_register is 'Every KvK number seen on the IND public register (Arbeid). The Sunday check flags numbers that are not here yet';
comment on column public.ind_register.register_date is 'IND publication date of the register version the number first appeared in';

alter table public.duo_runs enable row level security;
alter table public.ind_register enable row level security;
grant select, insert, update, delete on public.duo_runs, public.ind_register to service_role;
grant usage, select on public.duo_runs_id_seq to service_role;

notify pgrst, 'reload schema';

-- Monday backfill: a fit score for every company (not only this week's candidates), so the backlog can be ranked.
-- Written by data/pipeline/07_radar_week.py (fit_v1 rules) and loaded by `npm run load`.

alter table public.companies
  add column fit integer check (fit is null or fit between 0 and 100),
  add column fit_parts jsonb,
  add column base_status text check (base_status is null or base_status in ('in', 'customer_or_deal', 'duplicate_domain', 'no_domain'));

comment on column public.companies.fit is 'Fit 0–100 (fit_v1) for every company in the base; the weekly run_rows.fit wins for this week''s candidates';
comment on column public.companies.base_status is 'From the Duo base list: in = can be prospected; customer_or_deal, duplicate_domain and no_domain are skipped by the backfill';

create index companies_backfill_idx on public.companies (fit desc) where base_status = 'in';

notify pgrst, 'reload schema';

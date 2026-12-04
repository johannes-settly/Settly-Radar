-- Amplemarket sync: Duo picks (read from sequence names) become signals on our companies.
-- GDPR: only company, reason, rep and dates are stored. The contact person's name in Duo's
-- sequence names ("Company, Person – reason") is never written.

alter table public.signals
  add column source text not null default 'radar' check (source in ('radar', 'amplemarket'));
comment on column public.signals.source is 'radar = detected by the weekly run; amplemarket = Duo pick read from a sequence';

create table public.amplemarket_sequences (
  id text primary key,
  origin text not null check (origin in ('duo', 'manual')),
  company_id text references public.companies (id) on delete set null,
  company_name text,
  reason text,
  kind text references public.signal_types (kind) on update cascade,
  sequence_name text,
  owner text,
  status text not null,
  url text,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now()
);
comment on table public.amplemarket_sequences is 'Every Amplemarket sequence. Duo picks keep company + reason only; manual sequences keep their campaign name';
comment on column public.amplemarket_sequences.sequence_name is 'Only for manual sequences; null for Duo picks, whose names contain a person';
create index amplemarket_sequences_company_idx on public.amplemarket_sequences (company_id);

alter table public.amplemarket_sequences enable row level security;
grant select, insert, update, delete on public.amplemarket_sequences to service_role;

insert into public.signal_types (code, kind, name, grp, tool, frequency, strength, half_life_days, persona, live, source, method)
values
  ('D01', 'duo_news', 'Company in the news (Duo)', 'growth', 'Amplemarket', 'Daily', 0.2, 30, 'HR', true, 'Amplemarket Duo: News and events', 'Duo flagged the company for recent news and a rep started a sequence.'),
  ('D02', 'duo_funding', 'Raised funding (Duo)', 'growth', 'Amplemarket', 'Daily', 0.4, 60, 'HR / Finance', true, 'Amplemarket Duo: Funding', 'Duo flagged a funding round and a rep started a sequence.'),
  ('D03', 'duo_follow', 'Follows Settly on LinkedIn (Duo)', 'intent', 'Amplemarket', 'Daily', 0.2, 30, 'Follower', true, 'Amplemarket Duo: Followers of your company', 'A person at the company follows Settly on LinkedIn and a rep started a sequence.'),
  ('D04', 'duo_post', 'Engaged with a relevant LinkedIn post (Duo)', 'intent', 'Amplemarket', 'Daily', 0.3, 30, 'Engaged person', true, 'Amplemarket Duo: Post engagement', 'A person at the company engaged with a post on global mobility, Blue Card or a competitor, and a rep started a sequence.'),
  ('D05', 'duo_job_change', 'Customer contact changed jobs (Duo)', 'people', 'Amplemarket', 'Daily', 0.6, 60, 'Former customer contact', true, 'Amplemarket Duo: Past customer job changes', 'A contact from a customer moved to this company and a rep started a sequence.'),
  ('D06', 'duo_other', 'Other Duo signal', 'intent', 'Amplemarket', 'Daily', 0.2, 30, null, true, 'Amplemarket Duo', 'A Duo pick whose reason the Radar does not recognise yet.')
on conflict (code) do nothing;

notify pgrst, 'reload schema';

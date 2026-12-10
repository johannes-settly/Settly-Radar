-- Sales reps the Monday list plans for. Edit targets and add reps on the Monday list page.
create table public.reps (
  name text primary key,
  amplemarket_email text check (amplemarket_email is null or amplemarket_email = lower(amplemarket_email)),
  weekly_target integer not null default 100 check (weekly_target between 0 and 500),
  active boolean not null default true,
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.reps is 'Reps on the Monday list: weekly target = companies that should enter their pipeline each week (Duo + Radar)';
comment on column public.reps.name is 'First name, as it appears as owner in HubSpot and Amplemarket';
comment on column public.reps.amplemarket_email is 'Lead-list owner in Amplemarket; when empty the user is matched by name';

alter table public.reps enable row level security;

grant select, insert, update, delete on public.reps to service_role;

insert into public.reps (name) values ('Paul'), ('Mahshad');


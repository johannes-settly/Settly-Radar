-- Who may sign in to the Radar dashboard. Add or remove rows in the Supabase table editor.
create table public.admins (
  email text primary key check (email = lower(email)),
  name text,
  added_at timestamptz not null default now()
);

alter table public.admins enable row level security;

grant select, insert, update, delete on public.admins to service_role;

-- Seed admins in the SQL editor, not here: this repo is public.

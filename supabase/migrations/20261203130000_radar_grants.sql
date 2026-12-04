-- New tables are no longer granted to the Data API roles automatically.
-- Only the server-side secret key (service_role) gets access; anon and authenticated get nothing.

grant usage on schema public to service_role;

grant select, insert, update, delete on
  public.companies,
  public.signal_types,
  public.runs,
  public.run_rows,
  public.signals,
  public.pushes,
  public.exclusions
to service_role;

grant usage, select on
  public.runs_id_seq,
  public.signals_id_seq,
  public.pushes_id_seq,
  public.exclusions_id_seq
to service_role;

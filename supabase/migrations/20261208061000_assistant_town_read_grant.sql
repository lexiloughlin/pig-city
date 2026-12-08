-- Assistant town and SQL reports use invoker security and the existing owner RLS.
grant select on public.towns to authenticated;

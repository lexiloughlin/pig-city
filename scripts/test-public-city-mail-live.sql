-- Authorized project administrator, after the public-mail redaction migration.
-- Synthetic snapshots and accounts are created and rolled back in one transaction.
begin;
insert into auth.users (id, email) values
  ('f7810000-1111-4111-8111-111111111111', 'pigcity-mail-share-owner@example.invalid'),
  ('f7810000-2222-4222-8222-222222222222', 'pigcity-mail-share-viewer@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'f7810000-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claims', '{"sub":"f7810000-1111-4111-8111-111111111111","role":"authenticated"}', true);
insert into public.city_shares (id, owner_id, name, state) values
  ('f7810000-3333-4333-8333-333333333333', 'f7810000-1111-4111-8111-111111111111', 'Synthetic public city',
    '{"postV1":{"items":[{"text":"Private letter","gift":{"item":"hay","qty":4}}]},"pigs":[{"id":1,"mailRun":{"ids":[1]}},{"id":2}],"buildings":[{"type":"post","post":{"cash":3}}],"city":[{"type":"post","post":{"cash":7}}],"park":{"rides":[{"type":"post","post":{"cash":11}},{"type":"carousel"}]},"coins":42}'),
  ('f7810000-4444-4444-8444-444444444444', 'f7810000-1111-4111-8111-111111111111', 'Synthetic malformed city',
    '{"postV1":{"secret":"private"},"pigs":{"mailRun":"private"},"buildings":[{"type":"post","post":{"cash":3}},[{"post":{"cash":8}}],null],"city":null,"park":{"rides":[]},"coins":42}');

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  if (public.get_shared_city('f7810000-3333-4333-8333-333333333333')->'state') is distinct from
    '{"pigs":[{"id":1},{"id":2}],"buildings":[{"type":"post"}],"city":[{"type":"post"}],"park":{"rides":[{"type":"post"},{"type":"carousel"}]},"coins":42}'::jsonb
    or (public.get_shared_city('f7810000-4444-4444-8444-444444444444')->'state') is distinct from
    '{"pigs":null,"buildings":[{"type":"post"},null,null],"city":null,"park":{"rides":[]},"coins":42}'::jsonb
    or public.get_shared_city('f7810000-9999-4999-8999-999999999999') is not null
    or has_table_privilege('anon','public.city_shares','SELECT')
  then raise exception 'Anonymous city mail redaction fixture failed'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f7810000-2222-4222-8222-222222222222', true);
select set_config('request.jwt.claims', '{"sub":"f7810000-2222-4222-8222-222222222222","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.city_shares where id in ('f7810000-3333-4333-8333-333333333333','f7810000-4444-4444-8444-444444444444'))
    or (public.get_shared_city('f7810000-3333-4333-8333-333333333333')->'state') ? 'postV1'
  then raise exception 'Other account can read private city mail'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'f7810000-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claims', '{"sub":"f7810000-1111-4111-8111-111111111111","role":"authenticated"}', true);
do $$
begin
  if (select state from public.city_shares where id='f7810000-3333-4333-8333-333333333333') is distinct from
    '{"postV1":{"items":[{"text":"Private letter","gift":{"item":"hay","qty":4}}]},"pigs":[{"id":1,"mailRun":{"ids":[1]}},{"id":2}],"buildings":[{"type":"post","post":{"cash":3}}],"city":[{"type":"post","post":{"cash":7}}],"park":{"rides":[{"type":"post","post":{"cash":11}},{"type":"carousel"}]},"coins":42}'::jsonb
  then raise exception 'Stored owner snapshot changed'; end if;
end $$;
reset role;
rollback;
select 'PASS rollback-only public city mail redaction' as verification,
  (select count(*) from public.city_shares where id in ('f7810000-3333-4333-8333-333333333333','f7810000-4444-4444-8444-444444444444')) as residual_shares,
  (select count(*) from auth.users where id in ('f7810000-1111-4111-8111-111111111111','f7810000-2222-4222-8222-222222222222')) as residual_accounts;

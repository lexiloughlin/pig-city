-- Run only as an authorized project administrator, after the catalog and both migrations.
-- Every synthetic account, town and event is rolled back. No existing saves or events are touched.
begin;
insert into auth.users (id, email) values
  ('f7800000-1111-4111-8111-111111111111', 'pigcity-mill-post-alice@example.invalid'),
  ('f7800000-2222-4222-8222-222222222222', 'pigcity-mill-post-bob@example.invalid');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f7800000-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claims', '{"sub":"f7800000-1111-4111-8111-111111111111","role":"authenticated"}', true);

-- A repeated local numeric ID can represent two distinct batches/items after a town restore.
-- UUID identities separate them. A later wall time can also observe an earlier simulation time.
with observations(n, kind, data, game_time, wall_ms) as (
  values
    (1, 'mill_batch_started', '{"building_id":"f7800000-3333-4333-8333-333333333333","batch_id":1,"batch_tracking_id":"f7800000-4444-4444-8444-444444444444","station":"processor-1","raw_used":4}'::jsonb, 1, 1),
    (2, 'mill_batch_completed', '{"building_id":"f7800000-3333-4333-8333-333333333333","batch_id":1,"batch_tracking_id":"f7800000-4444-4444-8444-444444444444","station":"processor-1","bales":2}', 3, 3),
    (3, 'mill_batch_started', '{"building_id":"f7800000-3333-4333-8333-333333333333","batch_id":1,"batch_tracking_id":"f7800000-5555-4555-8555-555555555555","station":"processor-1","raw_used":4}', 1, 4),
    (4, 'mill_batch_started', '{"building_id":"f7800000-3333-4333-8333-333333333333","batch_id":2,"station":"processor-1","raw_used":4}', 1, 1),
    (5, 'mill_batch_started', '{"building_id":"f7800000-3333-4333-8333-333333333333","batch_id":"malformed","station":"processor-1","raw_used":4}', 1, 1),
    (6, 'mill_closed', '{"building_id":"f7800000-3333-4333-8333-333333333333","cash_returned":40,"hay_returned":11}', 4, 4),
    (7, 'mill_bales_sold', '{"building_id":"f7800000-3333-4333-8333-333333333333","quantity":1,"unit_price":"NaN","amount":"NaN"}', 4, 4),
    (8, 'commodity_price_recorded', '{"commodity":"hay","day":1,"price":2,"previous":2,"supply":3000000000,"demand":24}', 4, 4),
    (9, 'commodity_price_recorded', '{"commodity":"hay","day":1,"price":2,"supply":1e100,"demand":24}', 4, 4),
    (10, 'mail_created', '{"mail_id":1,"mail_tracking_id":"f7800000-4444-4444-8444-444444444444","transition_index":0,"kind":"gift","status":"created","from_type":"player","to_type":"pig","to_id":1,"gift":{"item":"hay","qty":3},"office_id":null}', 1, 1),
    (11, 'mail_status_changed', '{"mail_id":1,"mail_tracking_id":"f7800000-4444-4444-8444-444444444444","transition_index":1,"kind":"gift","status":"accepted","previous_status":"created","office_id":"f7800000-3333-4333-8333-333333333333","fee":3}', 20, 20),
    (12, 'mail_status_changed', '{"mail_id":1,"mail_tracking_id":"f7800000-4444-4444-8444-444444444444","transition_index":2,"kind":"gift","status":"sorting","previous_status":"accepted","office_id":"f7800000-3333-4333-8333-333333333333"}', 20, 20),
    (13, 'mail_status_changed', '{"mail_id":1,"mail_tracking_id":"f7800000-4444-4444-8444-444444444444","transition_index":1,"kind":"gift","status":"accepted","previous_status":"created","office_id":"f7800000-3333-4333-8333-333333333333","fee":0}', 2, 30),
    (14, 'mail_created', '{"mail_id":1,"mail_tracking_id":"f7800000-5555-4555-8555-555555555555","transition_index":0,"kind":"gift","status":"created","from_type":"player","to_type":"pig","to_id":2,"gift":{"item":"hay","qty":7},"office_id":null}', 1, 31),
    (15, 'mail_created', '{"mail_id":"malformed","kind":"gift","status":"created","from_type":"player","to_type":"pig","to_id":1}', 1, 1),
    (16, 'mail_status_changed', '{"mail_id":2,"kind":"gift","status":"delivered","previous_status":"created"}', 1, 1),
    (17, 'post_profit_collected', '{"building_id":"f7800000-3333-4333-8333-333333333333","amount":3}', 4, 4),
    (18, 'post_profit_collected', '{"building_id":"f7800000-3333-4333-8333-333333333333","amount":"invalid"}', 4, 4)
), payload as (
  select jsonb_agg(jsonb_build_object(
    'id', lpad(n::text, 8, '0') || '-f780-4111-8111-111111111111',
    'town_id', 'f7800000-6666-4666-8666-666666666666', 'kind', kind,
    'game_day', 1, 'game_time', game_time,
    'occurred_at', '2026-12-20T00:00:00Z'::timestamptz + wall_ms * interval '1 millisecond', 'data', data
  ) order by n) as items from observations
)
select public.ingest_gameplay('f7800000-6666-4666-8666-666666666666', items, 'f7800000-1111-4111-8111-111111111111') from payload;

-- Assertions fail the transaction if anything diverges. The invalid raw events survive ingestion;
-- validated reports exclude them and cannot throw when a caller queries other good rows.
do $$
begin
  if (select count(*) from public.gameplay_events) <> 18
    or (select count(*) from public.gameplay_mill_batches) <> 3
    or (select count(*) from public.gameplay_mill_batches where batch_id=1) <> 2
    or (select count(*) from public.gameplay_mill_transactions where entry_type='closing' and amount=40 and hay_returned=11) <> 1
    or (select count(*) from public.gameplay_mill_transactions) <> 1
    or (select count(*) from public.gameplay_commodity_price_history where supply=3000000000) <> 1
    or (select count(*) from public.gameplay_commodity_price_history) <> 1
    or (select count(*) from public.gameplay_mail_events) <> 5
    or (select count(*) from public.gameplay_mail_items) <> 2
    or (select latest_status from public.gameplay_mail_items where mail_tracking_id='f7800000-4444-4444-8444-444444444444') <> 'accepted'
    or (select count(*) from public.gameplay_postal_transactions) <> 3
    or (select sum(amount) from public.gameplay_postal_transactions where entry_type='postage') <> 3
  then raise exception 'Mill/post owner fixture failed'; end if;
end $$;

select set_config('request.jwt.claim.sub', 'f7800000-2222-4222-8222-222222222222', true);
select set_config('request.jwt.claims', '{"sub":"f7800000-2222-4222-8222-222222222222","role":"authenticated"}', true);
do $$
begin
  if exists(select 1 from public.gameplay_mill_batches) or exists(select 1 from public.gameplay_mill_transactions)
    or exists(select 1 from public.gameplay_commodity_price_history) or exists(select 1 from public.gameplay_mail_events)
    or exists(select 1 from public.gameplay_mail_items) or exists(select 1 from public.gameplay_postal_transactions)
  then raise exception 'Mill/post owner isolation failed'; end if;
end $$;

reset role;
do $$
declare v text;
begin
  foreach v in array array['gameplay_mill_batches','gameplay_mill_transactions','gameplay_commodity_price_history',
    'gameplay_mail_events','gameplay_mail_items','gameplay_postal_transactions'] loop
    if has_table_privilege('anon', 'public.' || v, 'SELECT') or not has_table_privilege('authenticated', 'public.' || v, 'SELECT')
    then raise exception 'Mill/post view grants failed for %', v; end if;
  end loop;
end $$;
rollback;

select 'PASS rollback-only mill/post history and role checks' as verification,
  (select count(*) from auth.users where id in ('f7800000-1111-4111-8111-111111111111','f7800000-2222-4222-8222-222222222222')) as residual_accounts,
  (select count(*) from public.gameplay_events where town_id='f7800000-6666-4666-8666-666666666666') as residual_events;

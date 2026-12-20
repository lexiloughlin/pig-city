-- Run only on an authorized project after the coast consistency migration.
-- All independent synthetic accounts, towns, checkpoints and observations roll back.
begin;
insert into auth.users(id,email) values
  ('f7800006-1111-4111-8111-111111111111','pigcity-coast-a@example.invalid'),
  ('f7800006-2222-4222-8222-222222222222','pigcity-coast-b@example.invalid');
insert into public.towns(id,player_id,name,state,updated_at) values
  ('f7800006-3333-4333-8333-333333333333','f7800006-1111-4111-8111-111111111111','Current coast',
  '{"schema":8,"coins":100,"pigs":[],"buildings":[{"type":"marina","x":1,"y":1,"lvl":2,"rev":12,"cust":3,"trackingId":"f7800006-5555-4555-8555-555555555555"},{"type":"marina","x":21,"y":1,"trackingId":"f7800006-6666-4666-8666-666666666666"}],"city":[],"tracking":{"town_id":"f7800006-7777-4777-8777-777777777777"},"islands":{"home":[{"id":10,"name":"Tracked Coast","kind":"coast","trackingId":"f7800006-4444-4444-8444-444444444444","x":0,"y":0,"w":12,"h":12},{"id":11,"name":"Legacy Coast","kind":"coast","x":20,"y":0,"w":12,"h":12}],"city":[]}}'::jsonb,now()),
  ('f7800006-8888-4888-8888-888888888888','f7800006-1111-4111-8111-111111111111','Earlier copy',
  '{"schema":8,"coins":100,"pigs":[],"buildings":[{"type":"marina","x":1,"y":1,"trackingId":"f7800006-5555-4555-8555-555555555555"}],"city":[],"tracking":{"town_id":"f7800006-7777-4777-8777-777777777777"},"islands":{"home":[{"id":10,"name":"Earlier Coast","kind":"coast","trackingId":"f7800006-4444-4444-8444-444444444444","x":0,"y":0,"w":12,"h":12}],"city":[]}}'::jsonb,'2026-01-01T00:00:00Z');

set local role authenticated;
select set_config('request.jwt.claim.sub','f7800006-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"sub":"f7800006-1111-4111-8111-111111111111","role":"authenticated"}',true);
do $$
declare
  owner_id uuid := 'f7800006-1111-4111-8111-111111111111';
  town uuid := 'f7800006-3333-4333-8333-333333333333';
  coast uuid := 'f7800006-4444-4444-8444-444444444444';
  marina uuid := 'f7800006-5555-4555-8555-555555555555';
  legacy_marina uuid := 'f7800006-6666-4666-8666-666666666666';
  telemetry_town uuid := 'f7800006-7777-4777-8777-777777777777';
  new_coast uuid := 'f7800006-9999-4999-8999-999999999999';
  checkpoint jsonb;
  observations jsonb;
  current_version integer;
begin
  select state into strict checkpoint from public.towns where id=town;
  checkpoint := jsonb_set(checkpoint,'{islands,home}',checkpoint #> '{islands,home}' || jsonb_build_array(
    checkpoint #> '{islands,home,0}',
    '{"id":12,"kind":"coast","trackingId":"f7800006-4444-4444-8444-444444444444","x":40,"y":0,"w":12,"h":12}'::jsonb,
    '{"id":13,"kind":"coast","x":999999999999999999999999,"y":0,"w":12,"h":12}'::jsonb,
    '{"id":14,"kind":"coast","x":0,"y":30,"w":1000000000000000000000,"h":12}'::jsonb,
    '{"id":"999999999999999999999999999","kind":"coast","x":0,"y":40,"w":12,"h":12}'::jsonb));
  checkpoint := jsonb_set(checkpoint,'{islands,city}',jsonb_build_array(
    '{"id":15,"kind":"coast","trackingId":"f7800006-4444-4444-8444-444444444444","x":0,"y":0,"w":12,"h":12}'::jsonb));
  checkpoint := jsonb_set(checkpoint,'{buildings}',checkpoint->'buildings' || jsonb_build_array(
    checkpoint #> '{buildings,0}',
    '{"type":"seafoodshop","x":99999999999999999999999,"y":1,"cust":999999999999999999999999}'::jsonb,
    '{"type":"beachhome","x":3,"y":3,"cust":999999999999999999999999}'::jsonb));
  current_version:=public.save_town(town,1,checkpoint,p_coins=>100);
  if (select count(*) from public.town_locations where town_id=town)<>2
    or not exists(select 1 from public.town_locations where town_id=town and location_id=10 and tracking_id=coast)
    or not exists(select 1 from public.town_locations where town_id=town and location_id=11 and tracking_id is null)
    or (select count(*) from public.town_location_buildings where town_id=town)<>3
    or not exists(select 1 from public.town_location_buildings where town_id=town and tracking_id=marina and customer_count=3 and revenue_coins=12)
  then raise exception 'Coast malformed/duplicate checkpoint projection failed'; end if;

  observations := jsonb_build_array(
    jsonb_build_object('id','f7800006-aaaa-4aaa-8aaa-aaaaaaaaaaaa','town_id',telemetry_town,'kind','customer_payment','game_day',1,'game_time',1,'occurred_at',now(),'data',jsonb_build_object('building_id',marina,'amount',4)),
    jsonb_build_object('id','f7800006-bbbb-4bbb-8bbb-bbbbbbbbbbbb','town_id',telemetry_town,'kind','customer_payment','game_day',1,'game_time',2,'occurred_at',now(),'data',jsonb_build_object('building_id',legacy_marina,'amount',3)),
    jsonb_build_object('id','f7800006-cccc-4ccc-8ccc-cccccccccccc','town_id',telemetry_town,'kind','location_built','game_day',1,'game_time',3,'occurred_at',now(),'data',jsonb_build_object('location','clover_coast','location_id',new_coast)),
    jsonb_build_object('id','f7800006-dddd-4ddd-8ddd-dddddddddddd','town_id',telemetry_town,'kind','tourism_visit','game_day',1,'game_time',4,'occurred_at',now(),'data',jsonb_build_object('location_id',upper(coast::text),'amount',4)),
    jsonb_build_object('id','f7800006-eeee-4eee-8eee-eeeeeeeeeeee','town_id',telemetry_town,'kind','tourism_visit','game_day',1,'game_time',5,'occurred_at',now(),'data','{"location_id":"invalid"}'::jsonb));
  perform public.ingest_gameplay(telemetry_town,observations,owner_id);
  perform public.ingest_gameplay(telemetry_town,observations,owner_id);
  if (select count(*) from public.gameplay_events where town_id=telemetry_town)<>5
    or (select count(*) from public.town_location_tourism_history where tracking_town_id=telemetry_town)<>3
    or not exists(select 1 from public.town_location_tourism_history where town_id=town and kind='customer_payment' and location_tracking_id=coast and amount_coins=4)
    or not exists(select 1 from public.town_location_tourism_history where town_id=town and kind='location_built' and location_tracking_id=new_coast and location_name='Clover Coast')
    or not exists(select 1 from public.town_location_tourism_history where town_id=town and kind='tourism_visit' and location_tracking_id=coast)
    or exists(select 1 from public.town_location_tourism_history where event_id='f7800006-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
  then raise exception 'Coast payment attribution, untracked legacy ingestion or pre-save fallback failed'; end if;
  perform public.restore_town(town,1,current_version);
  if (select count(*) from public.town_locations where town_id=town)<>2
    or (select count(*) from public.town_location_buildings where town_id=town)<>2
    or (select count(*) from public.town_location_tourism_history where tracking_town_id=telemetry_town)<>3
  then raise exception 'Coast restore or retained history failed'; end if;
  perform set_config('request.jwt.claim.sub','f7800006-2222-4222-8222-222222222222',true);
  perform set_config('request.jwt.claims','{"sub":"f7800006-2222-4222-8222-222222222222","role":"authenticated"}',true);
  if exists(select 1 from public.town_locations) or exists(select 1 from public.town_location_buildings)
    or exists(select 1 from public.town_location_tourism_history) then raise exception 'Coast owner isolation failed'; end if;
end $$;
reset role;
do $$
begin
  if has_table_privilege('anon','public.town_locations','SELECT')
    or has_table_privilege('anon','public.town_location_tourism_history','SELECT')
    or has_function_privilege('authenticated','pigcity_private.coast_checkpoint_locations(jsonb)','EXECUTE')
  then raise exception 'Coast owner/private helper privileges failed'; end if;
end $$;
rollback;
select 'PASS rollback-only coast projection and telemetry' verification,
  (select count(*) from auth.users where id in ('f7800006-1111-4111-8111-111111111111','f7800006-2222-4222-8222-222222222222')) as residual_accounts,
  (select count(*) from public.towns where id in ('f7800006-3333-4333-8333-333333333333','f7800006-8888-4888-8888-888888888888')) as residual_towns,
  (select count(*) from public.gameplay_events where town_id='f7800006-7777-4777-8777-777777777777') as residual_events;

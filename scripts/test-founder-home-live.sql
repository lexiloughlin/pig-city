-- Authorized project administrator only. Synthetic accounts, checkpoint and journal entries roll back.
begin;
insert into auth.users (id, email) values
  ('f7800001-1111-4111-8111-111111111111', 'pigcity-founder-home-a@example.invalid'),
  ('f7800001-2222-4222-8222-222222222222', 'pigcity-founder-home-b@example.invalid');
insert into public.towns (id, player_id, name, state) values
  ('f7800001-3333-4333-8333-333333333333', 'f7800001-1111-4111-8111-111111111111', 'Founder cottage fixture',
  '{"schema":8,"coins":80,"hay":12,"water":12,"veg":6,"buildings":[],"pigs":[{"id":9,"name":"Lexi","mainPig":"local:test","trackingId":"f7800001-4444-4444-8444-444444444444","preset_code":"lexi_founder_v1"}],"city":[],"poops":[]}'::jsonb);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f7800001-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claims', '{"sub":"f7800001-1111-4111-8111-111111111111","role":"authenticated"}', true);
do $$
declare
  town uuid := 'f7800001-3333-4333-8333-333333333333';
  resident uuid := 'f7800001-4444-4444-8444-444444444444';
  cottage uuid := 'f7800001-5555-4555-8555-555555555555';
  telemetry_town uuid := 'f7800001-6666-4666-8666-666666666666';
  owner_id uuid := 'f7800001-1111-4111-8111-111111111111';
  previous jsonb;
  next_version integer;
  events jsonb;
begin
  if exists(select 1 from public.town_founder_homes where town_id=town)
    or (select count(*) from public.interior_templates where building_key='lexi-cottage') <> 9
    or (select count(*) from public.interior_template_slots where building_key='lexi-cottage') <> 43
  then raise exception 'Founder home catalog or empty older-save projection failed'; end if;
  select state into previous from public.towns where id=town;
  next_version := public.save_town(town,1,jsonb_set(previous,'{buildings}',jsonb_build_array(jsonb_build_object(
    'type','lexi-cottage','trackingId',cottage,'x',8,'y',8,'lvl',1,'house',jsonb_build_object('items',jsonb_build_array()),
    'lexiHome',jsonb_build_object('version',1,'preset','lexi_founder_v1','residentTrackingId',resident)))));
  if (select count(*) from public.town_founder_homes
      where town_id=town and building_id=cottage and resident_tracking_id=resident and citizen_id=9 and capacity=1 and furniture_count=0) <> 1
  then raise exception 'Founder home current reservation projection failed'; end if;
  events := jsonb_build_array(jsonb_build_object('id',cottage,'town_id',telemetry_town,'kind','founder_home_granted','entity_id',resident,
    'game_day',1,'game_time',10,'occurred_at',now(),'data',jsonb_build_object('building_id',cottage,'preset','lexi_founder_v1','amount',0)));
  perform public.ingest_gameplay(telemetry_town,events,owner_id);
  perform public.ingest_gameplay(telemetry_town,events,owner_id);
  if (select count(*) from public.gameplay_founder_home_history where town_id=telemetry_town and building_id=cottage) <> 1
  then raise exception 'Founder home telemetry retry failed'; end if;
  perform set_config('request.jwt.claim.sub', 'f7800001-2222-4222-8222-222222222222', true);
  perform set_config('request.jwt.claims', '{"sub":"f7800001-2222-4222-8222-222222222222","role":"authenticated"}', true);
  if exists(select 1 from public.town_founder_homes) or exists(select 1 from public.gameplay_founder_home_history)
  then raise exception 'Founder home owner isolation failed'; end if;
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub',owner_id,'role','authenticated')::text, true);
  perform public.save_town(town,next_version,previous);
  if exists(select 1 from public.town_founder_homes where town_id=town)
    or (select count(*) from public.gameplay_founder_home_history where town_id=telemetry_town) <> 1
  then raise exception 'Founder home older-checkpoint restore or journal retention failed'; end if;
end $$;

reset role;
do $$
begin
  if has_table_privilege('anon','public.town_founder_homes','SELECT')
    or has_table_privilege('anon','public.gameplay_founder_home_history','SELECT')
    or has_table_privilege('authenticated','public.founder_home_presets','DELETE')
    or not has_table_privilege('authenticated','public.town_founder_homes','SELECT')
    or not has_table_privilege('authenticated','public.gameplay_founder_home_history','SELECT')
  then raise exception 'Founder home role grants failed'; end if;
end $$;
rollback;
select 'PASS rollback-only founder cottage' as verification,
  (select count(*) from auth.users where id in ('f7800001-1111-4111-8111-111111111111','f7800001-2222-4222-8222-222222222222')) as residual_accounts,
  (select count(*) from public.towns where id='f7800001-3333-4333-8333-333333333333') as residual_towns,
  (select count(*) from public.gameplay_events where town_id='f7800001-6666-4666-8666-666666666666') as residual_events;

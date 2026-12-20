-- Authorized project administrator only. The isolated accounts, checkpoints and events roll back.
begin;
insert into auth.users(id,email) values
  ('f7800004-1111-4111-8111-111111111111','pigcity-city-layout-a@example.invalid'),
  ('f7800004-2222-4222-8222-222222222222','pigcity-city-layout-b@example.invalid');
insert into public.towns(id,player_id,name,state,coins,building_count) values
  ('f7800004-3333-4333-8333-333333333333','f7800004-1111-4111-8111-111111111111','Island test',
  '{"schema":8,"coins":1000,"hay":12,"water":12,"veg":6,"clock":0,"time":0,"pigs":[],"buildings":[{"type":"tree","x":1,"y":1,"trackingId":"f7800004-4444-4444-8444-444444444444"}],"city":[],"islands":{"home":[{"kind":"town","id":10,"x":-14,"y":0,"w":14,"h":14,"name":"Old Island"}],"city":[]},"hoods":{"home":[{"id":11,"island":10,"name":"Old Island"}],"city":[]}}'::jsonb,1000,1);

set local role authenticated;
select set_config('request.jwt.claim.sub','f7800004-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"sub":"f7800004-1111-4111-8111-111111111111","role":"authenticated"}',true);
do $$
declare
  owner_id uuid := 'f7800004-1111-4111-8111-111111111111';
  other_id uuid := 'f7800004-2222-4222-8222-222222222222';
  town uuid := 'f7800004-3333-4333-8333-333333333333';
  old_building uuid := 'f7800004-4444-4444-8444-444444444444';
  island uuid := 'f7800004-5555-4555-8555-555555555555';
  telemetry_town uuid := 'f7800004-6666-4666-8666-666666666666';
  new_building uuid := 'f7800004-7777-4777-8777-777777777777';
  bad_island uuid := 'f7800004-8888-4888-8888-888888888888';
  wrong_version uuid := 'f7800004-9999-4999-8999-999999999999';
  previous jsonb;
  checkpoint jsonb;
  layout jsonb;
  observation jsonb;
  malformed jsonb;
  first_version integer;
  current_version integer;
begin
  if (select count(*) from public.city_layout_definitions where design_version=1 and width=14 and height=14 and map='home') <> 5
    or exists(select 1 from public.town_city_layouts where town_id=town)
    or (select count(*) from public.gameplay_city_layout_history where town_id=telemetry_town) <> 0
  then raise exception 'Catalog or legacy layout fixture failed'; end if;
  select state into strict previous from public.towns where id=town;

  layout := jsonb_build_object('kind','town','id',20,'trackingId',island,'designCode','rosewood_gardens','designVersion',1,
    'name','New Island','x',16,'y',2,'w',14,'h',14,'rotation',2,'builtDay',1,'builtTime',24.5,'buildCost',425);
  checkpoint := jsonb_set(previous,'{islands,home}',previous #> '{islands,home}' || jsonb_build_array(
    layout, layout,
    layout || jsonb_build_object('id',21,'trackingId',bad_island,'x',1e100::numeric),
    layout || jsonb_build_object('id',22,'trackingId',wrong_version,'designVersion',2),
    layout || '{"id":"23","trackingId":"not-a-uuid","x":{}}'::jsonb));
  checkpoint := jsonb_set(checkpoint,'{hoods,home}',previous #> '{hoods,home}' || jsonb_build_array(
    jsonb_build_object('id',30,'island',20,'name','Renamed Island','x',16,'y',2,'w',14,'h',14),
    '{"id":{},"island":20,"name":"Malformed district"}'::jsonb));
  checkpoint := jsonb_set(checkpoint,'{buildings}',previous->'buildings' || jsonb_build_array(
    jsonb_build_object('type','hutch','x',17,'y',3,'trackingId',new_building,'did',30,'lvl',1)));
  checkpoint := jsonb_set(checkpoint,'{coins}','575'::jsonb);
  first_version := public.save_town(town,1,checkpoint,p_building_count=>2,p_coins=>575);
  if (select count(*) from public.town_city_layouts where town_id=town) <> 1
    or not exists(select 1 from public.town_city_layouts where town_id=town and location_id=island
        and numeric_location_id=20 and design_code='rosewood_gardens' and design_version=1 and map='home'
        and x=16 and y=2 and width=14 and height=14 and rotation=2 and district_id=30 and district_name='Renamed Island'
        and location_name='Renamed Island' and current_building_count=1 and built_day=1 and built_time=24.5 and build_cost=425
        and town_version=first_version)
    or (select count(*) from public.town_buildings where town_id=town and tracking_id in (old_building,new_building)) <> 2
  then raise exception 'Current city layout or existing building projection failed'; end if;

  observation := jsonb_build_object('id',island,'town_id',telemetry_town,'kind','city_layout_built','game_day',1,
    'game_time',24.5,'occurred_at',now(),'data',jsonb_build_object('location_id',island,'numeric_location_id',20,
    'design_code','rosewood_gardens','design_version',1,'map','home','cost',425,'building_count',7,'road_tiles',30,
    'path_tiles',18,'bridge_tiles',3,'rotation',2,'district_id',30,'coordinate_x',16,'coordinate_y',2));
  malformed := observation || jsonb_build_object('id',bad_island,'data',observation->'data' ||
    jsonb_build_object('location_id',bad_island,'building_count',1e100::numeric,'cost','NaN'));
  perform public.ingest_gameplay(telemetry_town,jsonb_build_array(observation,malformed),owner_id);
  perform public.ingest_gameplay(telemetry_town,jsonb_build_array(observation,malformed),owner_id);
  if (select count(*) from public.gameplay_events where town_id=telemetry_town) <> 2
    or (select count(*) from public.gameplay_city_layout_history where town_id=telemetry_town) <> 1
    or not exists(select 1 from public.gameplay_city_layout_history where town_id=telemetry_town and location_id=island
      and numeric_location_id=20 and cost=425 and building_count=7 and road_tiles=30 and path_tiles=18
      and bridge_tiles=3 and rotation=2 and district_id=30 and coordinate_x=16 and coordinate_y=2 and game_time=24.5)
  then raise exception 'City layout observations or retry deduplication failed'; end if;

  current_version := public.restore_town(town,1,first_version);
  if exists(select 1 from public.town_city_layouts where town_id=town)
    or (select count(*) from public.town_buildings where town_id=town and tracking_id=old_building) <> 1
    or (select count(*) from public.gameplay_city_layout_history where town_id=telemetry_town) <> 1
  then raise exception 'Restore of older island layout or history retention failed'; end if;
  perform public.restore_town(town,first_version,current_version);
  if (select count(*) from public.town_city_layouts where town_id=town and location_id=island and numeric_location_id=20) <> 1
  then raise exception 'Restore of versioned island identity failed'; end if;

  perform set_config('request.jwt.claim.sub',other_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other_id,'role','authenticated')::text,true);
  if exists(select 1 from public.town_city_layouts) or exists(select 1 from public.gameplay_city_layout_history)
  then raise exception 'City layouts owner isolation failed'; end if;
  -- The same local/telemetry IDs on a separate account are not shared state or history.
  perform public.ingest_gameplay(telemetry_town,jsonb_build_array(observation || jsonb_build_object('data',observation->'data'||'{"cost":525}'::jsonb)),other_id);
  if (select count(*) from public.gameplay_city_layout_history where town_id=telemetry_town and cost=525) <> 1
  then raise exception 'Independent telemetry owner failed'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
  if (select count(*) from public.gameplay_city_layout_history where town_id=telemetry_town and cost=425) <> 1
    or exists(select 1 from public.gameplay_city_layout_history where town_id=telemetry_town and cost=525)
  then raise exception 'Cross-account telemetry isolation failed'; end if;
end $$;

reset role;
do $$
begin
  if not has_table_privilege('anon','public.city_layout_definitions','SELECT')
    or not has_table_privilege('authenticated','public.city_layout_definitions','SELECT')
    or has_table_privilege('anon','public.city_layout_definitions','INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated','public.city_layout_definitions','INSERT,UPDATE,DELETE')
    or has_table_privilege('anon','public.town_city_layouts','SELECT')
    or has_table_privilege('anon','public.gameplay_city_layout_history','SELECT')
    or not has_table_privilege('authenticated','public.town_city_layouts','SELECT')
    or not has_table_privilege('authenticated','public.gameplay_city_layout_history','SELECT')
    or has_table_privilege('authenticated','public.town_city_layouts','INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated','public.gameplay_city_layout_history','INSERT,UPDATE,DELETE')
  then raise exception 'City layout role grants failed'; end if;
end $$;
rollback;
select 'PASS rollback-only distinct city layout checks' as verification,
  (select count(*) from auth.users where id in ('f7800004-1111-4111-8111-111111111111','f7800004-2222-4222-8222-222222222222')) as residual_accounts,
  (select count(*) from public.towns where id='f7800004-3333-4333-8333-333333333333') as residual_towns,
  (select count(*) from public.gameplay_events where town_id='f7800004-6666-4666-8666-666666666666') as residual_events;

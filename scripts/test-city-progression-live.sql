-- Run against the target after the reviewed Commuter Town migration.
-- Synthetic account and town only, entirely within this rollback-only transaction.
begin;
select set_config('pigcity_probe.owner',gen_random_uuid()::text,true),
       set_config('pigcity_probe.other',gen_random_uuid()::text,true),
       set_config('pigcity_probe.town',gen_random_uuid()::text,true);
select set_config('pigcity_probe.state', $state${
  "schema":8,"coins":80,"hay":12,"water":12,"veg":6,"clock":0,"time":0,"poops":[],
  "buildings":[{"type":"hutch","x":1,"y":1},{"type":"market","x":20,"y":2}],
  "city":[{"type":"office","x":1,"y":2},{"type":"lighthouse","x":3,"y":2},{"type":"marina","x":5,"y":2},{"type":"seafoodshop","x":7,"y":2},{"type":"ct_hayfuturesbank","x":9,"y":2},{"type":"haymill","x":11,"y":2},{"type":"tree","x":13,"y":2}],
  "pigs":[{"id":1,"name":"Probe 1","age":999,"joy":80,"job":{"map":"city","x":1,"y":2}},{"id":2,"name":"Probe 2","age":999,"joy":80,"job":{"map":"city","x":3,"y":2}},{"id":3,"name":"Probe 3","age":999,"joy":80,"job":{"map":"city","x":5,"y":2}},{"id":4,"name":"Probe 4","age":999,"joy":80,"job":{"map":"city","x":7,"y":2}},{"id":5,"name":"Probe 5","age":999,"joy":80,"job":{"map":"city","x":9,"y":2}},{"id":6,"name":"Probe 6","age":999,"joy":80,"job":{"map":"city","x":11,"y":2}},{"id":7,"name":"Probe 7","age":999,"joy":80,"job":{"map":"home","x":20,"y":2}},{"id":8,"name":"Probe 8","age":999,"joy":80,"job":{"map":"city","x":13,"y":2}},{"id":9,"name":"Probe 9","age":999,"joy":80,"job":{"map":"park","x":1,"y":2}},{"id":10,"name":"Probe 10","age":999,"joy":80,"job":{"map":"city","x":21,"y":2}}],
  "stats":{},"progression":{"v":1,"rulesVersion":2,"mode":"sandbox","origin":"new","level":1,"marks":{},"met":{},"done":{},"owned":[],"branches":{},"requests":{"done":0}}
}$state$,true);
do $$
declare
  params jsonb;
  state jsonb:=current_setting('pigcity_probe.state')::jsonb;
begin
  if not exists(select 1 from public.city_level_definitions where level_number=11 and status='active' and definition_version=2) then raise exception 'Commuter definition absent'; end if;
  select r.params into strict params from public.city_level_requirements r where requirement_key='L11.2' and metric='city_commuters' and target=6;
  if pigcity_private.city_metric(state,'city_commuters',params,null,null)<>6 then raise exception 'Commuter metric mismatch'; end if;
  if has_function_privilege('anon','public.sync_city_progression(uuid,integer)','EXECUTE') or not has_function_privilege('authenticated','public.sync_city_progression(uuid,integer)','EXECUTE') or has_function_privilege('authenticated','pigcity_private.city_metric(jsonb,text,jsonb,integer,jsonb)','EXECUTE') or has_table_privilege('authenticated','public.city_progression','INSERT,UPDATE,DELETE') or has_table_privilege('anon','public.city_progression','SELECT') then raise exception 'Progression grants differ'; end if;
end $$;
insert into auth.users(id,email) values
  (current_setting('pigcity_probe.owner')::uuid,current_setting('pigcity_probe.owner') || '@example.invalid'),
  (current_setting('pigcity_probe.other')::uuid,current_setting('pigcity_probe.other') || '@example.invalid');
insert into public.towns(id,player_id,name,state,version,pig_count,building_count,coins)
values (current_setting('pigcity_probe.town')::uuid,current_setting('pigcity_probe.owner')::uuid,'Progression probe',current_setting('pigcity_probe.state')::jsonb,1,10,9,80);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('pigcity_probe.owner'),true);
do $$
declare
  town uuid:=current_setting('pigcity_probe.town')::uuid;
  first_result jsonb;
begin
  if public.sync_city_progression(town,0) <> '{"status":"stale","version":1}'::jsonb then raise exception 'Stale version accepted'; end if;
  first_result:=public.sync_city_progression(town,1);
  if first_result->>'status' <> 'ok' or public.sync_city_progression(town,1)<>first_result then raise exception 'Owner projection/retry mismatch'; end if;
  if not exists(select 1 from public.city_progression p where p.town_id=town and p.definition_version=2 and p.objectives_met ? 'L11.2') then raise exception 'Commuter objective missing from owner projection'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('pigcity_probe.other'),true);
do $$
declare town uuid:=current_setting('pigcity_probe.town')::uuid;
begin
  if exists(select 1 from public.city_progression where town_id=town) then raise exception 'Another owner can read the projection'; end if;
  begin
    perform public.sync_city_progression(town,1);
    raise exception 'Another owner can synchronize the town';
  exception when raise_exception then
    if sqlerrm not like 'not_found:%' then raise; end if;
  end;
end $$;
reset role;
rollback;

select 'PASS rollback-only City Journey progression and role checks' as verification;

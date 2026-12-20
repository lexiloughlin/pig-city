-- Rules version 2. No town checkpoint, reward claim or existing unlock is rewritten.
-- The sync RPC evaluates these metrics from its accepted town version under its existing owner checks.
create or replace function pigcity_private.city_metric(p_state jsonb, p_metric text, p_params jsonb, p_xp integer, p_tiers jsonb)
returns numeric
language plpgsql immutable set search_path = '' as $$
declare
  v_types text[];
  v_population numeric;
  v_number numeric;
begin
  if pg_catalog.jsonb_typeof(p_params -> 'types') = 'array' then
    select coalesce(pg_catalog.array_agg(t), array[]::text[]) into v_types from pg_catalog.jsonb_array_elements_text(p_params -> 'types') t;
  end if;
  select pg_catalog.count(*) into v_population from pigcity_private.city_pigs(p_state);

  case p_metric
    when 'population' then return v_population;
    when 'building_count' then
      return (select pg_catalog.count(*) from pigcity_private.city_buildings(p_state) b
        where (v_types is null or b.building_type = any (v_types))
          and (p_params ->> 'map' is distinct from 'city' or b.place = 2)
          and b.lvl >= case when pg_catalog.jsonb_typeof(p_params -> 'min_level') = 'number' then (p_params ->> 'min_level')::numeric else 1 end);
    when 'distinct_types' then
      return (select pg_catalog.count(distinct b.building_type) from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types));
    when 'upgrade_levels' then
      return (select coalesce(pg_catalog.sum(b.lvl - 1), 0) from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types));
    when 'coverage' then
      select coalesce(pg_catalog.sum(1 + (b.lvl - 1) * 0.5), 0) into v_number from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types);
      return least(999, pg_catalog.floor(100 * v_number
        * case when pg_catalog.jsonb_typeof(p_params -> 'per') = 'number' then (p_params ->> 'per')::numeric else 1 end
        / greatest(1, v_population)));
    when 'housing_capacity', 'housing_coverage' then
      select coalesce(pg_catalog.sum((array[4, 6, 8])[b.lvl]), 0) into v_number from pigcity_private.city_buildings(p_state) b
        where b.place = 1 and b.building_type = 'hutch';
      if p_metric = 'housing_capacity' then return v_number; end if;
      return least(999, pg_catalog.floor(100 * v_number / greatest(1, v_population)));
    when 'happiness_avg' then
      return (select coalesce(pg_catalog.floor(pg_catalog.avg((p.pig ->> 'joy')::numeric)), 0) from pigcity_private.city_pigs(p_state) p
        where pg_catalog.jsonb_typeof(p.pig -> 'joy') = 'number');
    when 'city_commuters' then
      return (select count(distinct p.pig -> 'id')
        from pigcity_private.city_pigs(p_state) p
        where jsonb_typeof(p.pig -> 'id') = 'number'
          and p.pig #>> '{job,map}' = 'city'
          and jsonb_typeof(p.pig #> '{job,x}') = 'number'
          and jsonb_typeof(p.pig #> '{job,y}') = 'number'
          and exists (select 1 from pigcity_private.city_buildings(p_state) b
            where b.place = 2 and b.building_type = any(v_types)
              and b.building -> 'x' = p.pig #> '{job,x}'
              and b.building -> 'y' = p.pig #> '{job,y}'));
    when 'employed' then
      return (select pg_catalog.count(*) from pigcity_private.city_pigs(p_state) p where pg_catalog.jsonb_typeof(p.pig -> 'job') = 'object');
    when 'employment_rate' then
      return (select case when pg_catalog.count(*) = 0 then 0
          else pg_catalog.floor(100 * pg_catalog.count(*) filter (where pg_catalog.jsonb_typeof(p.pig -> 'job') = 'object')::numeric / pg_catalog.count(*)) end
        from pigcity_private.city_pigs(p_state) p
        where pg_catalog.jsonb_typeof(p.pig -> 'age') = 'number' and (p.pig ->> 'age')::numeric >= 90);
    when 'stat' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'stats' -> (p_params ->> 'key')) = 'number'
        then greatest(0, pg_catalog.floor((p_state -> 'stats' ->> (p_params ->> 'key'))::numeric)) else 0 end;
    when 'goals_done' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'goalsDone') = 'array' then pg_catalog.jsonb_array_length(p_state -> 'goalsDone') else 0 end;
    when 'list_total' then
      return (select coalesce(pg_catalog.sum(case when pg_catalog.jsonb_typeof(p_state #> keys.path) = 'array'
          then pg_catalog.jsonb_array_length(p_state #> keys.path) else 0 end), 0)
        from (select (select pg_catalog.array_agg(k) from pg_catalog.jsonb_array_elements_text(one) k) as path
          from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_params -> 'paths') = 'array' then p_params -> 'paths' else '[]'::jsonb end) one) keys);
    when 'furniture_items' then
      return (select coalesce(pg_catalog.sum(case
          when pg_catalog.jsonb_typeof(b -> 'house' -> 'items') = 'array' then pg_catalog.jsonb_array_length(b -> 'house' -> 'items')
          when pg_catalog.jsonb_typeof(b -> 'room' -> 'items') = 'array' then pg_catalog.jsonb_array_length(b -> 'room' -> 'items')
          else 0 end), 0)
        from (
          select e as b from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_state -> 'buildings') = 'array' then p_state -> 'buildings' else '[]'::jsonb end) e
          union all
          select e from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_state -> 'city') = 'array' then p_state -> 'city' else '[]'::jsonb end) e
        ) homes where pg_catalog.jsonb_typeof(b) = 'object');
    when 'coins' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'coins') = 'number' then pg_catalog.floor((p_state ->> 'coins')::numeric) else 0 end;
    when 'days' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'clock') = 'number' then pg_catalog.floor((p_state ->> 'clock')::numeric / 240) + 1 else 1 end;
    when 'requests_done' then
      return case when pg_catalog.jsonb_typeof(p_state #> '{progression,requests,done}') = 'number'
        then greatest(0, pg_catalog.floor((p_state #>> '{progression,requests,done}')::numeric)) else 0 end;
    when 'xp' then return coalesce(p_xp, 0);
    when 'branch_tiers' then
      return (select pg_catalog.count(*) from pg_catalog.jsonb_each_text(coalesce(p_tiers, '{}'::jsonb)) t
        where t.value::numeric >= case when pg_catalog.jsonb_typeof(p_params -> 'min_tier') = 'number' then (p_params ->> 'min_tier')::numeric else 1 end);
    else return 0;
  end case;
end $$;

update public.city_level_definitions set definition_version = 2;
update public.city_level_definitions set status = 'active' where level_number = 11;
update public.city_unlockables set level_number = 10 where unlock_key = 'building:market';

update public.city_level_requirements r
set metric = v.metric, params = v.params, target = v.target, hint = v.hint
from (values
  ('L11.1', 'population', '{}'::jsonb, 28, 'Make room in homes for four more residents after the Village Charter.'),
  ('L11.2', 'city_commuters', '{"types":["artstudio","artgallery","resorthotel","casino","resortpool","showstage","lighthouse","marina","seafoodshop","cafe","salon","toys","haymill","sizzle-hotpot","lantern-night-market","popcorn-kiosk","clover-produce-stand","diner","police","fire","post","furniture","clothes","store","library","school","bank","office","factory","market","sushi","dealer","pcse","bbb","squealtopia","finoffice","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","ct_hayfuturesbank","ct_wheekcapital","ct_squeaklaw","ct_carrotinsurance","ct_cavytrust","ct_pelletlogistics","ct_timothytech","ct_masakiinvest","ct_oxbowrealty","ct_parsleypharma","ct_whiskermedia","ct_burrowmortgage","ct_veggiewheekfoods","ct_hutchholdings","ct_bronsonenergy","ct_nibbleanalytics","ct_cheekycloud","ct_haystackexchange","ct_guineagrid","ct_snoutconsulting","ct_adampartners","ct_popcornlabs","ct_lettucelogistics","ct_cozycavyreit","ct_pokepayments","ct_tokitelecom","ct_mochiventures","ct_misosoupfoods","ct_pigcivictower","ct_pigcitycapital"]}'::jsonb, 6, 'Open the resident card to assign a job. The starter Wheek Tech HQ has four positions and a Veggie Market adds three.'),
  ('L11.3', 'building_count', '{"types":["factory","market"],"map":"city"}'::jsonb, 1, 'Place a Veggie Market in Job City after earning the Village Charter. An existing Hay Factory also counts.'),
  ('L11.4', 'list_total', '{"paths":[["roads","home"],["roads","city"]]}'::jsonb, 30, 'Use the Road tool in Home Town or Job City. Tiles from both maps count.')
) as v(key, metric, params, target, hint)
where r.requirement_key = v.key;

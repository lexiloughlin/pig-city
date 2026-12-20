-- Run against an isolated PostgreSQL database after applying the Pig City migrations.
-- All fixture writes roll back. This suite does not depend on hosted saves.
begin;

do $$
declare catalog_table text;
begin
  for catalog_table in select unnest(array[
    'furniture_definitions', 'furniture_artwork', 'interior_templates',
    'interior_template_furniture', 'interior_template_slots'
  ]) loop
    if not exists (select 1 from pg_class where oid = ('public.' || catalog_table)::regclass and relrowsecurity) then
      raise exception 'Missing RLS on %', catalog_table;
    end if;
    if not has_table_privilege('anon', 'public.' || catalog_table, 'select')
      or not has_table_privilege('authenticated', 'public.' || catalog_table, 'select')
      or has_table_privilege('anon', 'public.' || catalog_table, 'insert,update,delete,truncate,references,trigger')
      or has_table_privilege('authenticated', 'public.' || catalog_table, 'insert,update,delete,truncate,references,trigger') then
      raise exception 'Unexpected catalog privileges on %', catalog_table;
    end if;
  end loop;

  if not exists (select 1 from public.furniture_definitions where furniture_key = 'couch'
      and tile_width = 2 and tile_depth = 1 and price_coins = 25 and interaction_kind = 'sleep') then
    raise exception 'Legacy couch metadata changed';
  end if;
  if not exists (select 1 from public.furniture_artwork where furniture_key = 'gingham-bed'
      and variant_key = 'default' and revision = 1) then
    raise exception 'Existing illustrated furniture mapping missing';
  end if;
  if exists (
    select 1 from unnest(array['hutch','townhouse','mochibakery','misomarket','artstudio','artgallery']) as venue(building)
    cross join generate_series(1, 3) as levels(level)
    where not exists (select 1 from public.interior_templates t where t.building_key = venue.building
      and t.building_level = levels.level and t.revision = 1)
  ) then
    raise exception 'Expected residential, commercial and specialty templates across all levels';
  end if;
  if exists (
    select 1 from public.interior_template_slots s join public.interior_templates t
      using (building_key, building_level, room_key, revision)
    where s.position_x >= t.grid_width or s.position_y >= t.grid_height
  ) then
    raise exception 'Template anchor outside its room';
  end if;
  begin
    insert into public.interior_template_slots (
      building_key, building_level, room_key, revision, slot_key, furniture_key,
      position_x, position_y, rotation, scale, layer, sort_order
    ) select building_key, building_level, room_key, revision, 'invalid-fixture', 'prop-not-approved',
      0, 0, 0, 1, 'floor', 30000 from public.interior_templates limit 1;
    raise exception 'Unapproved furniture placement was allowed';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.furniture_artwork (furniture_key, variant_key, revision, sprite_path, anchor_y)
      values ('couch', 'external', 1, 'https://not-a-game-asset.example/sprite.png', 0.8);
    raise exception 'External artwork URL was allowed';
  exception when check_violation then null;
  end;
end;
$$;

insert into auth.users (id, email) values
  ('71200000-0000-4000-8000-000000000001', 'interior-owner@example.invalid'),
  ('71200000-0000-4000-8000-000000000002', 'interior-neighbor@example.invalid');
insert into public.towns (id, player_id, state) values
  ('71200000-0000-4000-8000-000000000003', '71200000-0000-4000-8000-000000000001',
   '{"pigs":[],"coins":440,"buildings":[{"id":12,"type":"hutch","lvl":2,"house":{"items":[{"id":"saved-couch","k":"couch","x":2,"y":3,"r":1,"customFinish":"sage"}]}},{"id":19,"type":"mochibakery","room":{"items":[{"k":"pastry","x":3,"y":2}]}}]}'),
  ('71200000-0000-4000-8000-000000000004', '71200000-0000-4000-8000-000000000002',
   '{"pigs":[],"buildings":[]}');

set local role anon;
do $$ begin
  if (select count(*) from public.interior_template_slots) = 0
    or (select count(*) from public.furniture_artwork) = 0 then raise exception 'Signed-out catalog read failed';
  end if;
  if exists (select 1 from public.towns where id = '71200000-0000-4000-8000-000000000003') then
    raise exception 'Signed-out user saw a private town';
  end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '71200000-0000-4000-8000-000000000001', true);
do $$
declare town uuid := '71200000-0000-4000-8000-000000000003';
  saved jsonb;
  changed jsonb;
  accepted_version integer;
begin
  select state into strict saved from public.towns where id = town;
  if saved #>> '{buildings,0,house,items,0,id}' <> 'saved-couch'
    or saved #>> '{buildings,1,room,items,0,k}' <> 'pastry' then
    raise exception 'Legacy save was not loaded';
  end if;
  changed := jsonb_set(saved, '{buildings,0,house,items,0,x}', '4');
  accepted_version := public.save_town(town, 1, changed);
  if accepted_version <> 2
    or (select state from public.town_versions where town_id = town and version = 1) is distinct from saved
    or (select state from public.town_versions where town_id = town and version = 2) is distinct from changed then
    raise exception 'Existing save/history path failed to keep furniture metadata';
  end if;
  accepted_version := public.restore_town(town, 1);
  if accepted_version <> 3
    or (select state from public.towns where id = town) is distinct from saved then
    raise exception 'Existing restore did not recover the original layout';
  end if;
  begin
    update public.furniture_definitions set price_coins = 0 where furniture_key = 'couch';
    raise exception 'Player modified shared reference data';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '71200000-0000-4000-8000-000000000002', true);
do $$ begin
  if (select count(*) from public.interior_templates) = 0 then raise exception 'Other account cannot read the shared catalog'; end if;
  if exists (select 1 from public.towns where id = '71200000-0000-4000-8000-000000000003')
    or exists (select 1 from public.town_versions where town_id = '71200000-0000-4000-8000-000000000003') then
    raise exception 'Other account read a private town or layout history';
  end if;
end $$;
reset role;

rollback;
select 'PASS interior catalog keys, templates, constraints, grants, legacy save/restore, and town isolation';

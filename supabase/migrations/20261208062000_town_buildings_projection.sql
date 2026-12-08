-- Read-side projection of tracked building instances from accepted checkpoints.
-- The checkpoint remains authoritative until buildings have a transactional writer.
create table public.town_buildings (
  town_id uuid not null references public.towns(id) on delete cascade,
  tracking_id uuid not null,
  building_type text not null check (length(building_type) between 1 and 100),
  map text not null check (map in ('home', 'city', 'park')),
  x numeric not null check (x between -9007199254740991 and 9007199254740991),
  y numeric not null check (y between -9007199254740991 and 9007199254740991),
  level integer not null check (level between 1 and 1000),
  rotation smallint check (rotation between 0 and 3),
  district_id bigint check (district_id between 0 and 9007199254740991),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (town_id, tracking_id)
);

create index town_buildings_town_map_type
  on public.town_buildings (town_id, map, building_type);

comment on table public.town_buildings is
  'Current tracked buildings projected from the accepted cloud checkpoint. Not an authoritative property registry or construction history.';
comment on column public.town_buildings.tracking_id is
  'Existing stable building UUID from the checkpoint; buildings without one are not assigned a new database identity.';
comment on column public.town_buildings.district_id is
  'Checkpoint district reference only; no relational district or island foreign key exists yet.';

alter table public.town_buildings enable row level security;
revoke all on public.town_buildings from public, anon, authenticated;
grant select on public.town_buildings to authenticated;

create policy town_buildings_owner_read on public.town_buildings for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

-- Bound numeric parsing so malformed legacy coordinates cannot abort a town save.
create function pigcity_private.checkpoint_building_number(
  p_value jsonb, p_min numeric, p_max numeric
) returns numeric
language sql immutable set search_path = '' as $$
  select case
    when pg_catalog.jsonb_typeof(p_value) <> 'number' then null
    when pg_catalog.length(p_value::text) > 80 then null
    when pg_catalog.strpos(pg_catalog.lower(p_value::text), 'e') > 0
      and (
        pg_catalog.length((pg_catalog.regexp_match(pg_catalog.lower(p_value::text), 'e([+-]?[0-9]+)$'))[1]) > 4
        or (pg_catalog.regexp_match(pg_catalog.lower(p_value::text), 'e([+-]?[0-9]+)$'))[1]::integer not between -1000 and 1000
      ) then null
    else case
      when p_value::numeric between p_min and p_max then p_value::numeric
    end
  end;
$$;

create function pigcity_private.project_town_buildings(p_town_id uuid, p_state jsonb)
returns void
language plpgsql set search_path = '' as $$
begin
  with source as (
    select 1 as map_order, 'home'::text as map, building, ordinal
    from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'buildings') = 'array'
        then p_state -> 'buildings' else '[]'::jsonb end
    ) with ordinality as items(building, ordinal)
    union all
    select 2, 'city'::text, building, ordinal
    from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'city') = 'array'
        then p_state -> 'city' else '[]'::jsonb end
    ) with ordinality as items(building, ordinal)
    union all
    select 3, 'park'::text, building, ordinal
    from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'park') = 'object'
          and pg_catalog.jsonb_typeof(p_state -> 'park' -> 'rides') = 'array'
        then p_state -> 'park' -> 'rides' else '[]'::jsonb end
    ) with ordinality as items(building, ordinal)
  ), parsed as (
    select s.map_order, s.map, s.ordinal,
      case when s.building ->> 'trackingId' ~*
        '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        then (s.building ->> 'trackingId')::uuid end as tracking_id,
      s.building ->> 'type' as building_type,
      numbers.x, numbers.y,
      case
        when numbers.level = pg_catalog.trunc(numbers.level) then numbers.level::integer
        else 1
      end as level,
      case
        when numbers.rotation between 0 and 3
          and numbers.rotation = pg_catalog.trunc(numbers.rotation)
          then numbers.rotation::smallint
      end as rotation,
      case
        when numbers.district_id = pg_catalog.trunc(numbers.district_id)
          then numbers.district_id::bigint
      end as district_id
    from source s
    cross join lateral (
      select
        pigcity_private.checkpoint_building_number(s.building -> 'x', -9007199254740991, 9007199254740991) as x,
        pigcity_private.checkpoint_building_number(s.building -> 'y', -9007199254740991, 9007199254740991) as y,
        pigcity_private.checkpoint_building_number(s.building -> 'lvl', 1, 1000) as level,
        pigcity_private.checkpoint_building_number(s.building -> 'rot', 0, 3) as rotation,
        pigcity_private.checkpoint_building_number(s.building -> 'did', 0, 9007199254740991) as district_id
    ) numbers
    where pg_catalog.jsonb_typeof(s.building) = 'object'
      and pg_catalog.jsonb_typeof(s.building -> 'trackingId') = 'string'
      and s.building ->> 'trackingId' ~*
        '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      and pg_catalog.jsonb_typeof(s.building -> 'type') = 'string'
      and pg_catalog.length(s.building ->> 'type') between 1 and 100
      and numbers.x is not null and numbers.y is not null
  ), buildings as materialized (
    select distinct on (tracking_id)
      tracking_id, building_type, map, x, y, level, rotation, district_id
    from parsed
    order by tracking_id, map_order, ordinal
  ), synced as (
    insert into public.town_buildings as current (
      town_id, tracking_id, building_type, map, x, y, level, rotation, district_id
    )
    select p_town_id, tracking_id, building_type, map, x, y, level, rotation, district_id
    from buildings
    on conflict (town_id, tracking_id) do update set
      building_type = excluded.building_type, map = excluded.map,
      x = excluded.x, y = excluded.y, level = excluded.level,
      rotation = excluded.rotation, district_id = excluded.district_id,
      updated_at = now()
    where (current.building_type, current.map, current.x, current.y, current.level, current.rotation, current.district_id)
      is distinct from
          (excluded.building_type, excluded.map, excluded.x, excluded.y, excluded.level, excluded.rotation, excluded.district_id)
  )
  delete from public.town_buildings b
  where b.town_id = p_town_id
    and not exists (select 1 from buildings current where current.tracking_id = b.tracking_id);
end;
$$;

create function pigcity_private.sync_cloud_town_buildings()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pigcity_private.project_town_buildings(new.id, new.state);
  return new;
end;
$$;

revoke all on function pigcity_private.checkpoint_building_number(jsonb, numeric, numeric) from public, anon, authenticated;
revoke all on function pigcity_private.project_town_buildings(uuid, jsonb) from public, anon, authenticated;
revoke all on function pigcity_private.sync_cloud_town_buildings() from public, anon, authenticated;

create trigger towns_project_buildings_first_checkpoint
after insert on public.towns
for each row execute function pigcity_private.sync_cloud_town_buildings();

create trigger towns_project_buildings_changed_checkpoint
after update of state on public.towns
for each row when (old.state is distinct from new.state)
execute function pigcity_private.sync_cloud_town_buildings();

-- Backfill from current checkpoints only. Historical building activity remains
-- in gameplay_events and is not reconstructed from the current save.
do $$
declare
  existing record;
begin
  for existing in select id, state from public.towns loop
    perform pigcity_private.project_town_buildings(existing.id, existing.state);
  end loop;
end;
$$;

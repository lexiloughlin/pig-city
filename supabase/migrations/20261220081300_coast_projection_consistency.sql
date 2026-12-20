-- Preserve accepted saves and coast telemetry history while preventing malformed
-- checkpoint integers and duplicate projection identities from blocking a save.
-- New customer-payment observations choose a single matching town with a tracked
-- coast; legacy untracked coasts remain visible in the current projection.

create function pigcity_private.coast_checkpoint_integer(p_value jsonb,p_min bigint,p_max bigint)
returns bigint language sql immutable set search_path = '' as $$
  select case
    when pg_catalog.jsonb_typeof(p_value)='number' then
      case when p_value::numeric between p_min and p_max and p_value::numeric=pg_catalog.trunc(p_value::numeric)
        then p_value::numeric::bigint end
    when pg_catalog.jsonb_typeof(p_value)='string' and pg_catalog.length(p_value #>> '{}')<=21
      and p_value #>> '{}' ~ '^-?[0-9]+$' then
      case when (p_value #>> '{}')::numeric between p_min and p_max then (p_value #>> '{}')::bigint end
  end;
$$;

-- Choose the first valid saved occurrence of each numeric map/location identity,
-- and of each stable tracking UUID. Untracked legacy islands keep their original
-- numeric identities; no UUID is invented.
create function pigcity_private.coast_checkpoint_locations(p_state jsonb)
returns table(map text,location_id bigint,tracking_id uuid,name text,grid_x integer,grid_y integer,width integer,height integer)
language sql immutable set search_path = '' as $$
  with source as (
    select m.map,m.map_order,i.item,i.ordinal
    from (values ('home'::text,1),('city'::text,2)) m(map,map_order)
    cross join lateral pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_state->'islands'->m.map)='array'
      then p_state->'islands'->m.map else '[]'::jsonb end) with ordinality i(item,ordinal)
    where i.item->>'kind'='coast'
  ), parsed as (
    select s.map,s.map_order,s.ordinal,
      pigcity_private.coast_checkpoint_integer(s.item->'id',0,9007199254740991) as location_id,
      case when s.item->>'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        then (s.item->>'trackingId')::uuid end as tracking_id,
      coalesce(nullif(case when pg_catalog.jsonb_typeof(s.item->'name')='string' then left(s.item->>'name',80) end,''),'Clover Coast') as name,
      pigcity_private.coast_checkpoint_integer(s.item->'x',-2147483648,2147483647)::integer as grid_x,
      pigcity_private.coast_checkpoint_integer(s.item->'y',-2147483648,2147483647)::integer as grid_y,
      pigcity_private.coast_checkpoint_integer(s.item->'w',1,100)::integer as width,
      pigcity_private.coast_checkpoint_integer(s.item->'h',1,100)::integer as height
    from source s
  ), numbered as (
    select distinct on (p.map,p.location_id) p.* from parsed p
    where p.location_id is not null and p.grid_x is not null and p.grid_y is not null and p.width is not null and p.height is not null
    order by p.map,p.location_id,p.ordinal
  ), tracked as (
    select n.*,row_number() over(partition by n.tracking_id order by n.map_order,n.ordinal,n.location_id) as tracking_order
    from numbered n
  )
  select t.map,t.location_id,t.tracking_id,t.name,t.grid_x,t.grid_y,t.width,t.height
  from tracked t where t.tracking_id is null or t.tracking_order=1;
$$;

create or replace function pigcity_private.project_town_locations(p_town_id uuid,p_state jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Clear obsolete projections first, including a tracked island moved to another
  -- numeric/map identity, so a valid upsert cannot violate the tracking UUID key.
  delete from public.town_locations l where l.town_id=p_town_id and (
    not exists(select 1 from pigcity_private.coast_checkpoint_locations(p_state) c where c.map=l.map and c.location_id=l.location_id)
    or exists(select 1 from pigcity_private.coast_checkpoint_locations(p_state) c
      where c.tracking_id=l.tracking_id and (c.map,c.location_id) is distinct from (l.map,l.location_id))
  );
  insert into public.town_locations as current(town_id,location_id,tracking_id,definition_code,map,name,grid_x,grid_y,width,height)
  select p_town_id,c.location_id,c.tracking_id,'clover_coast',c.map,c.name,c.grid_x,c.grid_y,c.width,c.height
  from pigcity_private.coast_checkpoint_locations(p_state) c
  on conflict(town_id,map,location_id) do update set tracking_id=excluded.tracking_id,definition_code=excluded.definition_code,
    name=excluded.name,grid_x=excluded.grid_x,grid_y=excluded.grid_y,width=excluded.width,height=excluded.height,updated_at=now()
  where (current.tracking_id,current.definition_code,current.name,current.grid_x,current.grid_y,current.width,current.height)
    is distinct from (excluded.tracking_id,excluded.definition_code,excluded.name,excluded.grid_x,excluded.grid_y,excluded.width,excluded.height);

  with source as (
    select m.map,m.map_order,b.item,b.ordinal
    from (values ('home'::text,'buildings'::text,1),('city'::text,'city'::text,2)) m(map,state_key,map_order)
    cross join lateral pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_state->m.state_key)='array'
      then p_state->m.state_key else '[]'::jsonb end) with ordinality b(item,ordinal)
    where b.item->>'type' in ('lighthouse','marina','seafoodshop','beachhome')
  ), parsed as (
    select s.map,s.map_order,s.ordinal,s.item->>'type' as building_type,
      case when s.item->>'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        then (s.item->>'trackingId')::uuid end as tracking_id,
      pigcity_private.coast_checkpoint_integer(s.item->'x',-2147483648,2147483647)::integer as grid_x,
      pigcity_private.coast_checkpoint_integer(s.item->'y',-2147483648,2147483647)::integer as grid_y,
      coalesce(pigcity_private.coast_checkpoint_integer(s.item->'lvl',1,3)::integer,1) as level,
      case when pg_catalog.jsonb_typeof(s.item->'rev')='number' then greatest(0,(s.item->'rev')::numeric) else 0 end as revenue_coins,
      coalesce(pigcity_private.coast_checkpoint_integer(s.item->'cust',0,2147483647)::integer,0) as customer_count
    from source s
  ), matched as (
    select b.*,l.location_id,
      coalesce(b.tracking_id::text,'legacy:'||b.map||':'||b.grid_x||':'||b.grid_y||':'||b.building_type) as building_key
    from parsed b
    join public.town_locations l on l.town_id=p_town_id and l.map=b.map
      and b.grid_x::bigint between l.grid_x::bigint and l.grid_x::bigint+l.width-1
      and b.grid_y::bigint between l.grid_y::bigint and l.grid_y::bigint+l.height-1
  ), buildings as materialized (
    select distinct on (building_key) * from matched order by building_key,map_order,ordinal,location_id
  ), synced as (
    insert into public.town_location_buildings as current(town_id,map,location_id,building_key,tracking_id,building_type,
      grid_x,grid_y,level,revenue_coins,customer_count)
    select p_town_id,map,location_id,building_key,tracking_id,building_type,grid_x,grid_y,level,revenue_coins,customer_count
    from buildings
    on conflict(town_id,map,location_id,building_key) do update set tracking_id=excluded.tracking_id,
      building_type=excluded.building_type,grid_x=excluded.grid_x,grid_y=excluded.grid_y,level=excluded.level,
      revenue_coins=excluded.revenue_coins,customer_count=excluded.customer_count,updated_at=now()
    where (current.tracking_id,current.building_type,current.grid_x,current.grid_y,current.level,current.revenue_coins,current.customer_count)
      is distinct from (excluded.tracking_id,excluded.building_type,excluded.grid_x,excluded.grid_y,excluded.level,excluded.revenue_coins,excluded.customer_count)
  )
  delete from public.town_location_buildings b where b.town_id=p_town_id
    and not exists(select 1 from buildings v where v.map=b.map and v.location_id=b.location_id and v.building_key=b.building_key);
end;
$$;

-- Location events may precede the save that establishes the new coast projection.
-- Retain the established observation fallback and prefer an actual matching coast.
-- Payments require a real stable tracked coast and deterministic owner/town resolution.
create or replace function pigcity_private.project_coast_tourism_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind not in ('location_built','tourism_visit','customer_payment') then return new; end if;
  if new.kind in ('location_built','tourism_visit') then
    if coalesce(new.data->>'location_id','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return new; end if;
    insert into public.town_location_tourism_events(player_id,event_id,tracking_town_id,town_id,location_tracking_id,location_name,
      kind,entity_id,game_day,game_time,occurred_at,amount_coins)
    select new.player_id,new.event_id,new.town_id,t.id,(new.data->>'location_id')::uuid,coalesce(l.name,'Clover Coast'),
      new.kind,new.entity_id,new.game_day,new.game_time,new.occurred_at,
      case when pg_catalog.jsonb_typeof(new.data->'amount')='number' then greatest(0,(new.data->'amount')::numeric) else 0 end
    from public.towns t left join public.town_locations l on l.town_id=t.id and l.definition_code='clover_coast'
      and l.tracking_id::text=lower(new.data->>'location_id')
    where t.player_id=new.player_id and t.state->'tracking'->>'town_id'=new.town_id::text
    order by (l.tracking_id is null),t.updated_at desc nulls last,t.id limit 1
    on conflict(player_id,event_id) do nothing;
  else
    insert into public.town_location_tourism_events(player_id,event_id,tracking_town_id,town_id,location_tracking_id,location_name,
      kind,entity_id,game_day,game_time,occurred_at,amount_coins)
    select new.player_id,new.event_id,new.town_id,t.id,l.tracking_id,l.name,new.kind,new.entity_id,new.game_day,new.game_time,
      new.occurred_at,case when pg_catalog.jsonb_typeof(new.data->'amount')='number' then greatest(0,(new.data->'amount')::numeric) else 0 end
    from public.towns t join public.town_location_buildings b on b.town_id=t.id
    join public.town_locations l on l.town_id=b.town_id and l.map=b.map and l.location_id=b.location_id
    where t.player_id=new.player_id and t.state->'tracking'->>'town_id'=new.town_id::text
      and b.tracking_id::text=lower(new.data->>'building_id') and l.definition_code='clover_coast' and l.tracking_id is not null
    order by t.updated_at desc nulls last,t.id,b.map,b.location_id limit 1
    on conflict(player_id,event_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function pigcity_private.coast_checkpoint_integer(jsonb,bigint,bigint),
  pigcity_private.coast_checkpoint_locations(jsonb) from public,anon,authenticated;

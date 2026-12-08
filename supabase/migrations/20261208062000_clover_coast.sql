-- Transitional Clover Coast projection. towns.state remains the write authority;
-- these relations make accepted island state and tourism activity reportable.
create table public.location_definitions (
  code text primary key,
  name text not null,
  category text not null,
  version integer not null check (version >= 1),
  required_building_types text[] not null default '{}'::text[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.location_definitions (
  code, name, category, version, required_building_types
) values (
  'clover_coast', 'Clover Coast', 'tourism', 1,
  array['lighthouse', 'marina', 'seafoodshop', 'beachhome']
) on conflict (code) do update set
  name = excluded.name,
  category = excluded.category,
  version = excluded.version,
  required_building_types = excluded.required_building_types,
  updated_at = now();

create table public.town_locations (
  town_id uuid not null references public.towns(id) on delete cascade,
  location_id bigint not null check (location_id >= 0),
  tracking_id uuid,
  definition_code text not null references public.location_definitions(code),
  map text not null check (map in ('home', 'city')),
  name text not null check (char_length(name) between 1 and 80),
  grid_x integer not null,
  grid_y integer not null,
  width integer not null check (width between 1 and 100),
  height integer not null check (height between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (town_id, map, location_id),
  unique (town_id, tracking_id)
);
create index town_locations_town_definition_idx on public.town_locations (town_id, definition_code);

create table public.town_location_buildings (
  town_id uuid not null references public.towns(id) on delete cascade,
  map text not null check (map in ('home', 'city')),
  location_id bigint not null,
  building_key text not null,
  tracking_id uuid,
  building_type text not null,
  grid_x integer not null,
  grid_y integer not null,
  level integer not null check (level between 1 and 3),
  revenue_coins numeric not null check (revenue_coins >= 0 and revenue_coins < 'Infinity'::numeric),
  customer_count integer not null check (customer_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (town_id, map, location_id, building_key),
  foreign key (town_id, map, location_id) references public.town_locations(town_id, map, location_id) on delete cascade
);
create index town_location_buildings_type_idx on public.town_location_buildings (town_id, building_type);

alter table public.location_definitions enable row level security;
alter table public.town_locations enable row level security;
alter table public.town_location_buildings enable row level security;
revoke all on public.location_definitions, public.town_locations, public.town_location_buildings from public, anon, authenticated;
grant select on public.location_definitions, public.town_locations, public.town_location_buildings to authenticated;
create policy location_definitions_read on public.location_definitions
  for select to authenticated using (true);
create policy town_locations_owner_read on public.town_locations
  for select to authenticated using (
    town_id in (select t.id from public.towns t where t.player_id = (select auth.uid()))
  );
create policy town_location_buildings_owner_read on public.town_location_buildings
  for select to authenticated using (
    town_id in (select t.id from public.towns t where t.player_id = (select auth.uid()))
  );

create function pigcity_private.project_town_locations(p_town_id uuid, p_state jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_map text;
begin
  for v_map in select unnest(array['home', 'city']) loop
    with islands as (
      select
        v_map as map,
        (i ->> 'id')::bigint as location_id,
        case when i ->> 'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (i ->> 'trackingId')::uuid end as tracking_id,
        'clover_coast'::text as definition_code,
        case when jsonb_typeof(i -> 'name') = 'string' then i ->> 'name' else 'Clover Coast' end as name,
        (i ->> 'x')::integer as grid_x,
        (i ->> 'y')::integer as grid_y,
        (i ->> 'w')::integer as width,
        (i ->> 'h')::integer as height
      from jsonb_array_elements(
        case when jsonb_typeof(p_state -> 'islands' -> v_map) = 'array'
          then p_state -> 'islands' -> v_map else '[]'::jsonb end
      ) i
      where jsonb_typeof(i) = 'object'
        and coalesce(i ->> 'kind', '') = 'coast'
        and i ->> 'id' ~ '^[0-9]+$'
        and (i ->> 'id')::numeric <= 9007199254740991
        and i ->> 'x' ~ '^-?[0-9]+$'
        and i ->> 'y' ~ '^-?[0-9]+$'
        and i ->> 'w' ~ '^[0-9]+$'
        and i ->> 'h' ~ '^[0-9]+$'
    ), synced as (
      insert into public.town_locations (
        town_id, location_id, tracking_id, definition_code, map, name, grid_x, grid_y, width, height
      )
      select p_town_id, location_id, tracking_id, definition_code, map, name, grid_x, grid_y, width, height
      from islands
      on conflict (town_id, map, location_id) do update set
        tracking_id = excluded.tracking_id,
        definition_code = excluded.definition_code,
        name = excluded.name,
        grid_x = excluded.grid_x,
        grid_y = excluded.grid_y,
        width = excluded.width,
        height = excluded.height,
        updated_at = now()
      where (
        public.town_locations.tracking_id,
        public.town_locations.definition_code,
        public.town_locations.name,
        public.town_locations.grid_x,
        public.town_locations.grid_y,
        public.town_locations.width,
        public.town_locations.height
      ) is distinct from (
        excluded.tracking_id,
        excluded.definition_code,
        excluded.name,
        excluded.grid_x,
        excluded.grid_y,
        excluded.width,
        excluded.height
      )
    )
    delete from public.town_locations current
    where current.town_id = p_town_id
      and current.map = v_map
      and not exists (select 1 from islands next where next.location_id = current.location_id);

    with buildings as (
      select
        l.location_id,
        case
          when b ->> 'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
            then b ->> 'trackingId'
          else 'legacy:' || v_map || ':' || (b ->> 'x') || ':' || (b ->> 'y') || ':' || (b ->> 'type')
        end as building_key,
        case when b ->> 'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
          then (b ->> 'trackingId')::uuid end as tracking_id,
        b ->> 'type' as building_type,
        (b ->> 'x')::integer as grid_x,
        (b ->> 'y')::integer as grid_y,
        case when b ->> 'lvl' ~ '^[1-3]$' then (b ->> 'lvl')::integer else 1 end as level,
        case when jsonb_typeof(b -> 'rev') = 'number' then greatest(0, (b ->> 'rev')::numeric) else 0 end as revenue_coins,
        case when b ->> 'cust' ~ '^[0-9]+$' then (b ->> 'cust')::integer else 0 end as customer_count
      from public.town_locations l
      join lateral jsonb_array_elements(
        case when jsonb_typeof(p_state -> case when v_map = 'city' then 'city' else 'buildings' end) = 'array'
          then p_state -> case when v_map = 'city' then 'city' else 'buildings' end else '[]'::jsonb end
      ) b on true
      where l.town_id = p_town_id
        and l.map = v_map
        and b ->> 'type' in ('lighthouse', 'marina', 'seafoodshop', 'beachhome')
        and (b ->> 'x') ~ '^-?[0-9]+$'
        and (b ->> 'y') ~ '^-?[0-9]+$'
        and (b ->> 'x')::integer between l.grid_x and l.grid_x + l.width - 1
        and (b ->> 'y')::integer between l.grid_y and l.grid_y + l.height - 1
    ), synced as (
      insert into public.town_location_buildings (
        town_id, map, location_id, building_key, tracking_id, building_type,
        grid_x, grid_y, level, revenue_coins, customer_count
      )
      select p_town_id, v_map, location_id, building_key, tracking_id, building_type,
        grid_x, grid_y, level, revenue_coins, customer_count
      from buildings
      on conflict (town_id, map, location_id, building_key) do update set
        tracking_id = excluded.tracking_id,
        building_type = excluded.building_type,
        grid_x = excluded.grid_x,
        grid_y = excluded.grid_y,
        level = excluded.level,
        revenue_coins = excluded.revenue_coins,
        customer_count = excluded.customer_count,
        updated_at = now()
    )
    delete from public.town_location_buildings current
    where current.town_id = p_town_id
      and current.map = v_map
      and not exists (
        select 1 from buildings next
        where next.location_id = current.location_id and next.building_key = current.building_key
      );
  end loop;
end;
$$;

create function pigcity_private.sync_town_locations()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pigcity_private.project_town_locations(new.id, new.state);
  return new;
end;
$$;
revoke all on function pigcity_private.project_town_locations(uuid, jsonb), pigcity_private.sync_town_locations() from public, anon, authenticated;

create trigger towns_project_locations_insert
after insert on public.towns
for each row execute function pigcity_private.sync_town_locations();
create trigger towns_project_locations_update
after update of state on public.towns
for each row execute function pigcity_private.sync_town_locations();

do $$
declare v_town public.towns%rowtype;
begin
  for v_town in select * from public.towns loop
    perform pigcity_private.project_town_locations(v_town.id, v_town.state);
  end loop;
end;
$$;

create table public.town_location_tourism_events (
  player_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null,
  tracking_town_id uuid not null,
  town_id uuid references public.towns(id) on delete set null,
  location_tracking_id uuid not null,
  location_name text not null,
  kind text not null check (kind in ('location_built', 'tourism_visit', 'customer_payment')),
  entity_id text,
  game_day integer not null check (game_day >= 1),
  game_time double precision not null check (game_time >= 0),
  occurred_at timestamptz not null,
  amount_coins numeric not null check (amount_coins >= 0 and amount_coins < 'Infinity'::numeric),
  primary key (player_id, event_id)
);
create index town_location_tourism_events_town_time_idx
  on public.town_location_tourism_events (player_id, location_tracking_id, game_day, game_time);
alter table public.town_location_tourism_events enable row level security;
revoke all on public.town_location_tourism_events from public, anon, authenticated;
grant select on public.town_location_tourism_events to authenticated;
create policy town_location_tourism_events_owner_read
  on public.town_location_tourism_events for select to authenticated
  using (player_id = (select auth.uid()));

create function pigcity_private.project_coast_tourism_event()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_location public.town_locations%rowtype;
  v_town public.towns%rowtype;
begin
  if new.kind not in ('location_built', 'tourism_visit', 'customer_payment') then
    return new;
  end if;

  for v_town in
    select t.*
    from public.towns t
    where t.player_id = new.player_id
      and t.state -> 'tracking' ->> 'town_id' = new.town_id::text
  loop
    if new.kind in ('location_built', 'tourism_visit')
       and new.data ->> 'location_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select l.*
      into v_location
      from public.town_locations l
      where l.town_id = v_town.id
        and l.definition_code = 'clover_coast'
        and l.tracking_id::text = new.data ->> 'location_id'
      limit 1;

      insert into public.town_location_tourism_events (
        player_id, event_id, tracking_town_id, town_id, location_tracking_id, location_name,
        kind, entity_id, game_day, game_time, occurred_at, amount_coins
      ) values (
        new.player_id, new.event_id, new.town_id, v_town.id, (new.data ->> 'location_id')::uuid,
        coalesce(v_location.name, case when v_location.tracking_id is null then 'Clover Coast' else v_location.name end),
        new.kind, new.entity_id, new.game_day, new.game_time, new.occurred_at,
        case when jsonb_typeof(new.data -> 'amount') = 'number' then greatest(0, (new.data ->> 'amount')::numeric) else 0 end
      ) on conflict (player_id, event_id) do nothing;
    elsif new.kind = 'customer_payment' then
      insert into public.town_location_tourism_events (
        player_id, event_id, tracking_town_id, town_id, location_tracking_id, location_name,
        kind, entity_id, game_day, game_time, occurred_at, amount_coins
      )
      select
        new.player_id, new.event_id, new.town_id, v_town.id, l.tracking_id, l.name,
        new.kind, new.entity_id, new.game_day, new.game_time, new.occurred_at,
        case when jsonb_typeof(new.data -> 'amount') = 'number' then greatest(0, (new.data ->> 'amount')::numeric) else 0 end
      from public.town_location_buildings b
      join public.town_locations l
        on l.town_id = b.town_id and l.map = b.map and l.location_id = b.location_id
      where b.town_id = v_town.id
        and b.tracking_id::text = new.data ->> 'building_id'
        and l.definition_code = 'clover_coast'
      on conflict (player_id, event_id) do nothing;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function pigcity_private.project_coast_tourism_event() from public, anon, authenticated;
create trigger gameplay_events_project_coast_tourism
after insert on public.gameplay_events
for each row execute function pigcity_private.project_coast_tourism_event();

insert into public.town_location_tourism_events (
  player_id, event_id, tracking_town_id, town_id, location_tracking_id, location_name,
  kind, entity_id, game_day, game_time, occurred_at, amount_coins
)
select
  e.player_id, e.event_id, e.town_id, t.id, l.tracking_id, l.name,
  e.kind, e.entity_id, e.game_day, e.game_time, e.occurred_at,
  case when jsonb_typeof(e.data -> 'amount') = 'number' then greatest(0, (e.data ->> 'amount')::numeric) else 0 end
from public.gameplay_events e
join public.towns t
  on t.player_id = e.player_id
  and t.state -> 'tracking' ->> 'town_id' = e.town_id::text
join public.town_locations l
  on l.town_id = t.id and l.definition_code = 'clover_coast'
where e.kind in ('location_built', 'tourism_visit')
  and e.data ->> 'location_id' = l.tracking_id::text
on conflict (player_id, event_id) do nothing;

insert into public.town_location_tourism_events (
  player_id, event_id, tracking_town_id, town_id, location_tracking_id, location_name,
  kind, entity_id, game_day, game_time, occurred_at, amount_coins
)
select
  e.player_id, e.event_id, e.town_id, t.id, l.tracking_id, l.name,
  e.kind, e.entity_id, e.game_day, e.game_time, e.occurred_at,
  case when jsonb_typeof(e.data -> 'amount') = 'number' then greatest(0, (e.data ->> 'amount')::numeric) else 0 end
from public.gameplay_events e
join public.towns t
  on t.player_id = e.player_id
  and t.state -> 'tracking' ->> 'town_id' = e.town_id::text
join public.town_location_buildings b on b.town_id = t.id
join public.town_locations l
  on l.town_id = b.town_id and l.map = b.map and l.location_id = b.location_id
where e.kind = 'customer_payment'
  and b.tracking_id::text = e.data ->> 'building_id'
  and l.definition_code = 'clover_coast'
on conflict (player_id, event_id) do nothing;

create function pigcity_private.replay_coast_tourism_events(p_town_id uuid)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_player_id uuid;
  v_tracking_town_id uuid;
  v_count integer := 0;
  v_added integer;
begin
  select t.player_id,
    case when t.state -> 'tracking' ->> 'town_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (t.state -> 'tracking' ->> 'town_id')::uuid end
  into v_player_id, v_tracking_town_id
  from public.towns t where t.id = p_town_id;

  if v_player_id is null or v_tracking_town_id is null then
    return 0;
  end if;

  insert into public.town_location_tourism_events (
    player_id, event_id, tracking_town_id, town_id, location_tracking_id, location_name,
    kind, entity_id, game_day, game_time, occurred_at, amount_coins
  )
  select
    e.player_id, e.event_id, e.town_id, p_town_id, l.tracking_id, l.name,
    e.kind, e.entity_id, e.game_day, e.game_time, e.occurred_at,
    case when jsonb_typeof(e.data -> 'amount') = 'number' then greatest(0, (e.data ->> 'amount')::numeric) else 0 end
  from public.gameplay_events e
  join public.town_locations l
    on l.town_id = p_town_id
    and l.definition_code = 'clover_coast'
    and l.tracking_id::text = e.data ->> 'location_id'
  where e.player_id = v_player_id
    and e.town_id = v_tracking_town_id
    and e.kind in ('location_built', 'tourism_visit')
  on conflict (player_id, event_id) do nothing;
  get diagnostics v_count = row_count;

  insert into public.town_location_tourism_events (
    player_id, event_id, tracking_town_id, town_id, location_tracking_id, location_name,
    kind, entity_id, game_day, game_time, occurred_at, amount_coins
  )
  select
    e.player_id, e.event_id, e.town_id, p_town_id, l.tracking_id, l.name,
    e.kind, e.entity_id, e.game_day, e.game_time, e.occurred_at,
    case when jsonb_typeof(e.data -> 'amount') = 'number' then greatest(0, (e.data ->> 'amount')::numeric) else 0 end
  from public.gameplay_events e
  join public.town_location_buildings b on b.town_id = p_town_id and b.tracking_id::text = e.data ->> 'building_id'
  join public.town_locations l
    on l.town_id = b.town_id and l.map = b.map and l.location_id = b.location_id
  where e.player_id = v_player_id
    and e.town_id = v_tracking_town_id
    and e.kind = 'customer_payment'
    and l.definition_code = 'clover_coast'
  on conflict (player_id, event_id) do nothing;
  get diagnostics v_added = row_count;
  v_count := v_count + v_added;

  return v_count;
end;
$$;
revoke all on function pigcity_private.replay_coast_tourism_events(uuid) from public, anon, authenticated;

create function pigcity_private.replay_coast_tourism_after_checkpoint()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pigcity_private.replay_coast_tourism_events(new.id);
  return new;
end;
$$;
revoke all on function pigcity_private.replay_coast_tourism_after_checkpoint() from public, anon, authenticated;
create trigger towns_replay_coast_tourism_insert
after insert on public.towns
for each row execute function pigcity_private.replay_coast_tourism_after_checkpoint();
create trigger towns_replay_coast_tourism_update
after update of state on public.towns
for each row execute function pigcity_private.replay_coast_tourism_after_checkpoint();

create view public.town_location_tourism_history with (security_invoker = true) as
select * from public.town_location_tourism_events;
revoke all on public.town_location_tourism_history from public, anon, authenticated;
grant select on public.town_location_tourism_history to authenticated;

comment on table public.location_definitions is 'Versioned reference definitions for normalized town locations.';
comment on table public.town_locations is 'Owner-scoped read projection of accepted town checkpoint islands. towns.state remains authoritative.';
comment on table public.town_location_buildings is 'Owner-scoped read projection of current Clover Coast buildings and observed cumulative revenue.';
comment on table public.town_location_tourism_events is 'Owner-scoped projection of idempotent Clover Coast gameplay events; not an independent financial ledger.';
comment on view public.town_location_tourism_history is 'Owner-scoped append-only Clover Coast history derived from the gameplay event log.';

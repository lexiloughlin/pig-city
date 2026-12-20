-- Clover Coast tourism trigger and checkpoint path helper repairs.
--
-- 1. pigcity_private.project_coast_tourism_event (20261208065000) checked
--    location_id against '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{4}-[0-9a-f]{12}$',
--    one 4-digit group too many, so no UUID ever matched and new location_built
--    and tourism_visit events were not projected. Events received before the
--    migration were projected by its one-time backfill; production had no
--    unprojected events when this repair was written. The function below is the
--    checked-in body with only that pattern corrected. The backfill from the
--    original migration is repeated: it only inserts real gameplay_events rows
--    that match a current Clover Coast location and skips existing event IDs.
--
-- 2. pigcity_private.jsonb_set_path (20261220070000) now creates a missing
--    object at an array index past the end, matching
--    pigcity_private.resident_wallet_jsonb_set (20261220072200). The wallet
--    helper becomes a wrapper so one implementation remains; its signature,
--    strictness, immutability and grants are unchanged, so existing callers
--    need no change.
--
-- No existing rows are changed or deleted.

create or replace function pigcity_private.project_coast_tourism_event()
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
       and new.data ->> 'location_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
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

create or replace function pigcity_private.jsonb_set_path(
  p_target jsonb,
  p_path text[],
  p_value jsonb,
  p_create_missing boolean default true
) returns jsonb
language plpgsql immutable strict set search_path = '' as $$
declare
  v_child jsonb;
begin
  if pg_catalog.cardinality(p_path) = 0 then return p_target; end if;
  if pg_catalog.jsonb_typeof(p_target) not in ('object', 'array') then
    raise exception 'invalid_save: checkpoint path is not an object';
  end if;
  if pg_catalog.cardinality(p_path) = 1 or not p_create_missing then
    return pg_catalog.jsonb_set(p_target, p_path, p_value, p_create_missing);
  end if;
  if pg_catalog.jsonb_typeof(p_target) = 'array' then
    if p_path[1] !~ '^-?[0-9]+$' then
      return pg_catalog.jsonb_set(p_target, p_path, p_value, p_create_missing);
    end if;
    v_child := p_target -> (p_path[1])::integer;
  else
    v_child := p_target -> p_path[1];
  end if;
  if v_child is null or pg_catalog.jsonb_typeof(v_child) = 'null' then
    v_child := '{}'::jsonb;
  end if;
  return pg_catalog.jsonb_set(
    p_target,
    p_path[1:1],
    pigcity_private.jsonb_set_path(v_child, p_path[2:], p_value, true),
    true
  );
end;
$$;

create or replace function pigcity_private.resident_wallet_jsonb_set(
  p_target jsonb,
  p_path text[],
  p_value jsonb,
  p_create_missing boolean default true
) returns jsonb
language sql immutable strict set search_path = '' as $$
  select pigcity_private.jsonb_set_path(p_target, p_path, p_value, p_create_missing);
$$;

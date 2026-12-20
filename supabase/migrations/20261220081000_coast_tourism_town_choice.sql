-- Clover Coast location events: choose one town deterministically.
--
-- project_coast_tourism_event loops over every towns row of the player whose
-- checkpoint carries the event's tracking town ID. A player can hold an older
-- copy of the same town (production has one: an early save with the same
-- tracking ID and no Clover Coast). town_location_tourism_events is unique on
-- (player_id, event_id), so whichever row the loop met first won and the
-- event could be attributed to the stale copy under the fallback name.
--
-- location_built and tourism_visit now insert once, preferring the town whose
-- projected town_locations row matches the event's location, then the most
-- recently saved town. The unmatched fallback is kept because location_built is
-- emitted before the next save projects the new location. customer_payment is
-- unchanged: it already requires the paying building to sit on a projected
-- Clover Coast in that town.
--
-- No rows are changed or deleted; production had no rows attributed to a town
-- without a Clover Coast when this was written.

create or replace function pigcity_private.project_coast_tourism_event()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_town public.towns%rowtype;
begin
  if new.kind not in ('location_built', 'tourism_visit', 'customer_payment') then
    return new;
  end if;

  if new.kind in ('location_built', 'tourism_visit') then
    if coalesce(new.data ->> 'location_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
      return new;
    end if;
    insert into public.town_location_tourism_events (
      player_id, event_id, tracking_town_id, town_id, location_tracking_id, location_name,
      kind, entity_id, game_day, game_time, occurred_at, amount_coins
    )
    select
      new.player_id, new.event_id, new.town_id, t.id, (new.data ->> 'location_id')::uuid,
      coalesce(l.name, 'Clover Coast'),
      new.kind, new.entity_id, new.game_day, new.game_time, new.occurred_at,
      case when jsonb_typeof(new.data -> 'amount') = 'number' then greatest(0, (new.data ->> 'amount')::numeric) else 0 end
    from public.towns t
    left join public.town_locations l
      on l.town_id = t.id
      and l.definition_code = 'clover_coast'
      and l.tracking_id::text = new.data ->> 'location_id'
    where t.player_id = new.player_id
      and t.state -> 'tracking' ->> 'town_id' = new.town_id::text
    order by (l.tracking_id is null), t.updated_at desc nulls last, t.id
    limit 1
    on conflict (player_id, event_id) do nothing;
    return new;
  end if;

  for v_town in
    select t.*
    from public.towns t
    where t.player_id = new.player_id
      and t.state -> 'tracking' ->> 'town_id' = new.town_id::text
  loop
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
  end loop;
  return new;
end;
$$;

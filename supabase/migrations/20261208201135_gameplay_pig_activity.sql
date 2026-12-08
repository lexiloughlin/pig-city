-- Owner-scoped reporting over the existing offline-first gameplay history.
-- Event town IDs are tracking UUIDs. A resident can leave the current cloud
-- checkpoint and still have activity. No save, event, balance, or identity is rewritten.

create index gameplay_events_pig_activity_idx
  on public.gameplay_events (player_id, town_id, entity_id, game_time desc, occurred_at desc, event_id desc)
  where entity_id is not null and kind in ('emergency_response', 'economy_sale', 'resident_purchase');

create view public.gameplay_pig_activity with (security_invoker = true) as
with typed as (
  select e.player_id, e.town_id, e.entity_id as pig_id, e.event_id,
    e.game_day, e.game_time, e.occurred_at, e.kind,
    e.data ->> 'service' as service,
    e.data ->> 'scenario' as scenario,
    e.data ->> 'outcome' as outcome,
    e.data ->> 'map' as map,
    case when e.data ->> 'building_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (e.data ->> 'building_id')::uuid end as building_id,
    case when e.data ->> 'workplace_type' ~ '^[a-z][a-z0-9_-]{0,59}$'
      then e.data ->> 'workplace_type' end as building_type,
    case when jsonb_typeof(e.data -> 'building_name') = 'string'
      then nullif(left(btrim(e.data ->> 'building_name'), 120), '') end as building_name,
    case when jsonb_typeof(e.data -> 'reward_coins') = 'number'
      then (e.data -> 'reward_coins')::numeric end as reward_coins,
    e.data ->> 'source' as purchase_source,
    case when jsonb_typeof(e.data -> 'item') = 'string'
      then nullif(left(btrim(e.data ->> 'item'), 160), '') end as item,
    case when jsonb_typeof(e.data -> 'quantity') = 'number'
      then (e.data -> 'quantity')::numeric end as quantity,
    case when jsonb_typeof(e.data -> 'amount') = 'number'
      then (e.data -> 'amount')::numeric end as amount,
    (e.data ->> 'item' is null and e.data ->> 'quantity' is null) as no_item_details
  from public.gameplay_events e
  where e.kind in ('emergency_response', 'economy_sale', 'resident_purchase')
    and e.entity_id ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    and e.event_id ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
)
select a.player_id, a.town_id, a.pig_id, a.event_id, a.game_day, a.game_time, a.occurred_at,
  case when a.kind = 'emergency_response' then 'emergency_response' else 'purchase' end as activity,
  case when a.kind = 'emergency_response' then a.service end as service,
  case when a.kind = 'emergency_response' then a.scenario end as scenario,
  case when a.kind = 'emergency_response' then a.outcome end as outcome,
  case when a.map in ('home', 'city') then a.map end as map,
  a.building_id, a.building_type, a.building_name,
  case when a.kind = 'emergency_response' then a.reward_coins end as reward_coins,
  case when a.kind = 'economy_sale' then 'bakery'
    when a.kind = 'resident_purchase' then a.purchase_source end as purchase_source,
  case when a.kind <> 'emergency_response' then a.item end as item,
  case when a.kind <> 'emergency_response'
    and a.quantity between 1 and 9007199254740991 and a.quantity = trunc(a.quantity)
    then a.quantity::bigint end as quantity,
  case when a.kind <> 'emergency_response' then a.amount end as amount
from typed a
where (
  a.kind = 'emergency_response'
  and ((a.service = 'police' and a.scenario in ('carrot_theft', 'lost_piglet', 'noise_complaint', 'runaway_cart'))
    or (a.service = 'fire' and a.scenario in ('building_fire', 'kitchen_fire', 'cat_rescue')))
  and a.map in ('home', 'city') and a.building_id is not null and a.building_type is not null
  and ((a.outcome = 'resolved' and a.reward_coins > 0 and a.reward_coins <= 9007199254740991)
    or (a.outcome = 'unresolved' and a.reward_coins = 0))
) or (
  a.amount > 0 and a.amount <= 9007199254740991 and (
    (a.kind = 'economy_sale' and a.purchase_source = 'personal_wallet' and a.item = 'berry_bun' and a.quantity = 1)
    or (a.kind = 'resident_purchase' and a.purchase_source = 'art_gallery' and a.item is not null and a.quantity = 1)
    or (a.kind = 'resident_purchase' and a.purchase_source = 'discretionary' and a.no_item_details)
  )
);

revoke all on public.gameplay_pig_activity from public, anon, authenticated;
grant select on public.gameplay_pig_activity to authenticated;

comment on view public.gameplay_pig_activity is
  'Observed per-resident police and fire responses and personally attributable spending, scoped by gameplay event RLS. The town and pig IDs are tracking IDs. Records are client observations, not a ledger or proof of an identified offender.';

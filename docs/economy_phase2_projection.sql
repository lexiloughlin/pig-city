-- Draft only. Validate in isolated PostgreSQL and generate a versioned migration before deployment.
-- Owner-scoped read models of accepted saves; NOT authoritative inventory or a ledger.
create view public.town_business_economy_v1 with (security_invoker=true) as
select t.id as town_id, b.value->>'trackingId' as building_id,
       b.value->>'type' as building_type, b.value->'economy' as economy
from public.towns t
cross join lateral jsonb_array_elements(
  (case when jsonb_typeof(t.state->'buildings')='array' then t.state->'buildings' else '[]'::jsonb end) ||
  (case when jsonb_typeof(t.state->'city')='array' then t.state->'city' else '[]'::jsonb end)
) b(value)
where t.player_id=(select auth.uid())
  and b.value->>'type'='mochibakery'
  and coalesce(b.value->>'trackingId','')<>''
  and b.value->'economy'->>'version'='1';

create view public.town_business_inventory_v1 with (security_invoker=true) as
select b.town_id,b.building_id,s.key as product_id,
       case when jsonb_typeof(s.value)='number' then (s.value #>> '{}')::numeric end as quantity
from public.town_business_economy_v1 b
cross join lateral jsonb_each(case when jsonb_typeof(b.economy->'stock')='object' then b.economy->'stock' else '{}'::jsonb end) s;

create view public.town_production_orders_v1 with (security_invoker=true) as
select town_id,building_id,economy->'batch'->>'id' as order_id,
       economy->'batch'->>'recipe' as recipe_id,
       economy->'batch'->>'readyAt' as ready_at_game_seconds
from public.town_business_economy_v1 where jsonb_typeof(economy->'batch')='object';

create view public.town_citizen_inventory_v1 with (security_invoker=true) as
select t.id as town_id,p.key as citizen_id,i.key as product_id,
       case when jsonb_typeof(i.value)='number' then (i.value #>> '{}')::numeric end as quantity
from public.towns t
cross join lateral jsonb_each(case when jsonb_typeof(t.state->'pigLife'->'residents')='object' then t.state->'pigLife'->'residents' else '{}'::jsonb end) p
cross join lateral jsonb_each(case when jsonb_typeof(p.value->'economyInventory')='object' then p.value->'economyInventory' else '{}'::jsonb end) i
where t.player_id=(select auth.uid());

revoke all on public.town_business_economy_v1,public.town_business_inventory_v1,public.town_production_orders_v1,public.town_citizen_inventory_v1 from public,anon,authenticated;
grant select on public.town_business_economy_v1,public.town_business_inventory_v1,public.town_production_orders_v1,public.town_citizen_inventory_v1 to authenticated;

-- Telemetry town ID is deliberately not joined to cloud town ID.
select town_id,data->>'building_id' as building_id,count(*) as observed_sales,
 sum(case when jsonb_typeof(data->'amount')='number' then (data->>'amount')::numeric end) as observed_revenue
from public.gameplay_events
where player_id=(select auth.uid()) and kind='economy_sale'
group by town_id,data->>'building_id';

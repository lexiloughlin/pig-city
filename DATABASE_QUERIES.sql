-- Pig City reporting examples. Execute as a signed-in owner with their Supabase JWT context.
-- Each report explicitly filters to auth.uid() as well as using existing RLS.
-- A connection without JWT context returns no rows. Do not remove ownership checks
-- or put an administrative credential in a notebook, Tableau workbook or client.
-- Python/Tableau connectors need an approved, owner-scoped read-only access path.
-- These examples contain no changes to schema, permissions or game state.
-- Baseline reports below were individually executed against the hosted project
-- without JWT context and returned no rows. The complete file was also checked
-- as an authenticated seeded owner in the local PostgreSQL 17.5/19.0 harness.

-- Active cloud saves and their save-list metadata.
select id as cloud_town_id, name, version, pig_count, building_count, coins,
       device, created_at, updated_at
from public.towns
where player_id = (select auth.uid())
order by updated_at desc;

-- Latest uploaded telemetry observations. Assigned jobs do not imply a staffed shift.
-- A tracking town UUID is distinct from the cloud save ID unless explicitly mapped.
select town_id as tracking_town_id, pig_id, state->>'name' as name,
       active, state->>'location' as observed_map, state->'job' as assigned_job,
       state->>'home' as observed_home_id, game_day, occurred_at
from public.gameplay_latest_pigs
where player_id = (select auth.uid())
order by town_id, active desc, pig_id;

-- Per-pig police and fire responses and personally attributable purchases.
-- Optional predicates on town_id and pig_id use tracking IDs from the save.
select town_id as tracking_town_id, pig_id as tracking_pig_id, event_id, game_day,
       game_time, occurred_at, activity, service, scenario, outcome,
       map, building_id, building_type, building_name, reward_coins,
       purchase_source, item, quantity, amount
from public.gameplay_pig_activity
where player_id = (select auth.uid())
order by town_id, pig_id, game_time desc, occurred_at desc, event_id desc;

-- Coverage is limited to recorded responses and personally attributable spending.
select town_id as tracking_town_id, pig_id as tracking_pig_id,
       count(*) filter (where service = 'police') as police_responses,
       count(*) filter (where scenario = 'carrot_theft') as theft_calls,
       count(*) filter (where service = 'fire') as fire_and_rescue_responses,
       count(*) filter (where scenario in ('building_fire', 'kitchen_fire')
                        and outcome = 'resolved') as fires_put_out,
       count(*) filter (where activity = 'purchase') as observed_purchases,
       coalesce(sum(amount) filter (where activity = 'purchase'), 0) as observed_coins_spent
from public.gameplay_pig_activity
where player_id = (select auth.uid())
group by town_id, pig_id
order by town_id, pig_id;

-- Observed wage earnings, grouped by citizen and simulation day.
-- No estimate for shifts before telemetry or during periods not uploaded.
select town_id as tracking_town_id, entity_id as tracking_pig_id, game_day,
       count(*) as wage_events, sum((data->>'amount')::numeric) as observed_wages
from public.gameplay_events
where player_id = (select auth.uid()) and kind = 'wage_paid'
  and entity_id is not null and jsonb_typeof(data->'amount') = 'number'
group by town_id, entity_id, game_day
order by town_id, entity_id, game_day;

-- Observed customer receipts per building. No cost-of-goods, operating expense
-- or liability ledger exists here, so the result is receipts rather than profit.
select town_id as tracking_town_id, data->>'building_id' as tracking_building_id,
       data->>'workplace_type' as building_type, game_day,
       count(*) as payments, sum((data->>'amount')::numeric) as observed_receipts
from public.gameplay_events
where player_id = (select auth.uid()) and kind = 'customer_payment'
  and data->>'building_id' is not null and jsonb_typeof(data->'amount') = 'number'
group by town_id, data->>'building_id', data->>'workplace_type', game_day
order by town_id, tracking_building_id, game_day;

-- First-observed daily town balances. Differences between two balances cannot
-- distinguish production, consumption, purchases and other movements.
with observations as (
  select town_id, game_day, occurred_at,
         case when jsonb_typeof(data->'population') = 'number' then (data->>'population')::numeric end as population,
         case when jsonb_typeof(data->'hay') = 'number' then (data->>'hay')::numeric end as hay,
         case when jsonb_typeof(data->'water') = 'number' then (data->>'water')::numeric end as water,
         case when jsonb_typeof(data->'vegetables') = 'number' then (data->>'vegetables')::numeric end as vegetables
  from public.gameplay_events
  where player_id = (select auth.uid()) and kind = 'town_snapshot'
)
select town_id as tracking_town_id, game_day, occurred_at, population,
       population - lag(population) over (partition by town_id order by game_day) as population_change_from_previous_observation,
       hay, water, vegetables
from observations
order by town_id, game_day;

-- Pig wellbeing over time. Keep zero values and treat missing/invalid values
-- as unknown. These are observations rather than end-of-day values.
select town_id as tracking_town_id, pig_id, game_day,
       case when jsonb_typeof(state->'happiness') = 'number' then (state->>'happiness')::numeric end as happiness,
       case when jsonb_typeof(state->'health') = 'number' then (state->>'health')::numeric end as health
from public.gameplay_pig_snapshots
where player_id = (select auth.uid())
order by town_id, pig_id, game_day;

-- City needs: how long each need stayed unmet, from recorded changes (owner-scoped view; migration 20261207030222).
select h.town_id, h.need_key, h.status, h.game_day, h.population, h.have_units, h.required_units,
       lead(h.game_day) over (partition by h.town_id, h.need_key order by h.game_time) - h.game_day as days_until_next_change
from public.gameplay_city_need_history h
order by h.town_id, h.need_key, h.game_time;

-- City Development Pathway, using owner-scoped accepted-checkpoint projections.
-- Rules v2 and Level 11 are deployed by 20261220052404.
select town_id, town_name, mode, city_level, level_name, stage_name, verified_level,
       development_xp, next_level_name, next_level_xp, levels_completed, reward_coins_claimed
from public.city_progression_overview
where player_id = (select auth.uid())
order by city_level desc, town_name;

select x.town_id, coalesce(b.name, 'General') as branch, x.source_name, x.mark, x.xp
from public.city_xp_by_source x
join public.towns t on t.id = x.town_id
left join public.city_development_branches b on b.branch_key = x.branch_key
where t.player_id = (select auth.uid())
order by x.town_id, x.xp desc;

select c.town_id, c.level_number, d.name, c.source, c.verification, c.game_day, c.completed_at, r.amount as coins
from public.city_level_completions c
join public.towns t on t.id = c.town_id
join public.city_level_definitions d on d.level_number = c.level_number
left join public.city_reward_claims r on r.town_id = c.town_id and r.level_number = c.level_number and r.reward_kind = 'coins'
where t.player_id = (select auth.uid())
order by c.town_id, c.level_number;

select d.level_number, d.name, d.status, d.xp_required,
       (select count(*) from public.city_level_requirements q where q.level_number = d.level_number) as objectives,
       (select count(*) from public.city_unlockables u where u.level_number = d.level_number) as unlocks
from public.city_level_definitions d
order by d.level_number;

-- Run the following reports after 20261126020013_normalize_town_citizens_and_resources
-- is installed. The owner joins retain explicit scope for connectors and scripts.
-- These records describe the accepted cloud checkpoint only.

select t.id as cloud_town_id, t.name, s.resident_count, s.average_happiness, s.average_health
from public.towns t
left join public.town_population_summary s on s.town_id = t.id
where t.player_id = (select auth.uid())
order by t.name, t.id;

select c.town_id as cloud_town_id, c.citizen_id, c.tracking_id, c.name, c.trait,
       c.age_game_seconds, c.map, c.health, c.happiness, c.food, c.water, c.updated_at
from public.town_citizens c
join public.towns t on t.id = c.town_id
where t.player_id = (select auth.uid())
order by c.town_id, c.citizen_id;

select r.town_id as cloud_town_id, r.resource, r.quantity, r.updated_at
from public.town_resource_balances r
join public.towns t on t.id = r.town_id
where t.player_id = (select auth.uid())
order by r.town_id, r.resource;

-- Clover Coast (checked-in migration 20261208064000; deploy before using).
-- Current venues and cumulative observed revenue from the accepted checkpoint.
select l.town_id as cloud_town_id, l.name, l.location_id, l.tracking_id,
       b.building_type, b.level, b.revenue_coins, b.customer_count, b.updated_at
from public.town_locations l
join public.town_location_buildings b
  on b.town_id = l.town_id and b.map = l.map and b.location_id = l.location_id
join public.towns t on t.id = l.town_id
where l.definition_code = 'clover_coast'
  and t.player_id = (select auth.uid())
order by l.name, b.building_type;

-- Owner-scoped idempotent tourism history from the gameplay event log.
select town_id, location_name, event_id, kind, game_day, game_time,
       amount_coins, occurred_at
from public.town_location_tourism_history
where player_id = (select auth.uid())
order by occurred_at, event_id;

-- Run after 20261208062000_town_buildings_projection is authorized and deployed.
-- Only tracked current buildings are represented; this is not construction history.
select b.town_id as cloud_town_id, b.tracking_id, b.building_type, b.map,
       b.x, b.y, b.level, b.rotation, b.district_id, b.updated_at
from public.town_buildings b
join public.towns t on t.id = b.town_id
where t.player_id = (select auth.uid())
order by b.town_id, b.map, b.building_type, b.tracking_id;

-- Run only after 20261208063000_market_purchase_ledger is authorized and deployed.
-- These are receipts from the single migrated operation, not complete town spending.
select x.town_id as cloud_town_id, x.transaction_id, x.operation_id, x.actor_id,
       x.kind, x.product_code, x.resource, x.quantity, x.amount,
       x.simulation_time, x.occurred_at, x.recorded_at
from public.town_ledger_transactions x
join public.towns t on t.id = x.town_id
where t.player_id = (select auth.uid())
order by x.town_id, x.occurred_at desc;

select e.town_id as cloud_town_id, e.transaction_id, e.line_number,
       e.account_code, e.amount, e.created_at
from public.town_ledger_entries e
join public.towns t on t.id = e.town_id
where t.player_id = (select auth.uid())
order by e.town_id, e.transaction_id, e.line_number;

select m.town_id as cloud_town_id, m.transaction_id, m.line_number,
       m.resource, m.quantity, m.source, m.destination,
       m.simulation_time, m.occurred_at
from public.town_resource_movements m
join public.towns t on t.id = m.town_id
where t.player_id = (select auth.uid())
order by m.town_id, m.occurred_at, m.transaction_id, m.line_number;

-- Clover Coast (checked-in migration 20261208064000; deploy before using).
select l.town_id as cloud_town_id, l.name, l.location_id, l.tracking_id,
       b.building_type, b.level, b.revenue_coins, b.customer_count, b.updated_at
from public.town_locations l
join public.town_location_buildings b
  on b.town_id = l.town_id and b.map = l.map and b.location_id = l.location_id
join public.towns t on t.id = l.town_id
where l.definition_code = 'clover_coast'
  and t.player_id = (select auth.uid())
order by l.name, b.building_type;

select town_id, location_name, event_id, kind, game_day, game_time,
       amount_coins, occurred_at
from public.town_location_tourism_history
where player_id = (select auth.uid())
order by occurred_at, event_id;

-- Daily Wheek: the top eight headline candidates for each of your towns and days, newest day first.
-- Add `and town_id = '<your town uuid>' and game_day = 5` to look at one issue.
select town_id, game_day, rank, kind, headline_template, data
from public.v_daily_headlines
where rank <= 8
order by game_day desc, town_id, rank;

-- Events per category per day (uses the headline templates).
select e.game_day, t.category, count(*) as events
from public.gameplay_events e join public.event_types t on t.code = e.kind
group by e.game_day, t.category order by e.game_day, t.category;

-- Busiest day and most active pig.
select game_day, count(*) as events from public.gameplay_events group by game_day order by events desc limit 1;
select entity_id, count(*) as events from public.gameplay_events where entity_id is not null and kind in ('birth','pig_created','pig_changed','job_left')
group by entity_id order by events desc limit 1;

-- Power grid: average reserve margin by day.
select game_day, avg(reserve_margin) as avg_reserve_margin from public.v_grid_daily group by game_day order by game_day;
-- Power grid: total pollution score by day (a proxy for energy mix).
select game_day, sum(pollution) as pollution from public.v_grid_daily group by game_day order by game_day;

-- Pig hospital: admissions, ambulance trips, average stay and health gained by day.
select game_day, admissions, ambulance_trips, waited, discharges, avg_stay_seconds, avg_health_gained from public.v_hospital_summary order by game_day;
-- Pig hospital: pigs that had to wait for a bed.
select game_day, pig_id from public.v_hospital_visits where kind = 'hospital_waiting' order by game_day;

-- Pig school: lessons, pupils, bus trips, learning, graduates and full-class days by game day.
select game_day, lessons, pupils, bus_trips, avg_points_gained, avg_teachers, graduates, full_class_days from public.v_school_summary order by game_day;
-- Pig school: pupils who learned the most.
select pig_id, sum(points_gained) as points_gained, count(*) as lessons from public.v_school_days group by pig_id order by points_gained desc limit 5;

-- Founder account and selection history under owner RLS.
select character_id, previous_preset_code, preset_code, changed_at
from public.character_preset_history order by changed_at desc;
-- Current accepted cottage and management relationships (cloud town UUID).
select * from public.town_founder_homes order by town_id, building_id;
select * from public.town_founder_managed_businesses order by town_id, building_tracking_id;
-- Observed activities in the telemetry town namespace.
select town_id, kind, count(*) as observed_events
from public.gameplay_founder_home_history group by town_id, kind;
select town_id, productivity_mode, kind, count(*) as observed_events
from public.gameplay_founder_management_history group by town_id, productivity_mode, kind;

-- Current accepted city layouts (cloud town UUID, owner-scoped).
select town_id, location_name, design_code, design_version, map, current_building_count,
       build_cost, built_day, checkpoint_updated_at
from public.town_city_layouts order by town_id, built_day, location_id;
-- Observed construction (telemetry town UUID, owner-scoped).
select town_id, design_code, count(*) as builds, sum(cost) as observed_construction_cost
from public.gameplay_city_layout_history group by town_id, design_code;

-- Imported grocery catalog, source units and game configuration.
select department, category, count(*) as products, min(price_coins) as low_game_price, max(price_coins) as high_game_price
from public.grocery_product_definitions group by department, category order by department, category;
-- Explicit owner stock changes and reorder levels. Unchanged SKUs use the catalog opening quantity.
select i.town_id, i.shop_tracking_id, d.display_name, d.department, d.unit, i.quantity, d.reorder_at
from public.town_store_inventory i join public.grocery_product_definitions d using(sku)
where i.quantity <= d.reorder_at order by i.quantity, d.display_name;
-- Owner-confirmed grocery operation histories and actual costs.
select * from public.town_grocery_restock_operations order by occurred_at desc;
select * from public.town_store_consumptions order by occurred_at desc;

-- SQL Chat uses the same accepted checkpoint projections through a narrow RPC.
-- It is checked in but not deployed. Replace the town UUID with an owned town;
-- the RPC enforces its fixed report catalog and 25-row maximum.
select public.pigcity_sql_chat_report(
  '00000000-0000-0000-0000-000000000000'::uuid,
  'resident_needs',
  25
);

-- Coverage gaps. Individual wealth, spending, profitability, farm productivity,
-- supply/demand, market prices and portfolios, property prices, and progression
-- and mini-game performance need validated source tables and historical events
-- before cross-device SQL reports can be treated as authoritative.

-- After deploying and indexing the RAG assistant, verify that the configured
-- game and database documentation corpus is present. Run as a database operator:
-- ordinary clients intentionally have no direct table access. No chats are stored.
select source_path, count(*) as indexed_passages, max(indexed_at) as last_indexed_at
from public.pigcity_knowledge_chunks
group by source_path
order by source_path;

-- Verify owner-scoped balanced settlement history for the repaired ledger kinds.
select t.town_id, t.transaction_id, t.kind, t.amount, sum(e.amount) as posting_net
from public.town_ledger_transactions t
join public.town_ledger_entries e using (town_id, transaction_id)
where t.kind in ('resident_wage','resident_reward','resident_purchase','store_purchase','grocery_restock','property_tax_payment')
group by t.town_id, t.transaction_id, t.kind, t.amount
having sum(e.amount) <> 0;
-- Observed payment history by assessment; retained projected tax rows may include earlier checkpoint history.
select town_id, receipt->>'assessment_id' as assessment_id, amount, occurred_at
from public.town_ledger_transactions where kind='property_tax_payment'
order by occurred_at desc;

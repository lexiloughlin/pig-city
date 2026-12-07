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

-- City needs: how long each need stayed unmet, from recorded changes (owner-scoped view; needs 20261204010000).
select h.town_id, h.need_key, h.status, h.game_day, h.population, h.have_units, h.required_units,
       lead(h.game_day) over (partition by h.town_id, h.need_key order by h.game_time) - h.game_day as days_until_next_change
from public.gameplay_city_need_history h
order by h.town_id, h.need_key, h.game_time;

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

-- Coverage gaps. Individual wealth, spending, profitability, farm productivity,
-- supply/demand, market prices and portfolios, property prices, and progression
-- and mini-game performance need validated source tables and historical events
-- before cross-device SQL reports can be treated as authoritative.

-- City Development Pathway (migrations 20261207010000-010600; applied to the hosted project 2026-12-06).
-- Per-town rows appear after the game update is published and a signed-in town has saved.
-- Rows exist only for cloud towns saved by a version of the game that has the City Journey.

-- Where each of my towns stands.
select town_name, mode, city_level, level_name, stage_name, verified_level,
       development_xp, next_level_name, next_level_xp, levels_completed, reward_coins_claimed
from public.city_progression_overview
order by city_level desc, town_name;

-- Where a town's development XP came from, by branch and source.
-- Row-level security limits this to the signed-in player's towns; add "where x.town_id = '<town uuid>'" for one town.
select x.town_id, coalesce(b.name, 'General') as branch, x.source_name, x.mark, x.xp
from public.city_xp_by_source x
left join public.city_development_branches b on b.branch_key = x.branch_key
order by x.town_id, x.xp desc;

-- Level history: when each level was completed and whether the saved town supported it.
select c.town_id, c.level_number, d.name, c.source, c.verification, c.game_day, c.completed_at, r.amount as coins
from public.city_level_completions c
join public.city_level_definitions d on d.level_number = c.level_number
left join public.city_reward_claims r on r.town_id = c.town_id and r.level_number = c.level_number and r.reward_kind = 'coins'
order by c.town_id, c.level_number;

-- The pathway itself: objectives and unlock counts per level (reference data).
select d.level_number, d.name, d.status, d.xp_required,
       (select count(*) from public.city_level_requirements q where q.level_number = d.level_number) as objectives,
       (select count(*) from public.city_unlockables u where u.level_number = d.level_number) as unlocks
from public.city_level_definitions d
order by d.level_number;

-- Gap: there is no account-level player progression and no business reputation table.

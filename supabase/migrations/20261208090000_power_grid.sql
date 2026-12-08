-- Power grid and utility bills. Additive only; opt-in per town in the game. History rides the existing append-only
-- gameplay_events log (kinds grid_day, utility_bill, power_outage, power_restored), the same pattern as city needs,
-- so there is no new write path. Tuning values live in energy_sources, mirrored by CONFIG in assets/js/power-grid.js.
-- Rollback: drop view public.v_grid_summary, public.v_utility_bills, public.v_grid_daily; drop table public.energy_sources;
--           delete from public.event_types where code in ('grid_day','utility_bill','power_outage','power_restored');
create table if not exists public.energy_sources (
  code text primary key,
  name text not null,
  building_type text not null unique,
  build_cost integer not null check (build_cost >= 0),
  capacity_kw integer not null check (capacity_kw >= 0),
  storage_kwh integer not null check (storage_kwh >= 0),
  daily_cost integer not null check (daily_cost >= 0),
  pollution smallint not null check (pollution >= 0),
  pattern text not null check (pattern in ('steady','day','weather','storage'))
);
alter table public.energy_sources enable row level security;
drop policy if exists energy_sources_read on public.energy_sources;
create policy energy_sources_read on public.energy_sources for select to authenticated using (true);
grant select on public.energy_sources to authenticated;
insert into public.energy_sources (code, name, building_type, build_cost, capacity_kw, storage_kwh, daily_cost, pollution, pattern) values
  ('gas',     'Gas plant',    'gasplant',     600, 120,   0, 18, 2, 'steady'),
  ('solar',   'Solar farm',   'solarfarm',    450,  80,   0,  4, 0, 'day'),
  ('wind',    'Wind farm',    'windfarm',     500,  70,   0,  5, 0, 'weather'),
  ('battery', 'Battery bank', 'batterybank',  350,   0, 150,  3, 0, 'storage'),
  ('biomass', 'Hay biomass',  'biomassplant', 400,  60,   0, 10, 1, 'steady')
on conflict (code) do nothing;

insert into public.event_types (code, category, headline_template, importance, is_public) values
  ('power_outage',   'energy', '{building} loses power',           3, true),
  ('power_restored', 'energy', null,                               1, false),
  ('grid_day',       'energy', null,                               1, false),
  ('utility_bill',   'money',  null,                               1, false)
on conflict (code) do nothing;

create or replace view public.v_grid_daily with (security_invoker = true) as
select player_id, town_id, game_day,
       (data->>'supply_kw_avg')::numeric as supply_kw_avg, (data->>'demand_kw_avg')::numeric as demand_kw_avg,
       (data->>'peak_shortfall_kw')::numeric as peak_shortfall_kw, (data->>'reserve_margin')::numeric as reserve_margin,
       (data->>'pollution')::int as pollution, (data->>'plant_cost_paid_cents')::bigint as plant_cost_paid_cents,
       (data->>'plant_cost_owed_cents')::bigint as plant_cost_owed_cents, occurred_at
from public.gameplay_events where kind = 'grid_day';

create or replace view public.v_utility_bills with (security_invoker = true) as
select player_id, town_id, game_day, entity_id as building_id, data->>'workplace_type' as building_type,
       (data->>'kwh')::numeric as kwh, (data->>'amount_cents')::bigint as amount_cents, (data->>'paid_cents')::bigint as paid_cents,
       (data->>'in_grace')::boolean as in_grace, occurred_at
from public.gameplay_events where kind = 'utility_bill';

-- supply, demand, reserve margin, average bill and pollution score by day
create or replace view public.v_grid_summary with (security_invoker = true) as
select d.player_id, d.town_id, d.game_day, d.supply_kw_avg, d.demand_kw_avg, d.reserve_margin, d.pollution,
       d.peak_shortfall_kw,
       (select avg(b.amount_cents) / 100.0 from public.v_utility_bills b
         where b.player_id = d.player_id and b.town_id = d.town_id and b.game_day = d.game_day) as average_bill
from public.v_grid_daily d;
grant select on public.v_grid_daily, public.v_utility_bills, public.v_grid_summary to authenticated;

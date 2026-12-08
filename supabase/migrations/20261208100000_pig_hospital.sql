-- Pig Hospital as a system: coverage radius, ambulance trips, triage and patient records. Additive only.
-- History rides the existing append-only gameplay_events log (kinds hospital_admitted, hospital_discharged, hospital_waiting),
-- the same pattern as city needs and the power grid, so there is no new write path. Tuning values live in hospital_levels,
-- mirrored by CONFIG in assets/js/pig-hospital.js. Hospital stays are free; nothing here creates or moves money.
-- Rollback: drop view public.v_hospital_summary, public.v_hospital_visits; drop table public.hospital_levels;
--           delete from public.event_types where code in ('hospital_admitted','hospital_discharged','hospital_waiting','hospital_ambulance');
create table if not exists public.hospital_levels (
  level smallint primary key check (level between 1 and 3),
  name text not null,
  beds smallint not null check (beds > 0),
  coverage_tiles smallint not null check (coverage_tiles > 0),
  heal_multiplier numeric(3,1) not null check (heal_multiplier > 0)
);
alter table public.hospital_levels enable row level security;
drop policy if exists hospital_levels_read on public.hospital_levels;
create policy hospital_levels_read on public.hospital_levels for select to authenticated using (true);
grant select on public.hospital_levels to authenticated;
insert into public.hospital_levels (level, name, beds, coverage_tiles, heal_multiplier) values
  (1, 'Pig Hospital', 3, 10, 1.0), (2, 'Big Pig Hospital', 4, 14, 1.5), (3, 'Pig Medical Center', 6, 20, 2.0)
on conflict (level) do nothing;

insert into public.event_types (code, category, headline_template, importance, is_public) values
  ('hospital_admitted',   'health', '{pig} checks into the hospital',       2, true),
  ('hospital_discharged', 'health', '{pig} leaves the hospital healthy',    3, true),
  ('hospital_waiting',    'health', '{pig} waits for a free hospital bed',  2, true),
  ('hospital_ambulance',  'health', 'An ambulance fetches {pig}',           2, true)
on conflict (code) do nothing;

create or replace view public.v_hospital_visits with (security_invoker = true) as
select player_id, town_id, game_day, kind, entity_id as pig_id,
       data->>'mode' as arrival_mode, (data->>'health_before')::numeric as health_before, (data->>'health_after')::numeric as health_after,
       (data->>'stay_seconds')::numeric as stay_seconds, data->>'workplace_type' as hospital_type, occurred_at
from public.gameplay_events where kind in ('hospital_admitted', 'hospital_discharged', 'hospital_waiting');

-- visits, ambulance trips, average stay and average health gained by day
create or replace view public.v_hospital_summary with (security_invoker = true) as
select player_id, town_id, game_day,
       count(*) filter (where kind = 'hospital_admitted')::int as admissions,
       count(*) filter (where kind = 'hospital_admitted' and arrival_mode = 'ambulance')::int as ambulance_trips,
       count(*) filter (where kind = 'hospital_waiting')::int as waited,
       count(*) filter (where kind = 'hospital_discharged')::int as discharges,
       avg(stay_seconds) filter (where kind = 'hospital_discharged') as avg_stay_seconds,
       avg(health_after - health_before) filter (where kind = 'hospital_discharged') as avg_health_gained
from public.v_hospital_visits group by player_id, town_id, game_day;
grant select on public.v_hospital_visits, public.v_hospital_summary to authenticated;

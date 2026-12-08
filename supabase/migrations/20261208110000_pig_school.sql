-- Pig School as a system: seats, teachers, coverage radius, school bus trips, lessons, grades and graduation. Additive only.
-- History rides the existing append-only gameplay_events log (kinds school_day, school_graduated, school_full), the same
-- pattern as city needs, the power grid and the hospital, so there is no new write path. Tuning values live in
-- school_levels, mirrored by CONFIG in assets/js/pig-school.js. Nothing here creates or moves money or changes wages.
-- Rollback: drop view public.v_school_summary, public.v_school_days; drop table public.school_levels;
--           delete from public.event_types where code in ('school_day','school_graduated','school_full');
create table if not exists public.school_levels (
  level smallint primary key check (level between 1 and 3),
  name text not null,
  seats smallint not null check (seats > 0),
  teacher_slots smallint not null check (teacher_slots > 0),
  coverage_tiles smallint not null check (coverage_tiles > 0),
  learn_multiplier numeric(3,1) not null check (learn_multiplier > 0)
);
alter table public.school_levels enable row level security;
drop policy if exists school_levels_read on public.school_levels;
create policy school_levels_read on public.school_levels for select to authenticated using (true);
grant select on public.school_levels to authenticated;
insert into public.school_levels (level, name, seats, teacher_slots, coverage_tiles, learn_multiplier) values
  (1, 'Piglet Schoolhouse', 4, 2, 10, 1.0), (2, 'Piglet Elementary', 6, 3, 14, 1.5), (3, 'Piglet Academy', 8, 4, 20, 2.0)
on conflict (level) do nothing;

insert into public.event_types (code, category, headline_template, importance, is_public) values
  ('school_day',       'school', null,                                1, false),
  ('school_graduated', 'school', '{pig} graduates from school',       3, true),
  ('school_full',      'school', 'The schoolhouse is full today',     2, true)
on conflict (code) do nothing;

create or replace view public.v_school_days with (security_invoker = true) as
select player_id, town_id, game_day, entity_id as pig_id, data->>'mode' as arrival_mode,
       (data->>'points_gained')::numeric as points_gained, (data->>'points')::numeric as points, (data->>'grade')::int as grade,
       (data->>'stay_seconds')::numeric as stay_seconds, (data->>'teachers')::int as teachers, occurred_at
from public.gameplay_events where kind = 'school_day';

-- pupils, bus trips, learning, graduates and full-class days by game day
create or replace view public.v_school_summary with (security_invoker = true) as
select d.player_id, d.town_id, d.game_day,
       count(*)::int as lessons, count(distinct d.pig_id)::int as pupils,
       count(*) filter (where d.arrival_mode = 'bus')::int as bus_trips,
       avg(d.points_gained) as avg_points_gained, avg(d.teachers) as avg_teachers,
       (select count(*)::int from public.gameplay_events g where g.player_id = d.player_id and g.town_id = d.town_id
          and g.game_day = d.game_day and g.kind = 'school_graduated') as graduates,
       (select count(*)::int from public.gameplay_events g where g.player_id = d.player_id and g.town_id = d.town_id
          and g.game_day = d.game_day and g.kind = 'school_full') as full_class_days
from public.v_school_days d group by d.player_id, d.town_id, d.game_day;
grant select on public.v_school_days, public.v_school_summary to authenticated;

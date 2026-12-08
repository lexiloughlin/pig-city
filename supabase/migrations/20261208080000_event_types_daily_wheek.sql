-- The Daily Wheek: headline templates and a ranked-headlines view over the existing append-only gameplay_events log.
-- Additive only. No existing table, row or save changes. The log itself (public.gameplay_events) is reused, not duplicated.
-- Rollback: drop view public.v_daily_headlines; drop table public.event_types;
create table if not exists public.event_types (
  code text primary key check (length(code) between 1 and 60),
  category text not null,
  headline_template text,
  importance smallint not null check (importance between 1 and 5),
  is_public boolean not null default false
);
alter table public.event_types enable row level security;
drop policy if exists event_types_read on public.event_types;
create policy event_types_read on public.event_types for select to authenticated using (true);
grant select on public.event_types to authenticated;

-- Seed mirrors TEMPLATES in assets/js/daily-wheek.js (scripts/test-daily-wheek.cjs checks they match).
insert into public.event_types (code, category, headline_template, importance, is_public) values
  ('birth',             'family', '{parents} welcome baby {pig}',  5, true),
  ('location_built',    'town',   '{location} opens its doors',    5, true),
  ('building_built',    'town',   '{building} opens',              4, true),
  ('pig_created',       'family', '{pig} moves to town',           4, true),
  ('job_filled',        'work',   '{pig} joins {building}',        3, true),
  ('city_need_changed', 'town',   '{need}: {status}',              3, true),
  ('job_left',          'work',   '{pig} takes some time off',     2, true),
  ('building_removed',  'town',   'A {building} is cleared away',  2, true),
  ('wage_paid',         'money',  null,                            1, false),
  ('customer_payment',  'money',  null,                            1, false),
  ('pig_snapshot',      'system', null,                            1, false),
  ('town_snapshot',     'system', null,                            1, false)
on conflict (code) do nothing;

-- Headline candidates per game day, best first. security_invoker keeps gameplay_events row-level security in force,
-- so a player only ever sees their own town's events.
create or replace view public.v_daily_headlines with (security_invoker = true) as
select e.player_id, e.town_id, e.game_day, e.event_id, e.kind, t.category, t.headline_template, t.importance,
       e.game_time, e.data,
       row_number() over (partition by e.player_id, e.town_id, e.game_day order by t.importance desc, e.game_time desc) as rank
from public.gameplay_events e
join public.event_types t on t.code = e.kind
where t.headline_template is not null;
grant select on public.v_daily_headlines to authenticated;

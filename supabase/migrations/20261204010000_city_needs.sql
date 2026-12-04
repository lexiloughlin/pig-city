-- City needs: basic services a town must provide as its population grows.
--
-- Definitions are versioned reference data that mirror assets/js/city-needs.js (CITY_NEED_VERSION 1).
-- A town's current need status is derived from its buildings and population, so it is not stored as a
-- total. Meaningful history (a need becoming unmet or met) is recorded through the existing append-only
-- public.gameplay_events log with kind 'city_need_changed', written by public.ingest_gameplay, which
-- already enforces ownership, idempotent event identities and RLS. This migration adds the definitions
-- table and owner-scoped reporting views over that history.

create table public.city_need_definitions (
  need_key text not null check (need_key ~ '^[a-z_]{2,40}$'),
  definition_version integer not null check (definition_version >= 1),
  name text not null check (length(name) between 1 and 60),
  icon text not null check (length(icon) between 1 and 16),
  building_types text[] not null check (cardinality(building_types) between 1 and 10),
  measure text not null check (measure in ('buildings', 'housing_capacity')),
  starts_at_population integer not null check (starts_at_population >= 1),
  residents_per_unit numeric(8, 2) not null check (residents_per_unit > 0),
  happiness_penalty numeric(6, 3) not null default 0 check (happiness_penalty between 0 and 1),
  build_hint text not null check (length(build_hint) between 1 and 160),
  created_at timestamptz not null default now(),
  primary key (need_key, definition_version)
);

comment on table public.city_need_definitions is
  'Versioned city-need rules: from starts_at_population residents, a town needs ceil(population / residents_per_unit) units of the listed building types (level-weighted), or housing capacity for measure housing_capacity. Mirrors assets/js/city-needs.js.';
comment on column public.city_need_definitions.happiness_penalty is
  'Extra happiness decay per second applied to each resident while this need is unmet (0 for needs whose shortage already has a direct effect, such as food, water and housing).';

insert into public.city_need_definitions
  (need_key, definition_version, name, icon, building_types, measure, starts_at_population, residents_per_unit, happiness_penalty, build_hint)
values
  ('housing', 1, 'Homes', '🏡', array['hutch'], 'housing_capacity', 1, 1, 0, 'Build or upgrade Cavy Cottages (Homes & food).'),
  ('hay', 1, 'Hay supply', '🌾', array['hay', 'factory'], 'buildings', 1, 6, 0, 'Build Hay Fields (Homes & food) or a Hay Factory in Job City.'),
  ('water', 1, 'Water supply', '💧', array['water'], 'buildings', 1, 8, 0, 'Build Water Towers (Homes & food).'),
  ('parks', 1, 'Parks', '🛝', array['park'], 'buildings', 8, 15, 0.03, 'Build a Play Park (Homes & food).'),
  ('health', 1, 'Health care', '🏥', array['hospital', 'vet'], 'buildings', 10, 20, 0.03, 'Build a Pig Hospital or Vet (Helpers).'),
  ('school', 1, 'School', '🏫', array['school'], 'buildings', 12, 25, 0.03, 'Build a Piglet Schoolhouse (Town).'),
  ('fire', 1, 'Fire protection', '🚒', array['fire'], 'buildings', 15, 30, 0.03, 'Build a Pig Fire Station (Town).'),
  ('police', 1, 'Police', '🚓', array['police'], 'buildings', 20, 30, 0.03, 'Build a Pig Police Station (Town).');

alter table public.city_need_definitions enable row level security;
create policy "city need definitions are readable" on public.city_need_definitions
  for select to anon, authenticated using (true);
revoke all on public.city_need_definitions from anon, authenticated;
grant select on public.city_need_definitions to anon, authenticated;

-- Every recorded change, newest first per need. Owner-scoped through gameplay_events RLS (security_invoker).
create view public.gameplay_city_need_history with (security_invoker = true) as
select
  e.player_id,
  e.town_id,
  e.data ->> 'need' as need_key,
  nullif(e.data ->> 'definition_version', '')::integer as definition_version,
  e.data ->> 'status' as status,
  e.data ->> 'previous_status' as previous_status,
  nullif(e.data ->> 'have', '')::numeric as have_units,
  nullif(e.data ->> 'required', '')::numeric as required_units,
  nullif(e.data ->> 'population', '')::integer as population,
  e.game_day,
  e.game_time,
  e.occurred_at,
  e.event_id
from public.gameplay_events e
where e.kind = 'city_need_changed';

-- The most recent recorded status for each need in each town.
create view public.gameplay_city_need_status with (security_invoker = true) as
select distinct on (h.player_id, h.town_id, h.need_key)
  h.player_id, h.town_id, h.need_key, h.definition_version, h.status, h.have_units, h.required_units,
  h.population, h.game_day, h.occurred_at, d.name, d.icon
from public.gameplay_city_need_history h
left join public.city_need_definitions d
  on d.need_key = h.need_key and d.definition_version = h.definition_version
order by h.player_id, h.town_id, h.need_key, h.game_time desc, h.occurred_at desc, h.event_id desc;

revoke all on public.gameplay_city_need_history, public.gameplay_city_need_status from anon, authenticated;
grant select on public.gameplay_city_need_history, public.gameplay_city_need_status to authenticated;

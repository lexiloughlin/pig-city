-- City Development Pathway: 50 city levels in 10 stages, objectives, development XP, branches, unlocks,
-- rewards and per-town progression.
--
-- Design
--   * Definitions are versioned reference data that mirror assets/js/city-progression.js. Their rows are in the
--     next three migrations, which are written by scripts/build-city-progression-sql.cjs.
--   * A town's progression lives in its save (state -> 'progression'), because Pig City is playable offline
--     and without an account. The cloud copy is a checkpoint of that save in public.towns.state.
--   * public.sync_city_progression(town, expected_version) projects the accepted checkpoint into the
--     normalized tables below. It recomputes every metric, mark, XP amount, branch tier and objective from
--     the checkpoint with the same rules as the game. A level the checkpoint supports is recorded as
--     'server_verified'; a level the save reports but the checkpoint cannot support is recorded as
--     'client_reported'. Nothing is taken on trust from a client-supplied number.
--   * Development XP is a pure function of marks (the highest value each source has reached in an accepted
--     checkpoint). Marks never decrease, so building, deleting and re-buying earns nothing.
--   * Level completions, reward claims, unlock records and XP history have primary keys that make every
--     write idempotent. Players read their own rows; all writes go through the security definer function.
--   * City level is separate from Pig Life levels, pig skills, art ranks and building levels.
--
--   * A town plays in campaign mode (content opens with its level) or in a free mode with no locks: legacy
--     for a town that existed before the pathway, sandbox for a new one. The mode can be switched back and forth.
--
-- This migration creates the definition tables. The set (20261207010000 to 20261207010500) is additive only:
-- no existing table, function, policy or row is changed.

-- ------------------------------------------------------------------ definitions
create table public.city_development_stages (
  stage_number smallint primary key check (stage_number between 1 and 10),
  stage_key text not null unique check (stage_key ~ '^[a-z_]{3,40}$'),
  name text not null check (length(name) between 1 and 60),
  description text not null check (length(description) between 1 and 200),
  level_from smallint not null check (level_from between 1 and 46),
  level_to smallint not null,
  check (level_to = level_from + 4),
  check (level_from = stage_number * 5 - 4)
);
comment on table public.city_development_stages is
  'The 10 stages of the City Development Pathway (5 city levels each). Mirrors assets/js/city-progression.js.';

create table public.city_development_branches (
  branch_key text primary key check (branch_key ~ '^[a-z_]{3,40}$'),
  name text not null check (length(name) between 1 and 60),
  description text not null check (length(description) between 1 and 200),
  icon_key text not null check (icon_key ~ '^[a-z_]{2,30}$'),
  sort_order smallint not null unique check (sort_order >= 1)
);
comment on table public.city_development_branches is
  'Specialisation branches. A branch''s XP is the development XP earned by its own city_xp_sources.';

create table public.city_branch_tiers (
  branch_key text not null references public.city_development_branches (branch_key),
  tier smallint not null check (tier between 1 and 10),
  title text not null check (length(title) between 1 and 60),
  xp_required integer not null check (xp_required > 0),
  primary key (branch_key, tier)
);
comment on table public.city_branch_tiers is 'Tier titles and the branch XP that reaches them.';

create table public.city_level_definitions (
  level_number smallint primary key check (level_number between 1 and 50),
  definition_version integer not null check (definition_version >= 1),
  level_key text not null unique check (level_key ~ '^[a-z0-9_]{3,40}$'),
  stage_number smallint not null references public.city_development_stages (stage_number),
  name text not null check (length(name) between 1 and 60),
  description text not null check (length(description) between 1 and 200),
  icon_key text not null check (icon_key ~ '^[a-z_]{2,30}$'),
  xp_required integer not null check (xp_required >= 0),
  is_major boolean not null default false,
  status text not null check (status in ('active', 'defined', 'planned')),
  waits_for text check (waits_for is null or length(waits_for) between 1 and 120),
  next_level smallint references public.city_level_definitions (level_number),
  check (stage_number = (level_number - 1) / 5 + 1),
  check (next_level is null or next_level = level_number + 1),
  check ((level_number = 50) = (next_level is null))
);
comment on table public.city_level_definitions is
  'One row per city development level. status active: evaluated and completable. defined: every objective uses a system that exists, not yet switched on. planned: waits for gameplay named in waits_for. Only active levels can be completed.';

create table public.city_level_prerequisites (
  level_number smallint not null references public.city_level_definitions (level_number),
  requires_level smallint not null references public.city_level_definitions (level_number),
  primary key (level_number, requires_level),
  check (requires_level < level_number)
);
comment on table public.city_level_prerequisites is 'Levels that must be completed before a level can be completed.';

create table public.city_level_requirements (
  requirement_key text primary key check (requirement_key ~ '^L[0-9]{1,2}\.[0-9]{1,2}$'),
  level_number smallint not null references public.city_level_definitions (level_number),
  sort_order smallint not null check (sort_order >= 1),
  metric text check (metric is null or metric ~ '^[a-z_]{2,40}$'),
  params jsonb not null default '{}'::jsonb check (jsonb_typeof(params) = 'object'),
  target numeric check (target is null or target > 0),
  counts_for_assessment boolean not null default true,
  label text not null check (length(label) between 1 and 120),
  hint text not null default '' check (length(hint) <= 200),
  unique (level_number, sort_order),
  check ((metric is null) = (target is null))
);
comment on table public.city_level_requirements is
  'Objectives of a level. metric/params/target are evaluated from the town checkpoint by pigcity_private.city_metric. A null metric is a plain-language objective of a level that is not active yet and is never evaluated. counts_for_assessment is false for objectives about a momentary condition (happiness, employment rate, coverage) or about town requests: they are not held against a town that existed before the pathway when it is first placed.';
create index city_level_requirements_level_idx on public.city_level_requirements (level_number);

create table public.city_milestone_rewards (
  level_number smallint not null references public.city_level_definitions (level_number),
  reward_kind text not null check (reward_kind in ('coins')),
  amount integer not null check (amount > 0),
  primary key (level_number, reward_kind)
);
comment on table public.city_milestone_rewards is 'What completing a level pays, issued once per town.';

create table public.city_unlockables (
  unlock_key text primary key check (unlock_key ~ '^(building|furniture|mechanic):[A-Za-z0-9_-]{1,40}$'),
  kind text not null check (kind in ('building', 'furniture', 'mechanic')),
  content_key text not null check (length(content_key) between 1 and 40),
  level_number smallint not null references public.city_level_definitions (level_number),
  collection_key text check (collection_key is null or collection_key ~ '^[a-z_]{3,40}$'),
  check (unlock_key = kind || ':' || content_key)
);
comment on table public.city_unlockables is
  'Content opened by a level: a build-menu key, a furniture key or a gameplay mechanic. Content not listed is available from level 1. A level above the last active level opens together with the last active level until it is activated.';
create index city_unlockables_level_idx on public.city_unlockables (level_number);

create table public.city_xp_sources (
  source_key text primary key check (source_key ~ '^[a-z_]{3,40}$'),
  definition_version integer not null check (definition_version >= 1),
  name text not null check (length(name) between 1 and 60),
  branch_key text references public.city_development_branches (branch_key),
  metric text not null check (metric ~ '^[a-z_]{2,40}$'),
  params jsonb not null default '{}'::jsonb check (jsonb_typeof(params) = 'object'),
  unit_size numeric not null check (unit_size > 0),
  tiers jsonb not null check (jsonb_typeof(tiers) = 'array' and jsonb_array_length(tiers) between 1 and 8),
  sort_order smallint not null unique check (sort_order >= 1)
);
comment on table public.city_xp_sources is
  'Configurable development XP. A source''s mark is the highest value its metric has reached. tiers is [[units up to, XP per unit], ...] with null for no limit, so returns diminish as the mark grows.';

-- ------------------------------------------------------------------ security
-- Reference data: anyone may read it, only migrations write it.
alter table public.city_development_stages enable row level security;
alter table public.city_development_branches enable row level security;
alter table public.city_branch_tiers enable row level security;
alter table public.city_level_definitions enable row level security;
alter table public.city_level_prerequisites enable row level security;
alter table public.city_level_requirements enable row level security;
alter table public.city_milestone_rewards enable row level security;
alter table public.city_unlockables enable row level security;
alter table public.city_xp_sources enable row level security;
create policy city_development_stages_read on public.city_development_stages for select to anon, authenticated using (true);
create policy city_development_branches_read on public.city_development_branches for select to anon, authenticated using (true);
create policy city_branch_tiers_read on public.city_branch_tiers for select to anon, authenticated using (true);
create policy city_level_definitions_read on public.city_level_definitions for select to anon, authenticated using (true);
create policy city_level_prerequisites_read on public.city_level_prerequisites for select to anon, authenticated using (true);
create policy city_level_requirements_read on public.city_level_requirements for select to anon, authenticated using (true);
create policy city_milestone_rewards_read on public.city_milestone_rewards for select to anon, authenticated using (true);
create policy city_unlockables_read on public.city_unlockables for select to anon, authenticated using (true);
create policy city_xp_sources_read on public.city_xp_sources for select to anon, authenticated using (true);
revoke all on public.city_development_stages, public.city_development_branches, public.city_branch_tiers, public.city_level_definitions, public.city_level_prerequisites, public.city_level_requirements, public.city_milestone_rewards, public.city_unlockables, public.city_xp_sources
  from anon, authenticated;
grant select on public.city_development_stages, public.city_development_branches, public.city_branch_tiers, public.city_level_definitions, public.city_level_prerequisites, public.city_level_requirements, public.city_milestone_rewards, public.city_unlockables, public.city_xp_sources
  to anon, authenticated;

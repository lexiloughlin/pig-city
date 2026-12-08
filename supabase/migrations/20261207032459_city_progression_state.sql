-- City Development Pathway, part 5 of 6: per-town progression tables (see 20261207010000 for the design).
-- Rows are written only by public.sync_city_progression (part 6).

-- ------------------------------------------------------------------ per-town progression
create table public.city_progression (
  town_id uuid primary key references public.towns (id) on delete cascade,
  mode text not null check (mode in ('campaign', 'legacy', 'sandbox')),
  origin text not null default 'new' check (origin in ('new', 'existing')),
  free_build_used boolean not null default false,
  city_level smallint not null default 1 references public.city_level_definitions (level_number),
  verified_level smallint not null default 0 check (verified_level between 0 and 50),
  development_xp integer not null default 0 check (development_xp >= 0),
  reported_xp integer not null default 0 check (reported_xp >= 0),
  marks jsonb not null default '{}'::jsonb check (jsonb_typeof(marks) = 'object'),
  objectives_met jsonb not null default '{}'::jsonb check (jsonb_typeof(objectives_met) = 'object'),
  branch_tiers jsonb not null default '{}'::jsonb check (jsonb_typeof(branch_tiers) = 'object'),
  pinned_requirement text references public.city_level_requirements (requirement_key),
  requests_done integer not null default 0 check (requests_done >= 0),
  definition_version integer not null check (definition_version >= 1),
  town_version integer not null check (town_version >= 1),
  game_day integer not null check (game_day >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.city_progression is
  'Current city development state of a cloud town, projected from its accepted checkpoint. mode campaign: content opens with the level; legacy (a town that existed before the pathway) and sandbox (a new town): no locks, the pathway still counts. origin never changes; free_build_used is true once the town has ever played without locks. development_xp, marks, objectives_met and branch_tiers are recomputed by the server; reported_xp is what the save claims. city_level is the highest completed level, verified_level the highest level with every level up to it server-verified.';

create table public.city_level_completions (
  town_id uuid not null references public.city_progression (town_id) on delete cascade,
  level_number smallint not null references public.city_level_definitions (level_number),
  source text not null check (source in ('earned', 'assessed')),
  verification text not null check (verification in ('server_verified', 'client_reported')),
  claim_id uuid,
  game_day integer not null check (game_day >= 1),
  town_version integer not null check (town_version >= 1),
  completed_at timestamptz not null default now(),
  verified_at timestamptz,
  primary key (town_id, level_number),
  check ((source = 'earned') = (claim_id is not null)),
  check ((verification = 'server_verified') = (verified_at is not null))
);
comment on table public.city_level_completions is
  'One row per completed level per town. source assessed: reached before the pathway existed, placed from the town''s state with no reward. verification says whether the accepted checkpoint supported the completion.';

create table public.city_reward_claims (
  town_id uuid not null,
  level_number smallint not null,
  reward_kind text not null check (reward_kind in ('coins')),
  amount integer not null check (amount > 0),
  claim_id uuid not null,
  game_day integer not null check (game_day >= 1),
  claimed_at timestamptz not null default now(),
  primary key (town_id, level_number, reward_kind),
  unique (claim_id, reward_kind),
  foreign key (town_id, level_number) references public.city_level_completions (town_id, level_number) on delete cascade,
  foreign key (level_number, reward_kind) references public.city_milestone_rewards (level_number, reward_kind)
);
comment on table public.city_reward_claims is
  'Coins issued for a completed level: at most one claim per town, level and reward, and a claim id is used once.';

create table public.city_unlock_records (
  town_id uuid not null references public.city_progression (town_id) on delete cascade,
  unlock_key text not null references public.city_unlockables (unlock_key),
  source text not null check (source in ('level', 'owned')),
  level_number smallint references public.city_level_definitions (level_number),
  unlocked_at timestamptz not null default now(),
  primary key (town_id, unlock_key),
  check ((source = 'level') = (level_number is not null))
);
comment on table public.city_unlock_records is
  'Content a town may build in campaign mode. owned: the town already had it (before the pathway, or built while in a free mode), so it stays available whatever its level.';

create table public.city_xp_events (
  town_id uuid not null references public.city_progression (town_id) on delete cascade,
  source_key text not null references public.city_xp_sources (source_key),
  mark_to numeric not null check (mark_to >= 0),
  mark_from numeric not null check (mark_from >= 0),
  xp integer not null check (xp >= 0),
  game_day integer not null check (game_day >= 1),
  town_version integer not null check (town_version >= 1),
  recorded_at timestamptz not null default now(),
  primary key (town_id, source_key, mark_to),
  check (mark_to > mark_from)
);
comment on table public.city_xp_events is
  'Development XP history: one row each time an accepted checkpoint raises a source''s mark. The sum of xp per town equals city_progression.development_xp.';
create index city_xp_events_town_day_idx on public.city_xp_events (town_id, game_day);

create table public.city_branch_progress (
  town_id uuid not null references public.city_progression (town_id) on delete cascade,
  branch_key text not null,
  tier smallint not null,
  branch_xp integer not null check (branch_xp >= 0),
  game_day integer not null check (game_day >= 1),
  reached_at timestamptz not null default now(),
  primary key (town_id, branch_key, tier),
  foreign key (branch_key, tier) references public.city_branch_tiers (branch_key, tier)
);
comment on table public.city_branch_progress is 'When a town first reached each branch tier.';

-- ------------------------------------------------------------------ security
-- A player reads the rows of their own towns. Nobody writes directly: public.sync_city_progression does.
alter table public.city_progression enable row level security;
alter table public.city_level_completions enable row level security;
alter table public.city_reward_claims enable row level security;
alter table public.city_unlock_records enable row level security;
alter table public.city_xp_events enable row level security;
alter table public.city_branch_progress enable row level security;
create policy city_progression_owner_read on public.city_progression for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy city_level_completions_owner_read on public.city_level_completions for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy city_reward_claims_owner_read on public.city_reward_claims for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy city_unlock_records_owner_read on public.city_unlock_records for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy city_xp_events_owner_read on public.city_xp_events for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy city_branch_progress_owner_read on public.city_branch_progress for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
revoke all on public.city_progression, public.city_level_completions, public.city_reward_claims, public.city_unlock_records, public.city_xp_events, public.city_branch_progress
  from anon, authenticated;
grant select on public.city_progression, public.city_level_completions, public.city_reward_claims, public.city_unlock_records, public.city_xp_events, public.city_branch_progress
  to authenticated;

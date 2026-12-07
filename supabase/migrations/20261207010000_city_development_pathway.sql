-- City Development Pathway: 50 city levels in 10 stages, objectives, development XP, branches, unlocks,
-- rewards and per-town progression.
--
-- Design
--   * Definitions are versioned reference data that mirror assets/js/city-progression.js. The rows between
--     the GENERATED markers are written by scripts/build-city-progression-sql.cjs.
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
-- Additive only: no existing table, function, policy or row is changed.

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

-- BEGIN GENERATED DEFINITIONS (scripts/build-city-progression-sql.cjs)
insert into public.city_development_stages
  (stage_number, stage_key, name, description, level_from, level_to)
values
  (1, 'tiny_settlement', 'Tiny Settlement', 'A handful of cottages, a hay field and big plans.', 1, 5),
  (2, 'growing_village', 'Growing Village', 'Shops open, neighbours arrive and the village finds its feet.', 6, 10),
  (3, 'small_town', 'Small Town', 'Job City wakes up and pigs start commuting.', 11, 15),
  (4, 'thriving_town', 'Thriving Town', 'Islands, a stock exchange and a busy downtown.', 16, 20),
  (5, 'established_city', 'Established City', 'Transit lines and a proper city government.', 21, 25),
  (6, 'metropolitan_city', 'Metropolitan City', 'Districts with their own character and a skyline.', 26, 30),
  (7, 'regional_capital', 'Regional Capital', 'Neighbouring towns look to Pig City.', 31, 35),
  (8, 'economic_powerhouse', 'Economic Powerhouse', 'Factories, finance and trade at full speed.', 36, 40),
  (9, 'world_class_city', 'World-Class City', 'Visitors come from everywhere.', 41, 45),
  (10, 'pig_city_empire', 'Pig City Empire', 'A legend among guinea pig cities.', 46, 50);

insert into public.city_development_branches
  (branch_key, name, description, icon_key, sort_order)
values
  ('agriculture', 'Agriculture & Industry', 'Farming, Hay Mill production, manufacturing, distribution and regional trade.', 'farm', 1),
  ('commerce', 'Commerce & Finance', 'Retail, entrepreneurship, banking, corporations, the stock exchange and property investment.', 'shop', 2),
  ('infrastructure', 'Infrastructure & Government', 'Housing, roads, public services, transportation, utilities and regional administration.', 'townhall', 3),
  ('culture', 'Culture & Quality of Life', 'Art, education, entertainment, tourism, parks, festivals and prestigious architecture.', 'park', 4);

insert into public.city_branch_tiers
  (branch_key, tier, title, xp_required)
values
  ('agriculture', 1, 'Seedling Patch', 60),
  ('agriculture', 2, 'Market Garden', 140),
  ('agriculture', 3, 'Hay Baron', 260),
  ('agriculture', 4, 'Mill Town', 420),
  ('agriculture', 5, 'Works District', 640),
  ('agriculture', 6, 'Industrial Belt', 920),
  ('agriculture', 7, 'Freight Hub', 1300),
  ('agriculture', 8, 'Trade Region', 1800),
  ('agriculture', 9, 'Export Giant', 2400),
  ('agriculture', 10, 'Breadbasket of the World', 3200),
  ('commerce', 1, 'Corner Stall', 60),
  ('commerce', 2, 'High Street', 140),
  ('commerce', 3, 'Merchant Guild', 260),
  ('commerce', 4, 'Banking House', 420),
  ('commerce', 5, 'Exchange Floor', 640),
  ('commerce', 6, 'Corporate Row', 920),
  ('commerce', 7, 'Investment Capital', 1300),
  ('commerce', 8, 'Financial Centre', 1800),
  ('commerce', 9, 'Market Maker', 2400),
  ('commerce', 10, 'Wheek Street Legend', 3200),
  ('infrastructure', 1, 'Dirt Lanes', 60),
  ('infrastructure', 2, 'Paved Streets', 140),
  ('infrastructure', 3, 'Civic Works', 260),
  ('infrastructure', 4, 'Public Services', 420),
  ('infrastructure', 5, 'Borough Council', 640),
  ('infrastructure', 6, 'City Hall', 920),
  ('infrastructure', 7, 'Transit Authority', 1300),
  ('infrastructure', 8, 'Regional Office', 1800),
  ('infrastructure', 9, 'Capital District', 2400),
  ('infrastructure', 10, 'Model City', 3200),
  ('culture', 1, 'Flower Boxes', 60),
  ('culture', 2, 'Village Fête', 140),
  ('culture', 3, 'Arts Corner', 260),
  ('culture', 4, 'Festival Town', 420),
  ('culture', 5, 'Garden City', 640),
  ('culture', 6, 'Cultural Quarter', 920),
  ('culture', 7, 'Tourist Favourite', 1300),
  ('culture', 8, 'City of Arts', 1800),
  ('culture', 9, 'World Stage', 2400),
  ('culture', 10, 'Heart of the Empire', 3200);

insert into public.city_level_definitions
  (level_number, definition_version, level_key, stage_number, name, description, icon_key, xp_required, is_major, status, waits_for, next_level)
values
  (50, 1, 'pig_city_empire', 10, 'Pig City Empire', 'The whole world knows the name Pig City.', 'crown', 56600, true, 'planned', 'Empire', null),
  (49, 1, 'wonder_of_the_world', 10, 'Wonder of the World', 'A legendary building for the ages.', 'wonder', 54100, false, 'planned', 'Legendary buildings', 50),
  (48, 1, 'golden_age', 10, 'Golden Age', 'Art, science and commerce all flourish.', 'landmark', 51650, false, 'planned', 'Late-game branch content', 49),
  (47, 1, 'space_program', 10, 'Hay Rocket', 'One small step for a guinea pig.', 'rocket', 49250, false, 'planned', 'Legendary projects', 48),
  (46, 1, 'second_city', 10, 'Second City', 'A second great city rises under your flag.', 'bridge', 46900, false, 'planned', 'Multiple cities', 47),
  (45, 1, 'world_class_city', 9, 'World-Class City', 'Known everywhere for how well its pigs live.', 'landmark', 44600, true, 'planned', 'Premium architecture', 46),
  (44, 1, 'world_expo', 9, 'World Expo', 'The world visits Pig City.', 'expo', 42400, false, 'planned', 'World events', 45),
  (43, 1, 'stadium', 9, 'Popcorn Stadium', 'Match day brings the whole city together.', 'stadium', 40250, false, 'planned', 'Event venues', 44),
  (42, 1, 'grand_museum', 9, 'Grand Museum', 'A home for the city''s treasures.', 'theatre', 38150, false, 'planned', 'Museum collections', 43),
  (41, 1, 'airport', 9, 'Wheek International', 'The first flight lands.', 'airport', 36100, false, 'planned', 'Airport and tourism', 42),
  (40, 1, 'economic_powerhouse', 8, 'Economic Powerhouse', 'The strongest economy in the region.', 'exchange', 34100, true, 'planned', 'Daily economy reporting', 41),
  (39, 1, 'freight_network', 8, 'Freight Network', 'Goods move by road, rail and sea.', 'harbor', 32200, false, 'planned', 'Freight logistics', 40),
  (38, 1, 'property_market', 8, 'Property Market', 'Pigs buy, sell and invest in buildings.', 'bank', 30350, false, 'planned', 'Property investment', 39),
  (37, 1, 'corporate_row', 8, 'Corporate Row', 'Companies list on the exchange.', 'tower', 28550, false, 'planned', 'Listed corporations', 38),
  (36, 1, 'industrial_park', 8, 'Industrial Park', 'Full supply chains from field to shelf.', 'factory', 26800, false, 'planned', 'Manufacturing chains', 37),
  (35, 1, 'regional_capital', 7, 'Regional Capital', 'The region is governed from Pig City.', 'capitol', 25100, true, 'planned', 'Regions', 36),
  (34, 1, 'county_seat', 7, 'County Seat', 'Regional offices open in the capital.', 'cityhall', 23500, false, 'planned', 'Regional administration', 35),
  (33, 1, 'trade_fair', 7, 'Trade Fair', 'Merchants from every town set up stalls.', 'market', 21950, false, 'planned', 'Regional trade agreements', 34),
  (32, 1, 'farm_belt', 7, 'Farm Belt', 'Whole islands of fields feed the region.', 'farm', 20450, false, 'planned', 'Regional agriculture', 33),
  (31, 1, 'regional_rail', 7, 'Regional Rail', 'Trains link Pig City with its neighbours.', 'tram', 19000, false, 'planned', 'Rail network', 32),
  (30, 1, 'metro_charter', 6, 'Metropolitan Charter', 'Pig City becomes a metropolis.', 'metro', 17600, true, 'planned', 'District identities at scale', 31),
  (29, 1, 'skyline', 6, 'Skyline', 'High-rise homes change the horizon.', 'tower', 16300, false, 'planned', 'High-rise housing', 30),
  (28, 1, 'university', 6, 'Wheek University', 'Higher learning for ambitious pigs.', 'school', 15050, false, 'planned', 'Education careers', 29),
  (27, 1, 'arts_quarter', 6, 'Arts Quarter', 'Galleries, a theatre and a festival calendar.', 'theatre', 13850, false, 'planned', 'Festivals calendar', 28),
  (26, 1, 'harbor_district', 6, 'Harbor District', 'Ships bring goods in and take hay out.', 'harbor', 12700, false, 'planned', 'Harbor trade', 27),
  (25, 1, 'city_hall', 5, 'City Hall', 'The Established City gets its government.', 'cityhall', 11600, true, 'planned', 'City Hall, transit coverage', 26),
  (24, 1, 'water_and_power', 5, 'Water & Power', 'Utilities reach every home.', 'utility', 10600, false, 'planned', 'Utility networks', 25),
  (23, 1, 'mayoral_election', 5, 'Mayoral Election', 'The residents vote for their mayor.', 'cityhall', 9650, false, 'planned', 'Elections and approval', 24),
  (22, 1, 'city_budget', 5, 'City Budget', 'Set taxes and decide where the coins go.', 'cityhall', 8750, false, 'planned', 'Taxes and the city budget', 23),
  (21, 1, 'carrot_line', 5, 'Carrot Line', 'The first bus line runs between districts.', 'tram', 7900, false, 'planned', 'Transit routes and ridership', 22),
  (20, 1, 'resort_season', 4, 'Resort Season', 'A vacation island puts the town on the map.', 'resort', 6950, true, 'defined', null, 21),
  (19, 1, 'sister_towns', 4, 'Sister Towns', 'Found a second town across the water.', 'bridge', 6200, false, 'defined', null, 20),
  (18, 1, 'squealtopia', 4, 'Squealtopia', 'A theme park of your own.', 'ferris', 5500, false, 'defined', null, 19),
  (17, 1, 'bron_corp_tower', 4, 'Bron Corp Tower', 'The tallest tower in town, and Bronson moves in.', 'tower', 4850, false, 'defined', null, 18),
  (16, 1, 'law_and_logistics', 4, 'Law & Logistics', 'Adam opens the firm and goods start moving.', 'factory', 4250, false, 'defined', null, 17),
  (15, 1, 'town_exchange', 3, 'Town Exchange', 'The PCSE Tower opens. Pig City is a Small Town no more.', 'exchange', 3700, true, 'defined', null, 16),
  (14, 1, 'island_hopping', 3, 'Island Hopping', 'Raise an island and bridge it to town.', 'island', 3200, false, 'defined', null, 15),
  (13, 1, 'downtown_lights', 3, 'Downtown Lights', 'Ramen, mochi and coffee: downtown comes alive.', 'downtown', 2750, false, 'defined', null, 14),
  (12, 1, 'tech_start_up', 3, 'Tech Start-up', 'Wheek Tech and Hay Street bring well-paid work.', 'office', 2350, false, 'defined', null, 13),
  (11, 1, 'commuter_town', 3, 'Commuter Town', 'The morning commute begins: build up Job City.', 'office', 2000, false, 'defined', null, 12),
  (10, 1, 'village_charter', 2, 'Village Charter', 'Town Hall opens and the village earns its charter. Job City and the islands are next.', 'townhall', 1720, true, 'active', null, 11),
  (9, 1, 'safe_and_sound', 2, 'Safe and Sound', 'Fire, police and health care: the village looks after its own.', 'fire', 1500, false, 'active', null, 10),
  (8, 1, 'savings_and_loans', 2, 'Savings & Loans', 'Masaki opens the bank and the village starts to specialise.', 'bank', 1340, false, 'active', null, 9),
  (7, 1, 'market_day', 2, 'Market Day', 'Paved lanes, a fire station and a village that pays its way.', 'market', 1120, false, 'active', null, 8),
  (6, 1, 'village_green', 2, 'Village Green', 'A schoolhouse, a first neighborhood and plenty of flowers.', 'green', 920, false, 'active', null, 7),
  (5, 1, 'settlement_charter', 1, 'Settlement Charter', 'The settlement is officially on the map. Time to plan real neighborhoods.', 'charter', 670, true, 'active', null, 6),
  (4, 1, 'helping_paws', 1, 'Helping Paws', 'A park to play in, a better home and steady pay.', 'park', 460, false, 'active', null, 5),
  (3, 1, 'open_for_business', 1, 'Open for Business', 'The first café opens its doors and pigs start earning a wage.', 'shop', 300, false, 'active', null, 4),
  (2, 1, 'first_harvest', 1, 'First Harvest', 'Keep the hay coming and welcome the first piglet born in town.', 'farm', 200, false, 'active', null, 3),
  (1, 1, 'founders_meadow', 1, 'Founders'' Meadow', 'Five founders, two cottages and a meadow. Every city starts somewhere.', 'cottage', 0, false, 'active', null, 2);

insert into public.city_level_prerequisites
  (level_number, requires_level)
values
  (2, 1),
  (3, 2),
  (4, 3),
  (5, 4),
  (6, 5),
  (7, 6),
  (8, 7),
  (9, 8),
  (10, 9),
  (11, 10),
  (12, 11),
  (13, 12),
  (14, 13),
  (15, 14),
  (16, 15),
  (17, 16),
  (18, 17),
  (19, 18),
  (20, 19),
  (21, 20),
  (22, 21),
  (23, 22),
  (24, 23),
  (25, 24),
  (26, 25),
  (27, 26),
  (28, 27),
  (29, 28),
  (30, 29),
  (31, 30),
  (32, 31),
  (33, 32),
  (34, 33),
  (35, 34),
  (36, 35),
  (37, 36),
  (38, 37),
  (39, 38),
  (40, 39),
  (41, 40),
  (42, 41),
  (43, 42),
  (44, 43),
  (45, 44),
  (46, 45),
  (47, 46),
  (48, 47),
  (49, 48),
  (50, 49);

insert into public.city_level_requirements
  (requirement_key, level_number, sort_order, metric, params, target, counts_for_assessment, label, hint)
values
  ('L1.1', 1, 1, 'population', '{}'::jsonb, 1, true, 'Found your town', 'Your founders have already moved in.'),
  ('L2.1', 2, 1, 'population', '{}'::jsonb, 7, true, 'Reach 7 residents', 'Happy, fed pigs have piglets while there is a free bed. Check that New piglets is on in the Residents panel.'),
  ('L2.2', 2, 2, 'building_count', '{"types":["hay"]}'::jsonb, 2, true, 'Have 2 Hay Fields', 'Build one more Hay Field from Homes & food.'),
  ('L2.3', 2, 3, 'coverage', '{"types":["water"],"per":8}'::jsonb, 100, false, 'Water for every pig', 'One Water Tower serves 8 pigs.'),
  ('L3.1', 3, 1, 'building_count', '{"types":["hutch"]}'::jsonb, 3, true, 'Have 3 homes', 'Build another Cavy Cottage.'),
  ('L3.2', 3, 2, 'population', '{}'::jsonb, 8, true, 'Reach 8 residents', 'Piglets arrive while homes have a free bed.'),
  ('L3.3', 3, 3, 'building_count', '{"types":["cafe"]}'::jsonb, 1, true, 'Open a Hay Latte Café', 'Shops & jobs, unlocked at Level 2.'),
  ('L3.4', 3, 4, 'employed', '{}'::jsonb, 2, true, 'Have 2 pigs with jobs', 'Grown-up pigs apply for open jobs on their own.'),
  ('L4.1', 4, 1, 'population', '{}'::jsonb, 10, true, 'Reach 10 residents', ''),
  ('L4.2', 4, 2, 'housing_coverage', '{}'::jsonb, 100, false, 'A bed for every pig', 'Build or upgrade homes until beds cover every resident.'),
  ('L4.3', 4, 3, 'building_count', '{"types":["park"]}'::jsonb, 1, true, 'Build a Play Park', 'Homes & food, unlocked at Level 2.'),
  ('L4.4', 4, 4, 'upgrade_levels', '{}'::jsonb, 1, true, 'Upgrade a building', 'Use the Upgrade tool, unlocked at Level 3.'),
  ('L4.5', 4, 5, 'stat', '{"key":"jobPay"}'::jsonb, 250, true, 'Earn 250 coins in wages', 'Pigs with jobs are paid every shift. More jobs filled means faster pay.'),
  ('L5.1', 5, 1, 'population', '{}'::jsonb, 12, true, 'Reach 12 residents', ''),
  ('L5.2', 5, 2, 'happiness_avg', '{}'::jsonb, 70, false, 'Average happiness of 70', 'Sweep up, build parks and decorations, make homes cozy, give treats and pets.'),
  ('L5.3', 5, 3, 'building_count', '{"types":["vet","sitter"]}'::jsonb, 1, true, 'Hire a helper: Vet or Pig Sitter', 'Helpers, unlocked at Level 3.'),
  ('L5.4', 5, 4, 'goals_done', '{}'::jsonb, 8, true, 'Earn 8 goal badges', 'See the Goals panel.'),
  ('L5.5', 5, 5, 'requests_done', '{}'::jsonb, 3, false, 'Complete 3 town requests', 'Town requests appear on the City Journey card.'),
  ('L5.6', 5, 6, 'branch_tiers', '{"min_tier":1}'::jsonb, 1, true, 'Reach tier 1 in any branch', 'Open the City Journey to see your four branches. Any branch counts, so build the town you like.'),
  ('L6.1', 6, 1, 'population', '{}'::jsonb, 14, true, 'Reach 14 residents', ''),
  ('L6.2', 6, 2, 'building_count', '{"types":["school"]}'::jsonb, 1, true, 'Build a Piglet Schoolhouse', 'Town, unlocked at Level 4.'),
  ('L6.3', 6, 3, 'list_total', '{"paths":[["hoods","home"],["hoods","city"]]}'::jsonb, 1, true, 'Draw a neighborhood', 'Planning > Neighborhood, unlocked at Level 5.'),
  ('L6.4', 6, 4, 'distinct_types', '{"types":["cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb, 3, true, 'Run 3 different kinds of business', 'Cafés, shops, salons, stands and diners all count.'),
  ('L6.5', 6, 5, 'building_count', '{"types":["tree","flowers","bench","lantern","pond","hedge","planter","table","busstop","parkedcar","mailbox","trash","coffeecart","tunnel","statue","blossom","bikerack","citytree","streetlamp","fountain","ticker","hydrant","palm","resortsign"]}'::jsonb, 10, true, 'Place 10 decorations', ''),
  ('L6.6', 6, 6, 'employment_rate', '{}'::jsonb, 50, false, 'Half of the grown-ups have jobs', ''),
  ('L7.1', 7, 1, 'population', '{}'::jsonb, 16, true, 'Reach 16 residents', ''),
  ('L7.2', 7, 2, 'building_count', '{"types":["fire"]}'::jsonb, 1, true, 'Build a Fire Station', 'Town, unlocked at Level 6.'),
  ('L7.3', 7, 3, 'stat', '{"key":"jobPay"}'::jsonb, 2000, true, 'Earn 2,000 coins in wages', ''),
  ('L7.4', 7, 4, 'list_total', '{"paths":[["roads","home"],["roads","city"]]}'::jsonb, 12, true, 'Pave 12 road tiles', 'Planning > Road.'),
  ('L7.5', 7, 5, 'furniture_items', '{}'::jsonb, 12, true, 'Furnish homes with 12 items', 'Go inside a home to decorate it.'),
  ('L7.6', 7, 6, 'requests_done', '{}'::jsonb, 6, false, 'Complete 6 town requests', ''),
  ('L8.1', 8, 1, 'population', '{}'::jsonb, 18, true, 'Reach 18 residents', ''),
  ('L8.2', 8, 2, 'building_count', '{"types":["bank"]}'::jsonb, 1, true, 'Open Masaki Capital', 'Shops & jobs, unlocked at Level 7. It also opens the bank and the PCSE.'),
  ('L8.3', 8, 3, 'upgrade_levels', '{}'::jsonb, 4, true, 'Make 4 building upgrades', ''),
  ('L8.4', 8, 4, 'happiness_avg', '{}'::jsonb, 72, false, 'Average happiness of 72', ''),
  ('L8.5', 8, 5, 'branch_tiers', '{"min_tier":2}'::jsonb, 1, true, 'Reach tier 2 in any branch', 'Open the City Journey to see your four branches. Any branch counts, so build the town you like.'),
  ('L9.1', 9, 1, 'population', '{}'::jsonb, 20, true, 'Reach 20 residents', ''),
  ('L9.2', 9, 2, 'building_count', '{"types":["police"]}'::jsonb, 1, true, 'Build a Police Station', 'Town, unlocked at Level 8.'),
  ('L9.3', 9, 3, 'building_count', '{"types":["park","vet","hospital","school","library","fire","police","post","church","townhall"]}'::jsonb, 5, true, 'Run 5 public services', 'Parks, vets, hospitals, schools, libraries, post offices, chapels, fire and police.'),
  ('L9.4', 9, 4, 'stat', '{"key":"jobPay"}'::jsonb, 5000, true, 'Earn 5,000 coins in wages', ''),
  ('L9.5', 9, 5, 'requests_done', '{}'::jsonb, 10, false, 'Complete 10 town requests', ''),
  ('L9.6', 9, 6, 'branch_tiers', '{"min_tier":2}'::jsonb, 2, true, 'Reach tier 2 in two branches', 'Open the City Journey to see your four branches. Any branch counts, so build the town you like.'),
  ('L10.1', 10, 1, 'population', '{}'::jsonb, 24, true, 'Reach 24 residents', ''),
  ('L10.2', 10, 2, 'building_count', '{"types":["townhall"]}'::jsonb, 1, true, 'Build the Town Hall', 'Town, unlocked at Level 9.'),
  ('L10.3', 10, 3, 'housing_coverage', '{}'::jsonb, 100, false, 'A bed for every pig', ''),
  ('L10.4', 10, 4, 'employment_rate', '{}'::jsonb, 60, false, '60% of the grown-ups have jobs', ''),
  ('L10.5', 10, 5, 'goals_done', '{}'::jsonb, 15, true, 'Earn 15 goal badges', ''),
  ('L10.6', 10, 6, 'branch_tiers', '{"min_tier":3}'::jsonb, 1, true, 'Reach tier 3 in any branch', 'Open the City Journey to see your four branches. Any branch counts, so build the town you like.'),
  ('L11.1', 11, 1, null, '{}'::jsonb, null, true, 'Reach 28 residents', ''),
  ('L11.2', 11, 2, null, '{}'::jsonb, null, true, 'Have 6 pigs working in Job City', ''),
  ('L11.3', 11, 3, null, '{}'::jsonb, null, true, 'Build a Hay Factory or Veggie Market', ''),
  ('L11.4', 11, 4, null, '{}'::jsonb, null, true, 'Pave 30 road tiles', ''),
  ('L12.1', 12, 1, null, '{}'::jsonb, null, true, 'Reach 32 residents', ''),
  ('L12.2', 12, 2, null, '{}'::jsonb, null, true, 'Fill every job at Wheek Tech HQ', ''),
  ('L12.3', 12, 3, null, '{}'::jsonb, null, true, 'Open a Hay Street Office', ''),
  ('L12.4', 12, 4, null, '{}'::jsonb, null, true, 'Earn 3,000 coins in wages', ''),
  ('L13.1', 13, 1, null, '{}'::jsonb, null, true, 'Reach 36 residents', ''),
  ('L13.2', 13, 2, null, '{}'::jsonb, null, true, 'Open 3 downtown food businesses', ''),
  ('L13.3', 13, 3, null, '{}'::jsonb, null, true, 'Serve 300 coins of customers', ''),
  ('L13.4', 13, 4, null, '{}'::jsonb, null, true, 'Have 3 neighborhoods with active zoning bonuses', ''),
  ('L14.1', 14, 1, null, '{}'::jsonb, null, true, 'Reach 40 residents', ''),
  ('L14.2', 14, 2, null, '{}'::jsonb, null, true, 'Raise an island', ''),
  ('L14.3', 14, 3, null, '{}'::jsonb, null, true, 'Connect it with a bridge', ''),
  ('L14.4', 14, 4, null, '{}'::jsonb, null, true, 'Reach tier 4 in any branch', ''),
  ('L15.1', 15, 1, null, '{}'::jsonb, null, true, 'Reach 45 residents', ''),
  ('L15.2', 15, 2, null, '{}'::jsonb, null, true, 'Build the PCSE Tower', ''),
  ('L15.3', 15, 3, null, '{}'::jsonb, null, true, 'Own stocks worth 1,000 coins', ''),
  ('L15.4', 15, 4, null, '{}'::jsonb, null, true, 'Run 15 businesses of 8 kinds', ''),
  ('L15.5', 15, 5, null, '{}'::jsonb, null, true, 'Reach tier 4 in two branches', ''),
  ('L16.1', 16, 1, null, '{}'::jsonb, null, true, 'Reach 50 residents', ''),
  ('L16.2', 16, 2, null, '{}'::jsonb, null, true, 'Open Adam & Associates', ''),
  ('L16.3', 16, 3, null, '{}'::jsonb, null, true, 'Run a Distribution Center (economy beta)', ''),
  ('L16.4', 16, 4, null, '{}'::jsonb, null, true, 'Complete 20 town requests', ''),
  ('L17.1', 17, 1, null, '{}'::jsonb, null, true, 'Reach 55 residents', ''),
  ('L17.2', 17, 2, null, '{}'::jsonb, null, true, 'Build Bron Corp', ''),
  ('L17.3', 17, 3, null, '{}'::jsonb, null, true, 'Fill all 4 banker jobs', ''),
  ('L17.4', 17, 4, null, '{}'::jsonb, null, true, 'Keep average happiness at 75', ''),
  ('L18.1', 18, 1, null, '{}'::jsonb, null, true, 'Reach 60 residents', ''),
  ('L18.2', 18, 2, null, '{}'::jsonb, null, true, 'Build Squealtopia HQ', ''),
  ('L18.3', 18, 3, null, '{}'::jsonb, null, true, 'Run 5 rides in the park', ''),
  ('L18.4', 18, 4, null, '{}'::jsonb, null, true, 'Earn 300 coins from park guests', ''),
  ('L19.1', 19, 1, null, '{}'::jsonb, null, true, 'Reach 68 residents', ''),
  ('L19.2', 19, 2, null, '{}'::jsonb, null, true, 'Found a new island town', ''),
  ('L19.3', 19, 3, null, '{}'::jsonb, null, true, 'Have 4 islands', ''),
  ('L19.4', 19, 4, null, '{}'::jsonb, null, true, 'Reach tier 5 in any branch', ''),
  ('L20.1', 20, 1, null, '{}'::jsonb, null, true, 'Reach 75 residents', ''),
  ('L20.2', 20, 2, null, '{}'::jsonb, null, true, 'Build the Vacation island', ''),
  ('L20.3', 20, 3, null, '{}'::jsonb, null, true, 'Staff every resort venue', ''),
  ('L20.4', 20, 4, null, '{}'::jsonb, null, true, 'Earn 28 goal badges', ''),
  ('L20.5', 20, 5, null, '{}'::jsonb, null, true, 'Reach tier 5 in two branches', ''),
  ('L21.1', 21, 1, null, '{}'::jsonb, null, true, 'Run a Carrot Line route between 3 stops', ''),
  ('L21.2', 21, 2, null, '{}'::jsonb, null, true, 'Carry 100 riders in a day', ''),
  ('L22.1', 22, 1, null, '{}'::jsonb, null, true, 'Pass a balanced city budget', ''),
  ('L22.2', 22, 2, null, '{}'::jsonb, null, true, 'Fund 4 public services for 3 days', ''),
  ('L23.1', 23, 1, null, '{}'::jsonb, null, true, 'Hold the first election', ''),
  ('L23.2', 23, 2, null, '{}'::jsonb, null, true, 'Win approval from 60% of residents', ''),
  ('L24.1', 24, 1, null, '{}'::jsonb, null, true, 'Connect every home to water and power', ''),
  ('L24.2', 24, 2, null, '{}'::jsonb, null, true, 'Have no outages for 3 days', ''),
  ('L25.1', 25, 1, null, '{}'::jsonb, null, true, 'Build City Hall', ''),
  ('L25.2', 25, 2, null, '{}'::jsonb, null, true, 'Reach 110 residents', ''),
  ('L25.3', 25, 3, null, '{}'::jsonb, null, true, 'Reach 80% transit coverage', ''),
  ('L26.1', 26, 1, null, '{}'::jsonb, null, true, 'Build the harbor', ''),
  ('L26.2', 26, 2, null, '{}'::jsonb, null, true, 'Complete 5 trade shipments', ''),
  ('L27.1', 27, 1, null, '{}'::jsonb, null, true, 'Hold 3 festivals', ''),
  ('L27.2', 27, 2, null, '{}'::jsonb, null, true, 'Host 10 exhibitions', ''),
  ('L28.1', 28, 1, null, '{}'::jsonb, null, true, 'Build the university', ''),
  ('L28.2', 28, 2, null, '{}'::jsonb, null, true, 'Graduate 10 pigs', ''),
  ('L29.1', 29, 1, null, '{}'::jsonb, null, true, 'Build 5 apartment towers', ''),
  ('L29.2', 29, 2, null, '{}'::jsonb, null, true, 'House 150 residents', ''),
  ('L30.1', 30, 1, null, '{}'::jsonb, null, true, 'Reach 160 residents', ''),
  ('L30.2', 30, 2, null, '{}'::jsonb, null, true, 'Run 4 distinct districts', ''),
  ('L30.3', 30, 3, null, '{}'::jsonb, null, true, 'Keep every city need met for 5 days', ''),
  ('L31.1', 31, 1, null, '{}'::jsonb, null, true, 'Build a rail station', ''),
  ('L31.2', 31, 2, null, '{}'::jsonb, null, true, 'Run a line to a sister town', ''),
  ('L32.1', 32, 1, null, '{}'::jsonb, null, true, 'Run a farm island', ''),
  ('L32.2', 32, 2, null, '{}'::jsonb, null, true, 'Export 500 hay', ''),
  ('L33.1', 33, 1, null, '{}'::jsonb, null, true, 'Host the trade fair', ''),
  ('L33.2', 33, 2, null, '{}'::jsonb, null, true, 'Sign 3 trade agreements', ''),
  ('L34.1', 34, 1, null, '{}'::jsonb, null, true, 'Open the regional office', ''),
  ('L34.2', 34, 2, null, '{}'::jsonb, null, true, 'Administer 3 towns', ''),
  ('L35.1', 35, 1, null, '{}'::jsonb, null, true, 'Reach 220 residents', ''),
  ('L35.2', 35, 2, null, '{}'::jsonb, null, true, 'Lead a region of 4 towns', ''),
  ('L36.1', 36, 1, null, '{}'::jsonb, null, true, 'Run 5 complete supply chains', ''),
  ('L36.2', 36, 2, null, '{}'::jsonb, null, true, 'Have no shortages for 5 days', ''),
  ('L37.1', 37, 1, null, '{}'::jsonb, null, true, 'List 5 local companies on the PCSE', ''),
  ('L37.2', 37, 2, null, '{}'::jsonb, null, true, 'Pay 1,000 coins in dividends', ''),
  ('L38.1', 38, 1, null, '{}'::jsonb, null, true, 'Complete 20 property sales', ''),
  ('L38.2', 38, 2, null, '{}'::jsonb, null, true, 'Reach a 10,000 coin property index', ''),
  ('L39.1', 39, 1, null, '{}'::jsonb, null, true, 'Move 1,000 goods in a day', ''),
  ('L39.2', 39, 2, null, '{}'::jsonb, null, true, 'Link 3 warehouses', ''),
  ('L40.1', 40, 1, null, '{}'::jsonb, null, true, 'Reach 300 residents', ''),
  ('L40.2', 40, 2, null, '{}'::jsonb, null, true, 'Earn 5,000 coins a day', ''),
  ('L40.3', 40, 3, null, '{}'::jsonb, null, true, 'Keep unemployment under 5%', ''),
  ('L41.1', 41, 1, null, '{}'::jsonb, null, true, 'Build the airport', ''),
  ('L41.2', 41, 2, null, '{}'::jsonb, null, true, 'Welcome 200 visitors', ''),
  ('L42.1', 42, 1, null, '{}'::jsonb, null, true, 'Build the museum', ''),
  ('L42.2', 42, 2, null, '{}'::jsonb, null, true, 'Display 30 artworks', ''),
  ('L43.1', 43, 1, null, '{}'::jsonb, null, true, 'Build the stadium', ''),
  ('L43.2', 43, 2, null, '{}'::jsonb, null, true, 'Host 5 events', ''),
  ('L44.1', 44, 1, null, '{}'::jsonb, null, true, 'Host the Expo', ''),
  ('L44.2', 44, 2, null, '{}'::jsonb, null, true, 'Reach 500 visitors in a day', ''),
  ('L45.1', 45, 1, null, '{}'::jsonb, null, true, 'Reach 400 residents', ''),
  ('L45.2', 45, 2, null, '{}'::jsonb, null, true, 'Keep average happiness at 85', ''),
  ('L45.3', 45, 3, null, '{}'::jsonb, null, true, 'Own 3 premium landmarks', ''),
  ('L46.1', 46, 1, null, '{}'::jsonb, null, true, 'Grow a second city to Level 20', ''),
  ('L47.1', 47, 1, null, '{}'::jsonb, null, true, 'Build the launch site', ''),
  ('L47.2', 47, 2, null, '{}'::jsonb, null, true, 'Complete the Hay Rocket', ''),
  ('L48.1', 48, 1, null, '{}'::jsonb, null, true, 'Reach tier 10 in two branches', ''),
  ('L49.1', 49, 1, null, '{}'::jsonb, null, true, 'Complete a legendary building', ''),
  ('L50.1', 50, 1, null, '{}'::jsonb, null, true, 'Reach 600 residents', ''),
  ('L50.2', 50, 2, null, '{}'::jsonb, null, true, 'Lead 3 regions', ''),
  ('L50.3', 50, 3, null, '{}'::jsonb, null, true, 'Reach tier 10 in every branch', '');

insert into public.city_milestone_rewards
  (level_number, reward_kind, amount)
values
  (1, 'coins', 20),
  (2, 'coins', 30),
  (3, 'coins', 40),
  (4, 'coins', 50),
  (5, 'coins', 100),
  (6, 'coins', 70),
  (7, 'coins', 80),
  (8, 'coins', 90),
  (9, 'coins', 110),
  (10, 'coins', 250),
  (11, 'coins', 120),
  (12, 'coins', 130),
  (13, 'coins', 140),
  (14, 'coins', 150),
  (15, 'coins', 350),
  (16, 'coins', 170),
  (17, 'coins', 190),
  (18, 'coins', 210),
  (19, 'coins', 230),
  (20, 'coins', 500),
  (21, 'coins', 260),
  (22, 'coins', 280),
  (23, 'coins', 300),
  (24, 'coins', 320),
  (25, 'coins', 800),
  (26, 'coins', 360),
  (27, 'coins', 380),
  (28, 'coins', 400),
  (29, 'coins', 420),
  (30, 'coins', 1200),
  (31, 'coins', 460),
  (32, 'coins', 480),
  (33, 'coins', 500),
  (34, 'coins', 520),
  (35, 'coins', 1600),
  (36, 'coins', 560),
  (37, 'coins', 580),
  (38, 'coins', 600),
  (39, 'coins', 620),
  (40, 'coins', 2000),
  (41, 'coins', 660),
  (42, 'coins', 680),
  (43, 'coins', 700),
  (44, 'coins', 720),
  (45, 'coins', 2500),
  (46, 'coins', 760),
  (47, 'coins', 780),
  (48, 'coins', 800),
  (49, 'coins', 820),
  (50, 'coins', 5000);

insert into public.city_unlockables
  (unlock_key, kind, content_key, level_number, collection_key)
values
  ('building:cafe', 'building', 'cafe', 2, null),
  ('building:roomba', 'building', 'roomba', 2, null),
  ('building:park', 'building', 'park', 2, null),
  ('building:lantern', 'building', 'lantern', 2, null),
  ('building:hedge', 'building', 'hedge', 2, null),
  ('building:planter', 'building', 'planter', 2, null),
  ('building:mailbox', 'building', 'mailbox', 2, null),
  ('furniture:chair', 'furniture', 'chair', 2, 'cottage_basics'),
  ('furniture:bookshelf', 'furniture', 'bookshelf', 2, 'cottage_basics'),
  ('furniture:dresser', 'furniture', 'dresser', 2, 'cottage_basics'),
  ('furniture:nightstand', 'furniture', 'nightstand', 2, 'cottage_basics'),
  ('furniture:basket', 'furniture', 'basket', 2, 'cottage_basics'),
  ('furniture:cabinet', 'furniture', 'cabinet', 2, 'cottage_basics'),
  ('furniture:counter', 'furniture', 'counter', 2, 'cottage_basics'),
  ('furniture:sink', 'furniture', 'sink', 2, 'cottage_basics'),
  ('furniture:curtains', 'furniture', 'curtains', 2, 'cottage_basics'),
  ('furniture:rack', 'furniture', 'rack', 2, 'cottage_basics'),
  ('furniture:hangplant', 'furniture', 'hangplant', 2, 'cottage_basics'),
  ('furniture:tulip', 'furniture', 'tulip', 2, 'cottage_basics'),
  ('furniture:ottoman', 'furniture', 'ottoman', 2, 'cottage_basics'),
  ('furniture:flowers', 'furniture', 'flowers', 2, 'cottage_basics'),
  ('furniture:pillow', 'furniture', 'pillow', 2, 'cottage_basics'),
  ('furniture:blanket', 'furniture', 'blanket', 2, 'cottage_basics'),
  ('building:store', 'building', 'store', 3, null),
  ('building:popcorn-kiosk', 'building', 'popcorn-kiosk', 3, null),
  ('building:clover-produce-stand', 'building', 'clover-produce-stand', 3, null),
  ('building:vet', 'building', 'vet', 3, null),
  ('building:sitter', 'building', 'sitter', 3, null),
  ('building:trash', 'building', 'trash', 3, null),
  ('building:bikerack', 'building', 'bikerack', 3, null),
  ('mechanic:upgrades', 'mechanic', 'upgrades', 3, null),
  ('furniture:fridge', 'furniture', 'fridge', 3, 'country_kitchen'),
  ('furniture:stove', 'furniture', 'stove', 3, 'country_kitchen'),
  ('furniture:microwave', 'furniture', 'microwave', 3, 'country_kitchen'),
  ('furniture:dishwasher', 'furniture', 'dishwasher', 3, 'country_kitchen'),
  ('furniture:diningTable', 'furniture', 'diningTable', 3, 'country_kitchen'),
  ('furniture:diningChair', 'furniture', 'diningChair', 3, 'country_kitchen'),
  ('furniture:kitchenIsland', 'furniture', 'kitchenIsland', 3, 'country_kitchen'),
  ('furniture:kitchenBar', 'furniture', 'kitchenBar', 3, 'country_kitchen'),
  ('furniture:oven', 'furniture', 'oven', 3, 'country_kitchen'),
  ('furniture:towel', 'furniture', 'towel', 3, 'country_kitchen'),
  ('furniture:toilet', 'furniture', 'toilet', 3, 'country_kitchen'),
  ('furniture:shower', 'furniture', 'shower', 3, 'country_kitchen'),
  ('furniture:bathtub', 'furniture', 'bathtub', 3, 'country_kitchen'),
  ('building:salon', 'building', 'salon', 4, null),
  ('building:school', 'building', 'school', 4, null),
  ('building:pond', 'building', 'pond', 4, null),
  ('building:table', 'building', 'table', 4, null),
  ('building:coffeecart', 'building', 'coffeecart', 4, null),
  ('furniture:wardrobe', 'furniture', 'wardrobe', 4, 'sweet_dreams'),
  ('furniture:vanity', 'furniture', 'vanity', 4, 'sweet_dreams'),
  ('furniture:bed2', 'furniture', 'bed2', 4, 'sweet_dreams'),
  ('furniture:canopy', 'furniture', 'canopy', 4, 'sweet_dreams'),
  ('furniture:bedtable', 'furniture', 'bedtable', 4, 'sweet_dreams'),
  ('furniture:mirror', 'furniture', 'mirror', 4, 'sweet_dreams'),
  ('furniture:mirror2', 'furniture', 'mirror2', 4, 'sweet_dreams'),
  ('furniture:cushions', 'furniture', 'cushions', 4, 'sweet_dreams'),
  ('furniture:candleStand', 'furniture', 'candleStand', 4, 'sweet_dreams'),
  ('furniture:tableLight', 'furniture', 'tableLight', 4, 'sweet_dreams'),
  ('furniture:sconce', 'furniture', 'sconce', 4, 'sweet_dreams'),
  ('furniture:garland', 'furniture', 'garland', 4, 'sweet_dreams'),
  ('furniture:frames', 'furniture', 'frames', 4, 'sweet_dreams'),
  ('mechanic:neighborhoods', 'mechanic', 'neighborhoods', 5, null),
  ('building:toys', 'building', 'toys', 5, null),
  ('building:diner', 'building', 'diner', 5, null),
  ('building:post', 'building', 'post', 5, null),
  ('building:busstop', 'building', 'busstop', 5, null),
  ('building:parkedcar', 'building', 'parkedcar', 5, null),
  ('building:library', 'building', 'library', 6, null),
  ('building:hospital', 'building', 'hospital', 6, null),
  ('building:fire', 'building', 'fire', 6, null),
  ('building:blossom', 'building', 'blossom', 6, null),
  ('building:tunnel', 'building', 'tunnel', 6, null),
  ('building:statue', 'building', 'statue', 6, null),
  ('furniture:armchair', 'furniture', 'armchair', 6, 'parlour'),
  ('furniture:wingchair', 'furniture', 'wingchair', 6, 'parlour'),
  ('furniture:bench', 'furniture', 'bench', 6, 'parlour'),
  ('furniture:sideTable', 'furniture', 'sideTable', 6, 'parlour'),
  ('furniture:coffeTable', 'furniture', 'coffeTable', 6, 'parlour'),
  ('furniture:console', 'furniture', 'console', 6, 'parlour'),
  ('furniture:boardgames', 'furniture', 'boardgames', 6, 'parlour'),
  ('furniture:gramophone', 'furniture', 'gramophone', 6, 'parlour'),
  ('furniture:fishbowl', 'furniture', 'fishbowl', 6, 'parlour'),
  ('furniture:planter', 'furniture', 'planter', 6, 'parlour'),
  ('furniture:windowSeat', 'furniture', 'windowSeat', 6, 'parlour'),
  ('furniture:bookcase2', 'furniture', 'bookcase2', 6, 'parlour'),
  ('furniture:globe', 'furniture', 'globe', 6, 'parlour'),
  ('furniture:pendant', 'furniture', 'pendant', 6, 'parlour'),
  ('furniture:stringLight', 'furniture', 'stringLight', 6, 'parlour'),
  ('furniture:garland2', 'furniture', 'garland2', 6, 'parlour'),
  ('furniture:portrait2', 'furniture', 'portrait2', 6, 'parlour'),
  ('furniture:wallart', 'furniture', 'wallart', 6, 'parlour'),
  ('mechanic:banking', 'mechanic', 'banking', 7, null),
  ('building:bank', 'building', 'bank', 7, null),
  ('building:haymill', 'building', 'haymill', 7, null),
  ('building:furniture', 'building', 'furniture', 7, null),
  ('building:clothes', 'building', 'clothes', 7, null),
  ('furniture:pastry', 'furniture', 'pastry', 7, 'sweet_shop'),
  ('furniture:cupcakefridge', 'furniture', 'cupcakefridge', 7, 'sweet_shop'),
  ('furniture:register', 'furniture', 'register', 7, 'sweet_shop'),
  ('furniture:candycart', 'furniture', 'candycart', 7, 'sweet_shop'),
  ('furniture:gumball', 'furniture', 'gumball', 7, 'sweet_shop'),
  ('furniture:balloons', 'furniture', 'balloons', 7, 'sweet_shop'),
  ('furniture:cafetable', 'furniture', 'cafetable', 7, 'sweet_shop'),
  ('furniture:shopsign', 'furniture', 'shopsign', 7, 'sweet_shop'),
  ('building:police', 'building', 'police', 8, null),
  ('building:church', 'building', 'church', 8, null),
  ('building:artstudio', 'building', 'artstudio', 8, null),
  ('building:artgallery', 'building', 'artgallery', 8, null),
  ('furniture:easel', 'furniture', 'easel', 8, 'studio'),
  ('furniture:loom', 'furniture', 'loom', 8, 'studio'),
  ('furniture:pottery', 'furniture', 'pottery', 8, 'studio'),
  ('furniture:craft', 'furniture', 'craft', 8, 'studio'),
  ('furniture:sewing', 'furniture', 'sewing', 8, 'studio'),
  ('furniture:piano', 'furniture', 'piano', 8, 'studio'),
  ('furniture:guitars', 'furniture', 'guitars', 8, 'studio'),
  ('furniture:desk', 'furniture', 'desk', 8, 'studio'),
  ('furniture:computer', 'furniture', 'computer', 8, 'studio'),
  ('furniture:telescope', 'furniture', 'telescope', 8, 'studio'),
  ('furniture:sculpture', 'furniture', 'sculpture', 8, 'studio'),
  ('furniture:yoga', 'furniture', 'yoga', 8, 'studio'),
  ('furniture:weights', 'furniture', 'weights', 8, 'studio'),
  ('furniture:treadmill', 'furniture', 'treadmill', 8, 'studio'),
  ('furniture:incense', 'furniture', 'incense', 8, 'studio'),
  ('furniture:diffuser', 'furniture', 'diffuser', 8, 'studio'),
  ('building:townhall', 'building', 'townhall', 9, null),
  ('building:playarcade', 'building', 'playarcade', 9, null),
  ('building:roller', 'building', 'roller', 9, null),
  ('mechanic:district_presets', 'mechanic', 'district_presets', 9, null),
  ('furniture:sofa', 'furniture', 'sofa', 9, 'grand_home'),
  ('furniture:chaise', 'furniture', 'chaise', 9, 'grand_home'),
  ('furniture:lounger', 'furniture', 'lounger', 9, 'grand_home'),
  ('furniture:fireplace', 'furniture', 'fireplace', 9, 'grand_home'),
  ('furniture:fountain', 'furniture', 'fountain', 9, 'grand_home'),
  ('furniture:aquarium', 'furniture', 'aquarium', 9, 'grand_home'),
  ('furniture:chandelier', 'furniture', 'chandelier', 9, 'grand_home'),
  ('furniture:arcade', 'furniture', 'arcade', 9, 'grand_home'),
  ('furniture:projector', 'furniture', 'projector', 9, 'grand_home'),
  ('furniture:ottoman2', 'furniture', 'ottoman2', 9, 'grand_home'),
  ('furniture:sconce2', 'furniture', 'sconce2', 9, 'grand_home'),
  ('furniture:frames2', 'furniture', 'frames2', 9, 'grand_home'),
  ('furniture:wallpaper2', 'furniture', 'wallpaper2', 9, 'grand_home'),
  ('furniture:wainscot', 'furniture', 'wainscot', 9, 'grand_home'),
  ('furniture:crown', 'furniture', 'crown', 9, 'grand_home'),
  ('furniture:sauna', 'furniture', 'sauna', 9, 'grand_home'),
  ('furniture:jacuzzi', 'furniture', 'jacuzzi', 9, 'grand_home'),
  ('furniture:safeBox', 'furniture', 'safeBox', 9, 'grand_home'),
  ('furniture:safe', 'furniture', 'safe', 9, 'grand_home'),
  ('furniture:trophy', 'furniture', 'trophy', 9, 'grand_home'),
  ('furniture:displayCase', 'furniture', 'displayCase', 9, 'grand_home'),
  ('furniture:collectibles', 'furniture', 'collectibles', 9, 'grand_home'),
  ('furniture:gate', 'furniture', 'gate', 9, 'grand_home'),
  ('furniture:arch', 'furniture', 'arch', 9, 'grand_home'),
  ('furniture:beam', 'furniture', 'beam', 9, 'grand_home'),
  ('mechanic:job_city', 'mechanic', 'job_city', 10, null),
  ('mechanic:islands', 'mechanic', 'islands', 10, null),
  ('mechanic:big_projects', 'mechanic', 'big_projects', 10, null),
  ('building:sushi', 'building', 'sushi', 11, null),
  ('building:market', 'building', 'market', 11, null),
  ('building:factory', 'building', 'factory', 11, null),
  ('building:citytree', 'building', 'citytree', 11, null),
  ('building:streetlamp', 'building', 'streetlamp', 11, null),
  ('building:townhouse', 'building', 'townhouse', 11, null),
  ('building:office', 'building', 'office', 12, null),
  ('building:finoffice', 'building', 'finoffice', 12, null),
  ('building:dealer', 'building', 'dealer', 12, null),
  ('building:ticker', 'building', 'ticker', 12, null),
  ('building:hydrant', 'building', 'hydrant', 12, null),
  ('building:tokiramen', 'building', 'tokiramen', 13, null),
  ('building:mochibakery', 'building', 'mochibakery', 13, null),
  ('building:misomarket', 'building', 'misomarket', 13, null),
  ('building:wheekcoffee', 'building', 'wheekcoffee', 13, null),
  ('building:sizzle-hotpot', 'building', 'sizzle-hotpot', 13, null),
  ('building:lantern-night-market', 'building', 'lantern-night-market', 13, null),
  ('building:island', 'building', 'island', 14, null),
  ('building:bridge', 'building', 'bridge', 14, null),
  ('building:fountain', 'building', 'fountain', 14, null),
  ('building:pcse', 'building', 'pcse', 15, null),
  ('building:bronsonbank', 'building', 'bronsonbank', 15, null),
  ('building:adamlaw', 'building', 'adamlaw', 16, null),
  ('building:warehouse', 'building', 'warehouse', 16, null),
  ('building:bbb', 'building', 'bbb', 17, null),
  ('building:squealtopia', 'building', 'squealtopia', 18, null),
  ('mechanic:theme_park', 'mechanic', 'theme_park', 18, null),
  ('building:resorthotel', 'building', 'resorthotel', 20, null),
  ('building:casino', 'building', 'casino', 20, null),
  ('building:resortpool', 'building', 'resortpool', 20, null),
  ('building:showstage', 'building', 'showstage', 20, null),
  ('building:palm', 'building', 'palm', 20, null),
  ('building:resortsign', 'building', 'resortsign', 20, null);

insert into public.city_xp_sources
  (source_key, definition_version, name, branch_key, metric, params, unit_size, tiers, sort_order)
values
  ('homes', 1, 'Homes built', 'infrastructure', 'building_count', '{"types":["hutch","townhouse"]}'::jsonb, 1, '[[5,20],[15,14],[40,8],[null,4]]'::jsonb, 1),
  ('upgrades', 1, 'Building upgrades', 'infrastructure', 'upgrade_levels', '{}'::jsonb, 1, '[[5,15],[20,10],[60,6],[null,3]]'::jsonb, 2),
  ('residents', 1, 'Residents welcomed', null, 'population', '{}'::jsonb, 1, '[[10,12],[25,10],[60,8],[null,5]]'::jsonb, 3),
  ('jobs', 1, 'Jobs filled', 'commerce', 'employed', '{}'::jsonb, 1, '[[6,12],[20,10],[50,7],[null,4]]'::jsonb, 4),
  ('farms', 1, 'Fields, gardens and water', 'agriculture', 'building_count', '{"types":["hay","water","garden"]}'::jsonb, 1, '[[6,12],[15,8],[40,4],[null,1]]'::jsonb, 5),
  ('farm_upgrades', 1, 'Farm improvements', 'agriculture', 'upgrade_levels', '{"types":["hay","water","garden","haymill","factory","market","warehouse"]}'::jsonb, 1, '[[6,14],[20,8],[null,3]]'::jsonb, 6),
  ('industry', 1, 'Mills, factories and markets', 'agriculture', 'building_count', '{"types":["haymill","factory","market","warehouse","misomarket","clover-produce-stand"]}'::jsonb, 1, '[[4,25],[12,14],[null,5]]'::jsonb, 7),
  ('businesses', 1, 'Businesses opened', 'commerce', 'building_count', '{"types":["cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb, 1, '[[5,18],[15,12],[40,7],[null,3]]'::jsonb, 8),
  ('business_variety', 1, 'Kinds of business', 'commerce', 'distinct_types', '{"types":["cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb, 1, '[[5,15],[12,12],[null,10]]'::jsonb, 9),
  ('job_income', 1, 'Wages earned', 'commerce', 'stat', '{"key":"jobPay"}'::jsonb, 25, '[[20,3],[100,2],[400,1],[null,0]]'::jsonb, 10),
  ('customer_income', 1, 'Customers served', 'commerce', 'stat', '{"key":"custPay"}'::jsonb, 10, '[[20,2],[100,1],[null,0]]'::jsonb, 11),
  ('services', 1, 'Public services', 'infrastructure', 'building_count', '{"types":["park","vet","hospital","school","library","fire","police","post","church","townhall"]}'::jsonb, 1, '[[5,20],[12,12],[null,5]]'::jsonb, 12),
  ('roads', 1, 'Roads paved', 'infrastructure', 'list_total', '{"paths":[["roads","home"],["roads","city"]]}'::jsonb, 4, '[[25,2],[75,1],[null,0]]'::jsonb, 13),
  ('districts', 1, 'Neighborhoods planned', 'infrastructure', 'list_total', '{"paths":[["hoods","home"],["hoods","city"]]}'::jsonb, 1, '[[3,25],[10,15],[null,5]]'::jsonb, 14),
  ('islands', 1, 'Islands raised', 'infrastructure', 'list_total', '{"paths":[["islands","home"],["islands","city"]]}'::jsonb, 1, '[[2,40],[6,25],[null,10]]'::jsonb, 15),
  ('decor', 1, 'Decorations placed', 'culture', 'building_count', '{"types":["tree","flowers","bench","lantern","pond","hedge","planter","table","busstop","parkedcar","mailbox","trash","coffeecart","tunnel","statue","blossom","bikerack","citytree","streetlamp","fountain","ticker","hydrant","palm","resortsign"]}'::jsonb, 1, '[[10,4],[30,2],[80,1],[null,0]]'::jsonb, 16),
  ('furnishing', 1, 'Homes furnished', 'culture', 'furniture_items', '{}'::jsonb, 1, '[[10,3],[40,2],[120,1],[null,0]]'::jsonb, 17),
  ('culture_places', 1, 'Parks, schools and the arts', 'culture', 'building_count', '{"types":["park","library","school","church","artstudio","artgallery","playarcade","roller","showstage"]}'::jsonb, 1, '[[4,22],[10,14],[null,5]]'::jsonb, 18),
  ('badges', 1, 'Goal badges earned', 'culture', 'goals_done', '{}'::jsonb, 1, '[[10,12],[25,10],[null,8]]'::jsonb, 19),
  ('requests', 1, 'Town requests completed', null, 'requests_done', '{}'::jsonb, 1, '[[10,12],[40,8],[null,4]]'::jsonb, 20);
-- END GENERATED DEFINITIONS

-- ------------------------------------------------------------------ per-town progression
create table public.city_progression (
  town_id uuid primary key references public.towns (id) on delete cascade,
  mode text not null check (mode in ('campaign', 'established', 'sandbox')),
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
  'Current city development state of a cloud town, projected from its accepted checkpoint. development_xp, marks, objectives_met and branch_tiers are recomputed by the server; reported_xp is what the save claims. city_level is the highest completed level, verified_level the highest level with every level up to it server-verified.';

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
  source text not null check (source in ('level', 'owned_before_pathway')),
  level_number smallint references public.city_level_definitions (level_number),
  unlocked_at timestamptz not null default now(),
  primary key (town_id, unlock_key),
  check ((source = 'level') = (level_number is not null))
);
comment on table public.city_unlock_records is
  'Content a town may build. owned_before_pathway: the town already had it when the pathway was introduced, so it stays available whatever its level.';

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
alter table public.city_development_stages enable row level security;
alter table public.city_development_branches enable row level security;
alter table public.city_branch_tiers enable row level security;
alter table public.city_level_definitions enable row level security;
alter table public.city_level_prerequisites enable row level security;
alter table public.city_level_requirements enable row level security;
alter table public.city_milestone_rewards enable row level security;
alter table public.city_unlockables enable row level security;
alter table public.city_xp_sources enable row level security;
alter table public.city_progression enable row level security;
alter table public.city_level_completions enable row level security;
alter table public.city_reward_claims enable row level security;
alter table public.city_unlock_records enable row level security;
alter table public.city_xp_events enable row level security;
alter table public.city_branch_progress enable row level security;

create policy city_development_stages_read on public.city_development_stages for select to anon, authenticated using (true);
create policy city_development_branches_read on public.city_development_branches for select to anon, authenticated using (true);
create policy city_branch_tiers_read on public.city_branch_tiers for select to anon, authenticated using (true);
create policy city_level_definitions_read on public.city_level_definitions for select to anon, authenticated using (true);
create policy city_level_prerequisites_read on public.city_level_prerequisites for select to anon, authenticated using (true);
create policy city_level_requirements_read on public.city_level_requirements for select to anon, authenticated using (true);
create policy city_milestone_rewards_read on public.city_milestone_rewards for select to anon, authenticated using (true);
create policy city_unlockables_read on public.city_unlockables for select to anon, authenticated using (true);
create policy city_xp_sources_read on public.city_xp_sources for select to anon, authenticated using (true);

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

revoke all on public.city_development_stages, public.city_development_branches, public.city_branch_tiers,
  public.city_level_definitions, public.city_level_prerequisites, public.city_level_requirements,
  public.city_milestone_rewards, public.city_unlockables, public.city_xp_sources,
  public.city_progression, public.city_level_completions, public.city_reward_claims,
  public.city_unlock_records, public.city_xp_events, public.city_branch_progress
  from anon, authenticated;
grant select on public.city_development_stages, public.city_development_branches, public.city_branch_tiers,
  public.city_level_definitions, public.city_level_prerequisites, public.city_level_requirements,
  public.city_milestone_rewards, public.city_unlockables, public.city_xp_sources
  to anon, authenticated;
grant select on public.city_progression, public.city_level_completions, public.city_reward_claims,
  public.city_unlock_records, public.city_xp_events, public.city_branch_progress
  to authenticated;

-- ------------------------------------------------------------------ reading a checkpoint
-- Every placed building of a checkpoint: Home Town, Job City and park rides. lvl is 1 unless it is 1, 2 or 3.
create function pigcity_private.city_buildings(p_state jsonb)
returns table (building_type text, lvl integer, place smallint, building jsonb)
language sql immutable set search_path = '' as $$
  select b ->> 'type',
    case when pg_catalog.jsonb_typeof(b -> 'lvl') = 'number' and (b ->> 'lvl')::numeric in (1, 2, 3) then (b ->> 'lvl')::numeric::integer else 1 end,
    src, b
  from (
    select 1::smallint as src, e as b from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'buildings') = 'array' then p_state -> 'buildings' else '[]'::jsonb end) e
    union all
    select 2::smallint, e from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'city') = 'array' then p_state -> 'city' else '[]'::jsonb end) e
    union all
    select 3::smallint, e from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'park' -> 'rides') = 'array' then p_state -> 'park' -> 'rides' else '[]'::jsonb end) e
  ) listed
  where pg_catalog.jsonb_typeof(b) = 'object' and pg_catalog.jsonb_typeof(b -> 'type') = 'string';
$$;

create function pigcity_private.city_pigs(p_state jsonb)
returns table (pig jsonb)
language sql immutable set search_path = '' as $$
  select e from pg_catalog.jsonb_array_elements(
    case when pg_catalog.jsonb_typeof(p_state -> 'pigs') = 'array' then p_state -> 'pigs' else '[]'::jsonb end) e
  where pg_catalog.jsonb_typeof(e) = 'object';
$$;

-- One metric of a checkpoint. Same definitions as metric() in assets/js/city-progression.js.
-- p_xp and p_tiers supply the two metrics that depend on progression itself.
create function pigcity_private.city_metric(p_state jsonb, p_metric text, p_params jsonb, p_xp integer, p_tiers jsonb)
returns numeric
language plpgsql immutable set search_path = '' as $$
declare
  v_types text[];
  v_population numeric;
  v_number numeric;
begin
  if pg_catalog.jsonb_typeof(p_params -> 'types') = 'array' then
    select coalesce(pg_catalog.array_agg(t), array[]::text[]) into v_types from pg_catalog.jsonb_array_elements_text(p_params -> 'types') t;
  end if;
  select pg_catalog.count(*) into v_population from pigcity_private.city_pigs(p_state);

  case p_metric
    when 'population' then return v_population;
    when 'building_count' then
      return (select pg_catalog.count(*) from pigcity_private.city_buildings(p_state) b
        where (v_types is null or b.building_type = any (v_types))
          and b.lvl >= case when pg_catalog.jsonb_typeof(p_params -> 'min_level') = 'number' then (p_params ->> 'min_level')::numeric else 1 end);
    when 'distinct_types' then
      return (select pg_catalog.count(distinct b.building_type) from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types));
    when 'upgrade_levels' then
      return (select coalesce(pg_catalog.sum(b.lvl - 1), 0) from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types));
    when 'coverage' then
      select coalesce(pg_catalog.sum(1 + (b.lvl - 1) * 0.5), 0) into v_number from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types);
      return least(999, pg_catalog.floor(100 * v_number
        * case when pg_catalog.jsonb_typeof(p_params -> 'per') = 'number' then (p_params ->> 'per')::numeric else 1 end
        / greatest(1, v_population)));
    when 'housing_capacity', 'housing_coverage' then
      select coalesce(pg_catalog.sum((array[4, 6, 8])[b.lvl]), 0) into v_number from pigcity_private.city_buildings(p_state) b
        where b.place = 1 and b.building_type = 'hutch';
      if p_metric = 'housing_capacity' then return v_number; end if;
      return least(999, pg_catalog.floor(100 * v_number / greatest(1, v_population)));
    when 'happiness_avg' then
      return (select coalesce(pg_catalog.floor(pg_catalog.avg((p.pig ->> 'joy')::numeric)), 0) from pigcity_private.city_pigs(p_state) p
        where pg_catalog.jsonb_typeof(p.pig -> 'joy') = 'number');
    when 'employed' then
      return (select pg_catalog.count(*) from pigcity_private.city_pigs(p_state) p where pg_catalog.jsonb_typeof(p.pig -> 'job') = 'object');
    when 'employment_rate' then
      return (select case when pg_catalog.count(*) = 0 then 0
          else pg_catalog.floor(100 * pg_catalog.count(*) filter (where pg_catalog.jsonb_typeof(p.pig -> 'job') = 'object')::numeric / pg_catalog.count(*)) end
        from pigcity_private.city_pigs(p_state) p
        where pg_catalog.jsonb_typeof(p.pig -> 'age') = 'number' and (p.pig ->> 'age')::numeric >= 90);
    when 'stat' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'stats' -> (p_params ->> 'key')) = 'number'
        then greatest(0, pg_catalog.floor((p_state -> 'stats' ->> (p_params ->> 'key'))::numeric)) else 0 end;
    when 'goals_done' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'goalsDone') = 'array' then pg_catalog.jsonb_array_length(p_state -> 'goalsDone') else 0 end;
    when 'list_total' then
      return (select coalesce(pg_catalog.sum(case when pg_catalog.jsonb_typeof(p_state #> keys.path) = 'array'
          then pg_catalog.jsonb_array_length(p_state #> keys.path) else 0 end), 0)
        from (select (select pg_catalog.array_agg(k) from pg_catalog.jsonb_array_elements_text(one) k) as path
          from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_params -> 'paths') = 'array' then p_params -> 'paths' else '[]'::jsonb end) one) keys);
    when 'furniture_items' then
      return (select coalesce(pg_catalog.sum(case
          when pg_catalog.jsonb_typeof(b -> 'house' -> 'items') = 'array' then pg_catalog.jsonb_array_length(b -> 'house' -> 'items')
          when pg_catalog.jsonb_typeof(b -> 'room' -> 'items') = 'array' then pg_catalog.jsonb_array_length(b -> 'room' -> 'items')
          else 0 end), 0)
        from (
          select e as b from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_state -> 'buildings') = 'array' then p_state -> 'buildings' else '[]'::jsonb end) e
          union all
          select e from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_state -> 'city') = 'array' then p_state -> 'city' else '[]'::jsonb end) e
        ) homes where pg_catalog.jsonb_typeof(b) = 'object');
    when 'coins' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'coins') = 'number' then pg_catalog.floor((p_state ->> 'coins')::numeric) else 0 end;
    when 'days' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'clock') = 'number' then pg_catalog.floor((p_state ->> 'clock')::numeric / 240) + 1 else 1 end;
    when 'requests_done' then
      return case when pg_catalog.jsonb_typeof(p_state #> '{progression,requests,done}') = 'number'
        then greatest(0, pg_catalog.floor((p_state #>> '{progression,requests,done}')::numeric)) else 0 end;
    when 'xp' then return coalesce(p_xp, 0);
    when 'branch_tiers' then
      return (select pg_catalog.count(*) from pg_catalog.jsonb_each_text(coalesce(p_tiers, '{}'::jsonb)) t
        where t.value::numeric >= case when pg_catalog.jsonb_typeof(p_params -> 'min_tier') = 'number' then (p_params ->> 'min_tier')::numeric else 1 end);
    else return 0;
  end case;
end $$;

-- XP a source pays for a mark, on its tiered scale.
create function pigcity_private.city_source_xp(p_tiers jsonb, p_unit numeric, p_mark numeric)
returns integer
language plpgsql immutable set search_path = '' as $$
declare
  v_units numeric := pg_catalog.floor(greatest(0, coalesce(p_mark, 0)) / p_unit);
  v_from numeric := 0;
  v_xp numeric := 0;
  v_tier jsonb;
  v_top numeric;
begin
  for v_tier in select t from pg_catalog.jsonb_array_elements(p_tiers) t loop
    v_top := case when pg_catalog.jsonb_typeof(v_tier -> 0) = 'number' then least(v_units, (v_tier ->> 0)::numeric) else v_units end;
    if v_top > v_from then v_xp := v_xp + (v_top - v_from) * (v_tier ->> 1)::numeric; end if;
    exit when pg_catalog.jsonb_typeof(v_tier -> 0) <> 'number' or v_units <= (v_tier ->> 0)::numeric;
    v_from := (v_tier ->> 0)::numeric;
  end loop;
  return v_xp::integer;
end $$;

-- Marks after seeing a checkpoint: never lower than before.
create function pigcity_private.city_marks(p_state jsonb, p_previous jsonb)
returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_object_agg(s.source_key, greatest(
      pigcity_private.city_metric(p_state, s.metric, s.params, null, null),
      case when pg_catalog.jsonb_typeof(p_previous -> s.source_key) = 'number' then (p_previous ->> s.source_key)::numeric else 0 end)), '{}'::jsonb)
  from public.city_xp_sources s;
$$;

revoke all on function pigcity_private.city_buildings(jsonb), pigcity_private.city_pigs(jsonb),
  pigcity_private.city_metric(jsonb, text, jsonb, integer, jsonb),
  pigcity_private.city_source_xp(jsonb, numeric, numeric), pigcity_private.city_marks(jsonb, jsonb)
  from public, anon, authenticated;

-- ------------------------------------------------------------------ projecting an accepted checkpoint
create function public.sync_city_progression(p_town_id uuid, p_expected_version integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_town public.towns%rowtype;
  v_state jsonb;
  v_save jsonb;
  v_prog public.city_progression%rowtype;
  v_mode text;
  v_day integer;
  v_marks jsonb;
  v_xp integer;
  v_tiers jsonb;
  v_met jsonb;
  v_last_active smallint;
  v_version integer;
  v_level record;
  v_done jsonb;
  v_reported jsonb;
  v_claim uuid;
  v_source text;
  v_can_verify boolean;
  v_can_place boolean;
  v_existing public.city_level_completions%rowtype;
  v_city_level smallint := 1;
  v_verified smallint := 0;
  v_chain boolean := true;
  v_duplicates jsonb := '[]'::jsonb;
  v_completions jsonb := '[]'::jsonb;
  v_reported_xp integer := 0;
  v_pin text;
  v_requests integer;
begin
  if v_user is null then
    raise exception 'not_authenticated: sign in to sync city progression';
  end if;
  select * into v_town from public.towns where id = p_town_id and player_id = v_user for update;
  if not found then
    raise exception 'not_found: town is unavailable';
  end if;
  if v_town.version is distinct from p_expected_version then
    return pg_catalog.jsonb_build_object('status', 'stale', 'version', v_town.version);
  end if;

  v_state := v_town.state;
  v_save := v_state -> 'progression';
  if pg_catalog.jsonb_typeof(v_save) is distinct from 'object'
    or (v_save ->> 'mode') is null or (v_save ->> 'mode') not in ('campaign', 'established', 'sandbox')
    or pg_catalog.jsonb_typeof(v_save -> 'done') is distinct from 'object' then
    return pg_catalog.jsonb_build_object('status', 'no_progression', 'version', v_town.version);
  end if;

  select max(level_number), max(definition_version) into v_last_active, v_version
  from public.city_level_definitions where status = 'active';
  v_day := pigcity_private.city_metric(v_state, 'days', '{}'::jsonb, null, null)::integer;
  v_done := v_save -> 'done';

  select * into v_prog from public.city_progression where town_id = p_town_id for update;
  if not found then
    v_mode := v_save ->> 'mode';
    insert into public.city_progression (town_id, mode, definition_version, town_version, game_day)
    values (p_town_id, v_mode, v_version, v_town.version, v_day)
    returning * into v_prog;
  else
    -- A town may become a sandbox; a sandbox never turns back into a campaign.
    v_mode := case when v_save ->> 'mode' = 'sandbox' then 'sandbox' else v_prog.mode end;
  end if;

  -- Marks, XP history, total XP and branch tiers, all from the checkpoint.
  v_marks := pigcity_private.city_marks(v_state, v_prog.marks);
  insert into public.city_xp_events (town_id, source_key, mark_to, mark_from, xp, game_day, town_version)
  select p_town_id, s.source_key, (v_marks ->> s.source_key)::numeric,
    coalesce((v_prog.marks ->> s.source_key)::numeric, 0),
    pigcity_private.city_source_xp(s.tiers, s.unit_size, (v_marks ->> s.source_key)::numeric)
      - pigcity_private.city_source_xp(s.tiers, s.unit_size, coalesce((v_prog.marks ->> s.source_key)::numeric, 0)),
    v_day, v_town.version
  from public.city_xp_sources s
  where (v_marks ->> s.source_key)::numeric > coalesce((v_prog.marks ->> s.source_key)::numeric, 0)
  on conflict (town_id, source_key, mark_to) do nothing;

  select coalesce(sum(pigcity_private.city_source_xp(s.tiers, s.unit_size, (v_marks ->> s.source_key)::numeric)), 0)::integer
  into v_xp from public.city_xp_sources s;

  select coalesce(pg_catalog.jsonb_object_agg(b.branch_key, (
      select pg_catalog.count(*) from public.city_branch_tiers t
      where t.branch_key = b.branch_key and t.xp_required <= coalesce((
        select sum(pigcity_private.city_source_xp(s.tiers, s.unit_size, (v_marks ->> s.source_key)::numeric))
        from public.city_xp_sources s where s.branch_key = b.branch_key), 0))), '{}'::jsonb)
  into v_tiers from public.city_development_branches b;

  insert into public.city_branch_progress (town_id, branch_key, tier, branch_xp, game_day)
  select p_town_id, t.branch_key, t.tier, coalesce((
      select sum(pigcity_private.city_source_xp(s.tiers, s.unit_size, (v_marks ->> s.source_key)::numeric))
      from public.city_xp_sources s where s.branch_key = t.branch_key), 0)::integer, v_day
  from public.city_branch_tiers t
  where t.tier <= (v_tiers ->> t.branch_key)::integer
  on conflict (town_id, branch_key, tier) do nothing;

  -- Objectives stay met once an accepted checkpoint has shown them met.
  select v_prog.objectives_met || coalesce(pg_catalog.jsonb_object_agg(r.requirement_key, v_day), '{}'::jsonb)
  into v_met
  from public.city_level_requirements r
  join public.city_level_definitions d on d.level_number = r.level_number and d.status = 'active'
  where not (v_prog.objectives_met ? r.requirement_key)
    and pigcity_private.city_metric(v_state, r.metric, r.params, v_xp, v_tiers) >= r.target;

  -- Levels the save reports as complete, in order. The checkpoint decides whether each is verified.
  for v_level in
    select d.level_number, d.xp_required from public.city_level_definitions d
    where d.status = 'active' order by d.level_number
  loop
    v_reported := v_done -> (v_level.level_number::text);
    select * into v_existing from public.city_level_completions
    where town_id = p_town_id and level_number = v_level.level_number;
    v_can_verify := v_xp >= v_level.xp_required and not exists (
      select 1 from public.city_level_requirements r
      where r.level_number = v_level.level_number and not (v_met ? r.requirement_key));
    -- Placement of a town that predates the pathway: lasting achievements only.
    v_can_place := v_xp >= v_level.xp_required and not exists (
      select 1 from public.city_level_requirements r
      where r.level_number = v_level.level_number and r.counts_for_assessment and not (v_met ? r.requirement_key));
    v_claim := case when (v_reported ->> 'claim') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (v_reported ->> 'claim')::uuid end;

    if v_existing.town_id is not null then
      if v_existing.verification = 'client_reported' and (v_can_verify or (v_existing.source = 'assessed' and v_can_place)) then
        update public.city_level_completions set verification = 'server_verified', verified_at = now()
        where town_id = p_town_id and level_number = v_level.level_number;
        v_existing.verification := 'server_verified';
      end if;
      if v_existing.claim_id is not null and v_claim is not null and v_existing.claim_id <> v_claim then
        v_duplicates := v_duplicates || pg_catalog.to_jsonb(v_level.level_number);
      end if;
    else
      exit when pg_catalog.jsonb_typeof(v_reported) is distinct from 'object';
      v_source := case when v_reported ->> 'src' = 'earned' and v_claim is not null then 'earned' else 'assessed' end;
      -- An assessed level is only ever accepted when the checkpoint supports it.
      exit when v_source = 'assessed' and not v_can_place;
      if v_source = 'assessed' then v_can_verify := true; end if;
      -- A claim id that already paid a reward anywhere is refused.
      if v_source = 'earned' and exists (select 1 from public.city_reward_claims c where c.claim_id = v_claim) then
        v_duplicates := v_duplicates || pg_catalog.to_jsonb(v_level.level_number);
        exit;
      end if;
      insert into public.city_level_completions (town_id, level_number, source, verification, claim_id, game_day, town_version, verified_at)
      values (p_town_id, v_level.level_number, v_source,
        case when v_can_verify then 'server_verified' else 'client_reported' end,
        case when v_source = 'earned' then v_claim end,
        least(v_day, greatest(1, case when pg_catalog.jsonb_typeof(v_reported -> 'day') = 'number' then pg_catalog.floor((v_reported ->> 'day')::numeric)::integer else v_day end)),
        v_town.version, case when v_can_verify then now() end)
      returning * into v_existing;
      if v_source = 'earned' then
        insert into public.city_reward_claims (town_id, level_number, reward_kind, amount, claim_id, game_day)
        select p_town_id, w.level_number, w.reward_kind, w.amount, v_claim, v_existing.game_day
        from public.city_milestone_rewards w where w.level_number = v_level.level_number
        on conflict do nothing;
      end if;
      insert into public.city_unlock_records (town_id, unlock_key, source, level_number)
      select p_town_id, u.unlock_key, 'level', v_level.level_number
      from public.city_unlockables u
      where least(u.level_number, v_last_active) = v_level.level_number
      on conflict (town_id, unlock_key) do nothing;
    end if;

    v_city_level := v_level.level_number;
    if v_chain and v_existing.verification = 'server_verified' then v_verified := v_level.level_number; else v_chain := false; end if;
    v_completions := v_completions || pg_catalog.jsonb_build_object('level', v_level.level_number, 'verification', v_existing.verification, 'source', v_existing.source);
  end loop;

  -- Content the town already owned when the pathway arrived: kept available. A building or furniture key is
  -- accepted only while the checkpoint actually contains it; mechanics are taken from the save's own list.
  if pg_catalog.jsonb_typeof(v_save -> 'owned') = 'array' then
    insert into public.city_unlock_records (town_id, unlock_key, source)
    select p_town_id, u.unlock_key, 'owned_before_pathway'
    from pg_catalog.jsonb_array_elements_text(v_save -> 'owned') owned(unlock_key)
    join public.city_unlockables u on u.unlock_key = owned.unlock_key
    where u.kind = 'mechanic'
      or (u.kind = 'building' and exists (select 1 from pigcity_private.city_buildings(v_state) b where b.building_type = u.content_key))
      or (u.kind = 'furniture' and exists (
        select 1 from pigcity_private.city_buildings(v_state) b,
          pg_catalog.jsonb_array_elements(case
            when pg_catalog.jsonb_typeof(b.building -> 'house' -> 'items') = 'array' then b.building -> 'house' -> 'items'
            when pg_catalog.jsonb_typeof(b.building -> 'room' -> 'items') = 'array' then b.building -> 'room' -> 'items'
            else '[]'::jsonb end) item
        where item ->> 'k' = u.content_key))
    on conflict (town_id, unlock_key) do nothing;
  end if;

  if pg_catalog.jsonb_typeof(v_save -> 'marks') = 'object' then
    select least(2000000000, coalesce(sum(pigcity_private.city_source_xp(s.tiers, s.unit_size,
      case when pg_catalog.jsonb_typeof(v_save -> 'marks' -> s.source_key) = 'number' then (v_save -> 'marks' ->> s.source_key)::numeric else 0 end)), 0))::integer
    into v_reported_xp from public.city_xp_sources s;
  end if;
  v_pin := (select r.requirement_key from public.city_level_requirements r where r.requirement_key = v_save ->> 'pin');
  v_requests := pigcity_private.city_metric(v_state, 'requests_done', '{}'::jsonb, null, null)::integer;

  update public.city_progression set
    mode = v_mode, city_level = v_city_level, verified_level = v_verified, development_xp = v_xp, reported_xp = v_reported_xp,
    marks = v_marks, objectives_met = v_met, branch_tiers = v_tiers, pinned_requirement = v_pin, requests_done = v_requests,
    definition_version = v_version, town_version = v_town.version, game_day = v_day, updated_at = now()
  where town_id = p_town_id;

  return pg_catalog.jsonb_build_object('status', 'ok', 'version', v_town.version, 'mode', v_mode,
    'city_level', v_city_level, 'verified_level', v_verified, 'development_xp', v_xp, 'reported_xp', v_reported_xp,
    'branch_tiers', v_tiers, 'completions', v_completions, 'duplicate_claims', v_duplicates);
end $$;

comment on function public.sync_city_progression(uuid, integer) is
  'Projects the caller''s accepted town checkpoint into the city progression tables. Idempotent: calling it again for the same town version changes nothing. Returns status stale when the town has been saved since.';

revoke all on function public.sync_city_progression(uuid, integer) from public, anon;
grant execute on function public.sync_city_progression(uuid, integer) to authenticated;

-- ------------------------------------------------------------------ reporting
create view public.city_progression_overview with (security_invoker = true) as
select
  p.town_id, t.player_id, t.name as town_name, p.mode,
  p.city_level, d.name as level_name, s.stage_number, s.name as stage_name,
  p.verified_level, p.development_xp, p.reported_xp, n.level_number as next_level, n.name as next_level_name,
  n.xp_required as next_level_xp, n.status as next_level_status,
  p.branch_tiers, p.requests_done, p.game_day, p.town_version, p.updated_at,
  (select count(*) from public.city_level_completions c where c.town_id = p.town_id) as levels_completed,
  (select coalesce(sum(c.amount), 0) from public.city_reward_claims c where c.town_id = p.town_id and c.reward_kind = 'coins') as reward_coins_claimed
from public.city_progression p
join public.towns t on t.id = p.town_id
join public.city_level_definitions d on d.level_number = p.city_level
join public.city_development_stages s on s.stage_number = d.stage_number
left join public.city_level_definitions n on n.level_number = d.next_level;

create view public.city_xp_by_source with (security_invoker = true) as
select e.town_id, e.source_key, x.name as source_name, x.branch_key,
  sum(e.xp)::integer as xp, max(e.mark_to) as mark, min(e.game_day) as first_game_day, max(e.game_day) as last_game_day
from public.city_xp_events e
join public.city_xp_sources x on x.source_key = e.source_key
group by e.town_id, e.source_key, x.name, x.branch_key;

revoke all on public.city_progression_overview, public.city_xp_by_source from anon, authenticated;
grant select on public.city_progression_overview, public.city_xp_by_source to authenticated;

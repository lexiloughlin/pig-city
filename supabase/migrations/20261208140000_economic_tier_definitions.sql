-- Economic scaling: define company and job tiers based on city population.
-- 
-- As a town grows, more companies spawn and job availability increases. This table
-- defines the rules for each economic tier (Settlement, Village, Town, City).
-- Tiers trigger new events, job availability increases, and wage growth keeps pace with economy.
-- 
-- Mirrors assets/js/game-systems.js economic tier configuration.

create table public.economic_tier_definitions (
  tier_level integer not null check (tier_level >= 1 and tier_level <= 10),
  population_threshold integer not null check (population_threshold >= 1),
  tier_name text not null check (length(tier_name) between 3 and 40),
  base_company_count integer not null check (base_company_count >= 1),
  base_jobs_per_company decimal(5, 2) not null check (base_jobs_per_company > 0),
  wage_multiplier decimal(5, 3) not null check (wage_multiplier >= 0.5 and wage_multiplier <= 3),
  created_at timestamptz not null default now(),
  primary key (tier_level)
);

comment on table public.economic_tier_definitions is
  'Population-based economic tiers: triggers company spawning, job availability and wage scaling. Tier selection uses the threshold: pick the tier whose threshold is <= current population and highest tier_level.';
comment on column public.economic_tier_definitions.population_threshold is
  'City population at which this tier starts; use the highest-level threshold <= current population.';
comment on column public.economic_tier_definitions.base_company_count is
  'Baseline number of active/running companies (sum across all building types that offer jobs).';
comment on column public.economic_tier_definitions.base_jobs_per_company is
  'Average job slots across all companies (buildings with jobs). Actual slots vary by building type and level.';
comment on column public.economic_tier_definitions.wage_multiplier is
  'Scaling factor applied to base job pay. 1.0 = no change. >1.0 = higher wages. Applied at gameplay time.';

insert into public.economic_tier_definitions
  (tier_level, population_threshold, tier_name, base_company_count, base_jobs_per_company, wage_multiplier)
values
  (1, 1, 'Settlement', 3, 2.0, 1.0),
  (2, 11, 'Village', 8, 3.0, 1.1),
  (3, 31, 'Town', 15, 4.0, 1.3),
  (4, 51, 'City', 25, 5.0, 1.5),
  (5, 100, 'Metropolis', 40, 5.5, 1.7);

alter table public.economic_tier_definitions enable row level security;
create policy "economic tier definitions are readable" on public.economic_tier_definitions
  for select to anon, authenticated using (true);
revoke all on public.economic_tier_definitions from anon, authenticated;
grant select on public.economic_tier_definitions to anon, authenticated;

-- View: current economic tier for each town, based on latest population.
-- Uses the highest tier level whose population_threshold <= current resident count.
create view public.town_economic_tier with (security_invoker = true) as
select
  c.town_id,
  c.resident_count as population,
  coalesce(t.tier_level, 1) as tier_level,
  coalesce(t.tier_name, 'Settlement') as tier_name,
  coalesce(t.base_company_count, 3) as expected_company_count,
  coalesce(t.base_jobs_per_company, 2.0) as avg_jobs_per_company,
  coalesce(t.wage_multiplier, 1.0) as wage_multiplier,
  t.population_threshold
from public.town_population_summary c
left join lateral (
  select tier_level, tier_name, base_company_count, base_jobs_per_company, wage_multiplier, population_threshold
  from public.economic_tier_definitions
  where population_threshold <= c.resident_count
  order by tier_level desc
  limit 1
) t on true;

revoke all on public.town_economic_tier from anon, authenticated;
grant select on public.town_economic_tier to authenticated;

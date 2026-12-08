-- Corporate towers: versioned definitions for 30 Job City office buildings.
-- Definitions are static configuration. Placed towers are already tracked per town in
-- public.town_buildings (projected from the accepted checkpoint, which stays the write authority),
-- so this migration adds the definition catalogue and a read-only view that joins the two.
-- Rollback: drop view public.town_corporate_towers; drop table public.corporate_tower_definitions;
create table public.corporate_tower_definitions (
  code text primary key check (code ~ '^[a-z]{3,30}$'),
  building_type text not null unique check (building_type = 'ct_' || code),
  name text not null check (char_length(name) between 1 and 60),
  sector text not null check (sector in ('bank', 'law', 'tech', 'insurance', 'logistics', 'pharma', 'media', 'realty', 'energy', 'foods', 'consulting', 'analytics', 'exchange', 'fintech', 'telecom', 'venture', 'civic')),
  silhouette text not null check (silhouette in ('glass', 'setback', 'twin', 'slant', 'spire', 'brick', 'round', 'stepped', 'dome')),
  floors integer not null check (floors between 3 and 40),
  build_cost integer not null check (build_cost between 1 and 10000),
  job_title text not null check (char_length(job_title) between 1 and 40),
  job_pay integer not null check (job_pay between 1 and 20),
  job_every integer not null check (job_every between 1 and 60),
  job_slots integer[] not null check (cardinality(job_slots) = 3 and job_slots[1] between 1 and 12 and job_slots[2] between job_slots[1] and 12 and job_slots[3] between job_slots[2] and 12),
  main_color text not null check (main_color ~ '^#[0-9a-f]{6}$'),
  accent_color text not null check (accent_color ~ '^#[0-9a-f]{6}$'),
  interior_wall smallint not null check (interior_wall between 0 and 9),
  interior_floor smallint not null check (interior_floor between 0 and 9),
  sort_order integer not null unique check (sort_order >= 1),
  version integer not null default 1 check (version >= 1),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index corporate_tower_definitions_sector_idx on public.corporate_tower_definitions (sector, sort_order);

comment on table public.corporate_tower_definitions is
  'Static catalogue of corporate tower building types. Mirrors assets/js/corporate-towers.js; interiors are runtime layouts keyed by building_type.';

insert into public.corporate_tower_definitions (
  code, building_type, name, sector, silhouette, floors, build_cost, job_title, job_pay, job_every,
  job_slots, main_color, accent_color, interior_wall, interior_floor, sort_order
) values
  ('hayfuturesbank', 'ct_hayfuturesbank', 'Hay Futures Bank', 'bank', 'glass', 16, 230, 'Banker', 5, 5, array[3, 4, 5], '#2f5f8f', '#e9b93b', 8, 6, 1),
  ('wheekcapital', 'ct_wheekcapital', 'Wheek Capital', 'bank', 'setback', 18, 240, 'Banker', 5, 5, array[4, 5, 6], '#3d4f66', '#d9c27a', 5, 6, 2),
  ('squeaklaw', 'ct_squeaklaw', 'Squeak & Co Law', 'law', 'brick', 6, 120, 'Lawyer', 4, 5, array[2, 3, 4], '#a4553f', '#f1e2c2', 2, 0, 3),
  ('carrotinsurance', 'ct_carrotinsurance', 'Carrot Insurance', 'insurance', 'slant', 12, 170, 'Underwriter', 4, 5, array[3, 4, 5], '#c46a2b', '#fff0d2', 7, 1, 4),
  ('cavytrust', 'ct_cavytrust', 'Cavy Trust', 'bank', 'dome', 8, 190, 'Banker', 5, 5, array[2, 3, 4], '#d9d2c0', '#c9a23a', 0, 6, 5),
  ('pelletlogistics', 'ct_pelletlogistics', 'Pellet Logistics', 'logistics', 'twin', 14, 180, 'Dispatcher', 3, 5, array[3, 4, 5], '#4a7a6d', '#f2c94c', 6, 4, 6),
  ('timothytech', 'ct_timothytech', 'Timothy Tech', 'tech', 'spire', 20, 260, 'Coder', 4, 5, array[4, 5, 6], '#5a4a8f', '#9ad7ef', 2, 1, 7),
  ('masakiinvest', 'ct_masakiinvest', 'Masaki Investments', 'bank', 'glass', 24, 290, 'Banker', 5, 5, array[4, 5, 6], '#1f3b57', '#e9b93b', 8, 6, 8),
  ('oxbowrealty', 'ct_oxbowrealty', 'Oxbow Realty', 'realty', 'brick', 5, 105, 'Agent', 3, 5, array[2, 3, 4], '#8a6a4e', '#f3d9a4', 1, 0, 9),
  ('parsleypharma', 'ct_parsleypharma', 'Parsley Pharma', 'pharma', 'round', 11, 175, 'Lab Tech', 4, 6, array[3, 4, 5], '#3f8f8a', '#d9f2e4', 1, 7, 10),
  ('whiskermedia', 'ct_whiskermedia', 'Whisker Media', 'media', 'slant', 9, 150, 'Producer', 3, 5, array[2, 3, 4], '#b0445e', '#ffd6e0', 4, 7, 11),
  ('burrowmortgage', 'ct_burrowmortgage', 'Burrow Mortgage', 'realty', 'stepped', 10, 140, 'Agent', 3, 5, array[3, 4, 5], '#6b7a8a', '#e6edf3', 3, 5, 12),
  ('veggiewheekfoods', 'ct_veggiewheekfoods', 'Veggie Wheek Foods', 'foods', 'round', 7, 115, 'Food Scientist', 3, 5, array[2, 3, 4], '#5f9b4f', '#e4f5c8', 1, 1, 13),
  ('hutchholdings', 'ct_hutchholdings', 'Hutch Holdings', 'consulting', 'setback', 13, 185, 'Consultant', 4, 5, array[3, 4, 5], '#7a5c3a', '#e8d2a8', 8, 0, 14),
  ('bronsonenergy', 'ct_bronsonenergy', 'Bronson Energy', 'energy', 'twin', 18, 240, 'Engineer', 5, 5, array[4, 5, 6], '#2d4d6e', '#f2a93b', 5, 4, 15),
  ('nibbleanalytics', 'ct_nibbleanalytics', 'Nibble Analytics', 'analytics', 'glass', 12, 170, 'Analyst', 4, 5, array[3, 4, 5], '#3a8fb0', '#e6f6ff', 4, 5, 16),
  ('cheekycloud', 'ct_cheekycloud', 'Cheeky Cloud', 'tech', 'spire', 15, 200, 'Coder', 4, 5, array[3, 4, 5], '#4a5f9a', '#dbe8ff', 9, 7, 17),
  ('haystackexchange', 'ct_haystackexchange', 'Haystack Exchange', 'exchange', 'dome', 10, 200, 'Trader', 4, 5, array[3, 4, 5], '#c9b98a', '#2f4f7f', 5, 6, 18),
  ('guineagrid', 'ct_guineagrid', 'Guinea Grid Utilities', 'energy', 'stepped', 8, 135, 'Engineer', 5, 5, array[2, 3, 4], '#7f8c3a', '#f3f0b8', 6, 4, 19),
  ('snoutconsulting', 'ct_snoutconsulting', 'Snout Consulting', 'consulting', 'brick', 7, 125, 'Consultant', 4, 5, array[2, 3, 4], '#6a4a5a', '#f2d7e2', 4, 0, 20),
  ('adampartners', 'ct_adampartners', 'Adam and Partners', 'law', 'setback', 16, 235, 'Lawyer', 4, 5, array[3, 4, 5], '#232f3e', '#e6c46a', 8, 6, 21),
  ('popcornlabs', 'ct_popcornlabs', 'Popcorn Labs', 'tech', 'round', 9, 150, 'Coder', 4, 5, array[2, 3, 4], '#d08a3a', '#fff1c9', 3, 1, 22),
  ('lettucelogistics', 'ct_lettucelogistics', 'Lettuce Logistics', 'logistics', 'glass', 8, 130, 'Dispatcher', 3, 5, array[2, 3, 4], '#4f9a6a', '#e3f5e8', 1, 4, 23),
  ('cozycavyreit', 'ct_cozycavyreit', 'Cozy Cavy REIT', 'realty', 'stepped', 12, 165, 'Agent', 3, 5, array[3, 4, 5], '#8f6f9a', '#efe0f5', 0, 7, 24),
  ('pokepayments', 'ct_pokepayments', 'Poke Payments', 'fintech', 'slant', 14, 195, 'Payments Associate', 4, 5, array[3, 4, 5], '#2f8fa0', '#d9f6fa', 9, 5, 25),
  ('tokitelecom', 'ct_tokitelecom', 'Toki Telecom', 'telecom', 'spire', 13, 190, 'Network Tech', 4, 5, array[3, 4, 5], '#9a4a3f', '#ffd9cf', 7, 4, 26),
  ('mochiventures', 'ct_mochiventures', 'Mochi Ventures', 'venture', 'round', 13, 190, 'Associate', 4, 5, array[3, 4, 5], '#d27a9a', '#ffe3ec', 4, 7, 27),
  ('misosoupfoods', 'ct_misosoupfoods', 'Miso Soup Foods', 'foods', 'brick', 4, 100, 'Food Scientist', 3, 5, array[2, 3, 4], '#a07a3f', '#f7e7bf', 3, 0, 28),
  ('pigcivictower', 'ct_pigcivictower', 'Pig City Civic Tower', 'civic', 'dome', 12, 210, 'Civic Clerk', 3, 6, array[3, 4, 5], '#9aa5b0', '#d4af37', 0, 4, 29),
  ('pigcitycapital', 'ct_pigcitycapital', 'Pig City Capital HQ', 'bank', 'twin', 22, 300, 'Banker', 5, 5, array[4, 5, 6], '#1f2f45', '#e9b93b', 8, 6, 30)
on conflict (code) do update set
  building_type = excluded.building_type, name = excluded.name, sector = excluded.sector,
  silhouette = excluded.silhouette, floors = excluded.floors, build_cost = excluded.build_cost,
  job_title = excluded.job_title, job_pay = excluded.job_pay, job_every = excluded.job_every,
  job_slots = excluded.job_slots, main_color = excluded.main_color, accent_color = excluded.accent_color,
  interior_wall = excluded.interior_wall, interior_floor = excluded.interior_floor,
  sort_order = excluded.sort_order, updated_at = now();

alter table public.corporate_tower_definitions enable row level security;
revoke all on public.corporate_tower_definitions from public, anon, authenticated;
grant select on public.corporate_tower_definitions to authenticated;
create policy corporate_tower_definitions_read on public.corporate_tower_definitions
  for select to authenticated using (is_active);

-- Owner-scoped reporting: which corporate towers each town has built, with their sector and size.
create view public.town_corporate_towers with (security_invoker = true) as
select
  b.town_id, b.tracking_id, b.map, b.x, b.y, b.level, b.rotation,
  d.code as tower_code, d.name as tower_name, d.sector, d.silhouette, d.floors,
  d.job_title, d.job_slots[least(greatest(b.level, 1), 3)] as job_slots_at_level,
  b.created_at, b.updated_at
from public.town_buildings b
join public.corporate_tower_definitions d on d.building_type = b.building_type;
revoke all on public.town_corporate_towers from public, anon, authenticated;
grant select on public.town_corporate_towers to authenticated;

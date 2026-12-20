-- DRAFT ONLY. Not in supabase/migrations and not applied to any database.
-- Design for the Wheek Heights Apartments tower (building_type 'aptower').
-- Builds on town_buildings (read-side projection of the checkpoint).

-- 1 building : N units. A unit is one furnishable apartment room.
create table public.apartment_units (
  town_id      uuid not null,
  building_tracking_id uuid not null,
  unit_code    text not null check (unit_code ~ '^[1-9][A-Z]$'),   -- 1A..2D
  floor_no     smallint not null check (floor_no between 1 and 99),
  capacity     smallint not null default 2 check (capacity between 1 and 8),
  wall_style   smallint not null default 0,
  floor_style  smallint not null default 0,
  created_at   timestamptz not null default now(),
  primary key (town_id, building_tracking_id, unit_code),
  foreign key (town_id, building_tracking_id)
    references public.town_buildings (town_id, tracking_id) on delete cascade
);

-- 1 unit : N residents. A pig lives in at most one unit (unique pig_id per town).
create table public.apartment_residents (
  town_id      uuid not null,
  building_tracking_id uuid not null,
  unit_code    text not null,
  pig_id       uuid not null,
  moved_in_at  timestamptz not null default now(),
  primary key (town_id, pig_id),
  foreign key (town_id, building_tracking_id, unit_code)
    references public.apartment_units (town_id, building_tracking_id, unit_code) on delete cascade
);

-- Rule to enforce in the writer (trigger): residents per unit <= apartment_units.capacity.
-- Furniture per room would reuse the existing interior furniture tables keyed by (building, room name).

alter table public.apartment_units enable row level security;
alter table public.apartment_residents enable row level security;
-- Policies to mirror town_buildings_owner_read (owner select only).

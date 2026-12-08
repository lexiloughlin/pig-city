-- DRAFT ONLY. Not in supabase/migrations and not applied to any database.
-- Wheek Beach Resort: city checkpoint island plus normalized venue/activity projections.

create table public.beach_resorts (
  town_id uuid not null references public.towns(id) on delete cascade,
  island_tracking_id uuid not null,
  name text not null,
  x smallint not null,
  y smallint not null,
  width smallint not null check (width = 14),
  height smallint not null check (height = 14),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (town_id, island_tracking_id)
);

create table public.beach_resort_venues (
  town_id uuid not null,
  island_tracking_id uuid not null,
  venue_tracking_id uuid not null,
  venue_type text not null check (venue_type in ('beachhotel', 'beachclub', 'beachpool')),
  level smallint not null default 1 check (level between 1 and 3),
  capacity smallint not null check (capacity > 0),
  created_at timestamptz not null default now(),
  primary key (town_id, venue_tracking_id),
  foreign key (town_id, island_tracking_id)
    references public.beach_resorts(town_id, island_tracking_id) on delete cascade
);

create table public.beach_resort_activity_history (
  town_id uuid not null,
  island_tracking_id uuid not null,
  venue_tracking_id uuid,
  pig_tracking_id uuid,
  event_id text not null,
  activity text not null check (activity in ('stay', 'swim', 'sunbathe', 'shop', 'dance', 'music', 'coffee', 'eat', 'photo', 'stroll', 'sit', 'play')),
  game_day integer,
  game_time numeric,
  amount_coins numeric(12,3) not null default 0 check (amount_coins >= 0),
  occurred_at timestamptz not null default now(),
  primary key (town_id, event_id),
  foreign key (town_id, island_tracking_id)
    references public.beach_resorts(town_id, island_tracking_id) on delete cascade
);

create index beach_resort_activity_town_time_idx
  on public.beach_resort_activity_history (town_id, occurred_at desc);
create index beach_resort_activity_venue_idx
  on public.beach_resort_activity_history (town_id, venue_tracking_id);

alter table public.beach_resorts enable row level security;
alter table public.beach_resort_venues enable row level security;
alter table public.beach_resort_activity_history enable row level security;

-- Policies and a capacity/idempotency trigger require the normalized town owner
-- and gameplay-event contracts to be approved before application.

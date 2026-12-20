-- Inactive workbook population pool. Existing citizens and towns are never
-- replaced or backfilled by this migration.

create table public.excel_citizen_pool (
  external_id text primary key check (external_id ~ '^C[0-9]+$'),
  display_name text not null,
  age integer not null check (age >= 0 and age <= 150),
  stage text not null,
  birthday text,
  breed text,
  coat text,
  trait_one text,
  trait_two text,
  hobby text,
  source_home_external_id text,
  district text,
  home_role text,
  weekly_pay_coins integer not null default 0 check (weekly_pay_coins >= 0),
  active boolean not null default false,
  source_row integer not null check (source_row > 0),
  created_at timestamptz not null default clock_timestamp()
);

create table public.excel_citizen_households (
  external_id text primary key check (external_id ~ '^H[0-9]+$'),
  district text,
  address text,
  building text,
  household_name text,
  rent_per_week_coins integer not null default 0 check (rent_per_week_coins >= 0),
  residents integer not null default 0 check (residents >= 0),
  source_row integer not null check (source_row > 0),
  created_at timestamptz not null default clock_timestamp()
);

alter table public.excel_citizen_pool
  add constraint excel_citizen_pool_home_fk
  foreign key (source_home_external_id)
  references public.excel_citizen_households(external_id)
  on delete restrict;

create table public.excel_citizen_relationships (
  first_external_id text not null references public.excel_citizen_pool(external_id) on delete cascade,
  second_external_id text not null references public.excel_citizen_pool(external_id) on delete cascade,
  relationship_type text not null,
  bond_score integer not null check (bond_score >= 0 and bond_score <= 100),
  source_row integer not null check (source_row > 0),
  primary key (first_external_id, second_external_id),
  check (first_external_id <> second_external_id)
);

create table public.excel_citizen_jobs (
  external_id text primary key,
  citizen_external_id text not null references public.excel_citizen_pool(external_id) on delete cascade,
  store_external_id text,
  workplace text,
  job_title text,
  shift text,
  pay_per_week_coins integer not null check (pay_per_week_coins >= 0),
  source_row integer not null check (source_row > 0)
);

create table public.excel_citizen_favorites (
  citizen_external_id text not null references public.excel_citizen_pool(external_id) on delete cascade,
  product_external_id text,
  favorite_item text,
  store_external_id text,
  shop text,
  price numeric check (price >= 0),
  priority integer not null check (priority >= 0),
  priority_label text,
  hangout text,
  source_row integer not null check (source_row > 0),
  primary key (citizen_external_id, priority)
);

create table public.excel_citizen_existing_matches (
  citizen_external_id text primary key references public.excel_citizen_pool(external_id) on delete cascade,
  existing_pig_tracking_id uuid,
  match_name text not null,
  match_reason text not null,
  verified boolean not null default false,
  checked_at timestamptz
);

create table public.town_excel_citizen_activations (
  town_id uuid not null references public.towns(id) on delete cascade,
  citizen_external_id text not null references public.excel_citizen_pool(external_id),
  pig_tracking_id uuid,
  source_household_external_id text references public.excel_citizen_households(external_id),
  activated_at timestamptz,
  inactive_reason text,
  deactivated_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (town_id, citizen_external_id),
  unique (town_id, pig_tracking_id)
);

create table public.town_excel_citizen_employment (
  town_id uuid not null references public.towns(id) on delete cascade,
  citizen_external_id text not null,
  pig_tracking_id uuid,
  job_external_id text not null references public.excel_citizen_jobs(external_id),
  building_tracking_id uuid,
  start_day integer not null check (start_day >= 1),
  end_day integer check (end_day >= start_day),
  created_at timestamptz not null default clock_timestamp(),
  primary key (town_id, citizen_external_id, job_external_id, start_day),
  foreign key (town_id, citizen_external_id)
    references public.town_excel_citizen_activations(town_id, citizen_external_id)
);

create table public.town_excel_citizen_relationships (
  town_id uuid not null references public.towns(id) on delete cascade,
  first_citizen_external_id text not null,
  second_citizen_external_id text not null,
  relationship_type text not null,
  bond_score integer not null check (bond_score >= 0 and bond_score <= 100),
  primary key (town_id, first_citizen_external_id, second_citizen_external_id),
  foreign key (town_id, first_citizen_external_id)
    references public.town_excel_citizen_activations(town_id, citizen_external_id),
  foreign key (town_id, second_citizen_external_id)
    references public.town_excel_citizen_activations(town_id, citizen_external_id)
);

create index excel_citizen_pool_name on public.excel_citizen_pool(display_name);
create index excel_citizen_jobs_citizen on public.excel_citizen_jobs(citizen_external_id);
create index excel_citizen_relationship_second
  on public.excel_citizen_relationships(second_external_id, first_external_id);
create index town_excel_citizen_activations_pig
  on public.town_excel_citizen_activations(town_id, pig_tracking_id)
  where pig_tracking_id is not null;
create index town_excel_citizen_employment_job
  on public.town_excel_citizen_employment(town_id, job_external_id, end_day);

alter table public.excel_citizen_pool enable row level security;
alter table public.excel_citizen_households enable row level security;
alter table public.excel_citizen_relationships enable row level security;
alter table public.excel_citizen_jobs enable row level security;
alter table public.excel_citizen_favorites enable row level security;
alter table public.excel_citizen_existing_matches enable row level security;
alter table public.town_excel_citizen_activations enable row level security;
alter table public.town_excel_citizen_employment enable row level security;
alter table public.town_excel_citizen_relationships enable row level security;

revoke all on
  public.excel_citizen_pool,
  public.excel_citizen_households,
  public.excel_citizen_relationships,
  public.excel_citizen_jobs,
  public.excel_citizen_favorites,
  public.excel_citizen_existing_matches,
  public.town_excel_citizen_activations,
  public.town_excel_citizen_employment,
  public.town_excel_citizen_relationships
  from public, anon, authenticated;

grant select on
  public.excel_citizen_pool,
  public.excel_citizen_households,
  public.excel_citizen_relationships,
  public.excel_citizen_jobs,
  public.excel_citizen_favorites
  to anon, authenticated;

grant select on
  public.town_excel_citizen_activations,
  public.town_excel_citizen_employment,
  public.town_excel_citizen_relationships
  to authenticated;

create policy excel_citizen_pool_read
  on public.excel_citizen_pool for select to anon, authenticated using (true);
create policy excel_citizen_households_read
  on public.excel_citizen_households for select to anon, authenticated using (true);
create policy excel_citizen_relationships_read
  on public.excel_citizen_relationships for select to anon, authenticated using (true);
create policy excel_citizen_jobs_read
  on public.excel_citizen_jobs for select to anon, authenticated using (true);
create policy excel_citizen_favorites_read
  on public.excel_citizen_favorites for select to anon, authenticated using (true);

create policy town_excel_citizen_activations_owner_read
  on public.town_excel_citizen_activations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_excel_citizen_employment_owner_read
  on public.town_excel_citizen_employment for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_excel_citizen_relationships_owner_read
  on public.town_excel_citizen_relationships for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

-- Household assignments, upkeep and property taxes.
-- The accepted town checkpoint remains the save authority in this release.
-- Missing legacy assignments are reconciled from the live save; no occupant or tax
-- identity is invented for historical saves that do not contain one.

create table public.town_household_assignments (
  town_id uuid not null references public.towns(id) on delete cascade,
  pig_tracking_id uuid not null,
  property_tracking_id uuid not null,
  assignment_role text not null default 'resident'
    check (assignment_role in ('resident', 'owner')),
  moved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (town_id, pig_tracking_id)
);

create table public.town_household_upkeep (
  town_id uuid not null references public.towns(id) on delete cascade,
  property_tracking_id uuid not null,
  cleanliness numeric not null default 100 check (cleanliness between 0 and 100),
  maintenance numeric not null default 100 check (maintenance between 0 and 100),
  tax_owed_coins numeric not null default 0 check (tax_owed_coins >= 0),
  tax_paid_through_day integer not null default 0 check (tax_paid_through_day >= 0),
  updated_at timestamptz not null default now(),
  primary key (town_id, property_tracking_id)
);

create table public.town_household_chores (
  town_id uuid not null references public.towns(id) on delete cascade,
  chore_id uuid not null,
  pig_tracking_id uuid not null,
  property_tracking_id uuid not null,
  chore_key text not null check (length(chore_key) between 1 and 40),
  game_day integer not null check (game_day >= 1),
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (town_id, chore_id)
);

create table public.town_property_tax_assessments (
  town_id uuid not null references public.towns(id) on delete cascade,
  assessment_id uuid not null,
  property_tracking_id uuid not null,
  game_day integer not null check (game_day >= 1),
  amount_coins numeric not null check (amount_coins >= 0),
  status text not null check (status in ('owed', 'paid', 'waived')),
  assessed_at timestamptz not null default now(),
  paid_at timestamptz,
  primary key (town_id, assessment_id)
);

create index town_household_upkeep_town_tax
  on public.town_household_upkeep (town_id, tax_owed_coins desc);
create index town_household_chores_pig_day
  on public.town_household_chores (town_id, pig_tracking_id, game_day desc);
create index town_property_tax_assessments_property_day
  on public.town_property_tax_assessments (town_id, property_tracking_id, game_day desc);

alter table public.town_household_assignments enable row level security;
alter table public.town_household_upkeep enable row level security;
alter table public.town_household_chores enable row level security;
alter table public.town_property_tax_assessments enable row level security;

revoke all on public.town_household_assignments,
  public.town_household_upkeep,
  public.town_household_chores,
  public.town_property_tax_assessments
  from public, anon, authenticated;

grant select on public.town_household_assignments,
  public.town_household_upkeep,
  public.town_household_chores,
  public.town_property_tax_assessments
  to authenticated;

create policy town_household_assignments_owner_read
  on public.town_household_assignments for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_household_upkeep_owner_read
  on public.town_household_upkeep for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_household_chores_owner_read
  on public.town_household_chores for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_property_tax_assessments_owner_read
  on public.town_property_tax_assessments for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

create function pigcity_private.project_town_households(p_town_id uuid, p_state jsonb)
returns void
language plpgsql set search_path = '' as $$
begin
  with assignments as (
    select row ->> 'pigTrackingId' as pig_tracking_id,
      row ->> 'propertyTrackingId' as property_tracking_id,
      row ->> 'role' as assignment_role
    from jsonb_array_elements(
      case when jsonb_typeof(p_state -> 'households' -> 'assignments') = 'array'
        then p_state -> 'households' -> 'assignments' else '[]'::jsonb end
    ) a(row)
    where row ->> 'pigTrackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      and row ->> 'propertyTrackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  ), synced as (
    insert into public.town_household_assignments
      (town_id, pig_tracking_id, property_tracking_id, assignment_role)
    select p_town_id, pig_tracking_id::uuid, property_tracking_id::uuid,
      case when assignment_role = 'owner' then 'owner' else 'resident' end
    from assignments
    on conflict (town_id, pig_tracking_id) do update set
      property_tracking_id = excluded.property_tracking_id,
      assignment_role = excluded.assignment_role,
      updated_at = now()
  )
  delete from public.town_household_assignments h
  where h.town_id = p_town_id
    and not exists (
      select 1 from assignments a
      where a.pig_tracking_id::uuid = h.pig_tracking_id
    );

  with upkeep as (
    select row ->> 'propertyTrackingId' as property_id,
      greatest(0, least(100, coalesce((row ->> 'cleanliness')::numeric, 100))) as cleanliness,
      greatest(0, least(100, coalesce((row ->> 'maintenance')::numeric, 100))) as maintenance,
      greatest(0, coalesce((row ->> 'taxOwedCoins')::numeric, 0)) as tax_owed,
      greatest(0, coalesce((row ->> 'taxPaidThroughDay')::int, 0)) as tax_day
    from jsonb_array_elements(
      case when jsonb_typeof(p_state -> 'households' -> 'upkeep') = 'array'
        then p_state -> 'households' -> 'upkeep' else '[]'::jsonb end
    ) r(row)
    where row ->> 'propertyTrackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  )
  insert into public.town_household_upkeep
    (town_id, property_tracking_id, cleanliness, maintenance, tax_owed_coins, tax_paid_through_day)
  select p_town_id, property_id::uuid, cleanliness, maintenance, tax_owed, tax_day
  from upkeep
  on conflict (town_id, property_tracking_id) do update set
    cleanliness = excluded.cleanliness,
    maintenance = excluded.maintenance,
    tax_owed_coins = excluded.tax_owed_coins,
    tax_paid_through_day = excluded.tax_paid_through_day,
    updated_at = now();

  delete from public.town_household_upkeep u
  where u.town_id = p_town_id
    and not exists (
      select 1 from jsonb_array_elements(
        case when jsonb_typeof(p_state -> 'households' -> 'upkeep') = 'array'
          then p_state -> 'households' -> 'upkeep' else '[]'::jsonb end
      ) r(row)
      where row ->> 'propertyTrackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        and (row ->> 'propertyTrackingId')::uuid = u.property_tracking_id
    );

  insert into public.town_household_chores
    (town_id, chore_id, pig_tracking_id, property_tracking_id, chore_key, game_day, completed, completed_at)
  select p_town_id,
    (row ->> 'choreId')::uuid,
    (row ->> 'pigTrackingId')::uuid,
    (row ->> 'propertyTrackingId')::uuid,
    row ->> 'choreKey',
    greatest(1, (row ->> 'gameDay')::int),
    coalesce((row ->> 'completed')::boolean, false),
    case when row ->> 'completedAt' ~* '^[0-9]{4}-'
      then (row ->> 'completedAt')::timestamptz end
  from jsonb_array_elements(
    case when jsonb_typeof(p_state -> 'households' -> 'chores') = 'array'
      then p_state -> 'households' -> 'chores' else '[]'::jsonb end
  ) r(row)
  where row ->> 'choreId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    and row ->> 'pigTrackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    and row ->> 'propertyTrackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    and row ->> 'choreKey' is not null
    and row ->> 'gameDay' ~ '^[0-9]+$'
  on conflict (town_id, chore_id) do update set
    pig_tracking_id = excluded.pig_tracking_id,
    property_tracking_id = excluded.property_tracking_id,
    chore_key = excluded.chore_key,
    game_day = excluded.game_day,
    completed = excluded.completed,
    completed_at = excluded.completed_at;

  insert into public.town_property_tax_assessments
    (town_id, assessment_id, property_tracking_id, game_day, amount_coins, status, paid_at)
  select p_town_id,
    (row ->> 'assessmentId')::uuid,
    (row ->> 'propertyTrackingId')::uuid,
    greatest(1, (row ->> 'gameDay')::int),
    greatest(0, coalesce((row ->> 'amountCoins')::numeric, 0)),
    case when row ->> 'status' in ('paid', 'waived') then row ->> 'status' else 'owed' end,
    case when row ->> 'paidAt' ~* '^[0-9]{4}-'
      then (row ->> 'paidAt')::timestamptz end
  from jsonb_array_elements(
    case when jsonb_typeof(p_state -> 'households' -> 'taxes') = 'array'
      then p_state -> 'households' -> 'taxes' else '[]'::jsonb end
  ) r(row)
  where row ->> 'assessmentId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    and row ->> 'propertyTrackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    and row ->> 'gameDay' ~ '^[0-9]+$'
  on conflict (town_id, assessment_id) do update set
    property_tracking_id = excluded.property_tracking_id,
    game_day = excluded.game_day,
    amount_coins = excluded.amount_coins,
    status = excluded.status,
    paid_at = excluded.paid_at;
end;
$$;

create function pigcity_private.sync_cloud_town_households()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pigcity_private.project_town_households(new.id, new.state);
  return new;
end;
$$;

revoke all on function pigcity_private.project_town_households(uuid, jsonb),
  pigcity_private.sync_cloud_town_households()
  from public, anon, authenticated;

create trigger towns_project_households_first_checkpoint
after insert on public.towns
for each row execute function pigcity_private.sync_cloud_town_households();

create trigger towns_project_households_changed_checkpoint
after update of state on public.towns
for each row when (old.state is distinct from new.state)
execute function pigcity_private.sync_cloud_town_households();

do $$
declare existing record;
begin
  for existing in select id, state from public.towns loop
    perform pigcity_private.project_town_households(existing.id, existing.state);
  end loop;
end;
$$;

comment on table public.town_household_assignments is
  'Stable pig-to-property occupancy projected from the accepted town checkpoint. The checkpoint remains authoritative in this release.';
comment on table public.town_household_upkeep is
  'Observed household cleanliness, maintenance and accrued property tax projected from the checkpoint.';
comment on table public.town_household_chores is
  'Append-like household chore observations projected from explicit saved chore IDs.';
comment on table public.town_property_tax_assessments is
  'Observed property tax assessments and payments. Not a complete town financial ledger.';

-- Replay-safe, owner-scoped activation of one workbook citizen into one town.
-- Activation changes no existing citizen and creates no pool-wide population.

create table public.town_excel_citizen_activation_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  citizen_external_id text not null references public.excel_citizen_pool(external_id),
  pig_tracking_id uuid not null,
  property_tracking_id uuid not null,
  expected_version integer not null check (expected_version > 0),
  result_version integer not null check (result_version > expected_version),
  receipt jsonb not null check (pg_catalog.jsonb_typeof(receipt) = 'object'),
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (town_id, operation_id),
  unique (town_id, operation_id)
);

create index town_excel_citizen_activation_operations_town_time
  on public.town_excel_citizen_activation_operations(town_id, occurred_at desc);

alter table public.town_excel_citizen_activation_operations enable row level security;
revoke all on public.town_excel_citizen_activation_operations
  from public, anon, authenticated;
grant select on public.town_excel_citizen_activation_operations to authenticated;

create policy town_excel_citizen_activation_operations_owner_read
  on public.town_excel_citizen_activation_operations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

create or replace function public.activate_excel_town_citizen(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_citizen_external_id text,
  p_property_tracking_id uuid,
  p_pig_tracking_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_excel_citizen_activation_operations%rowtype;
  v_citizen public.excel_citizen_pool%rowtype;
  v_match public.excel_citizen_existing_matches%rowtype;
  v_building jsonb;
  v_pig_tracking_id uuid;
  v_pig_key bigint;
  v_pigs jsonb;
  v_profile jsonb;
  v_level integer;
  v_capacity integer;
  v_occupied integer;
  v_state jsonb;
  v_result_version integer;
  v_receipt jsonb;
begin
  if v_actor is null then
    raise exception 'unauthenticated: sign in to activate a citizen';
  end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_citizen_external_id is null
    or p_property_tracking_id is null
  then
    raise exception 'invalid_citizen_activation: request fields are invalid';
  end if;

  select * into v_town
  from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then
    raise exception 'not_found: town is unavailable';
  end if;

  select * into v_prior
  from public.town_excel_citizen_activation_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.citizen_external_id is distinct from p_citizen_external_id
      or v_prior.property_tracking_id is distinct from p_property_tracking_id
      or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
        and p_pig_tracking_id is not null
      or v_prior.expected_version <> p_expected_version
    then
      raise exception 'idempotency_conflict: operation ID was used with a different citizen activation';
    end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed', true);
  end if;

  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;
  if pg_catalog.jsonb_typeof(v_town.state) <> 'object' then
    raise exception 'invalid_save: town checkpoint is not an object';
  end if;

  select * into v_citizen
  from public.excel_citizen_pool
  where external_id = p_citizen_external_id;
  if not found then
    raise exception 'invalid_citizen: workbook citizen is unavailable';
  end if;

  select * into v_match
  from public.excel_citizen_existing_matches
  where citizen_external_id = p_citizen_external_id;
  if found then
    if not v_match.verified or v_match.existing_pig_tracking_id is null then
      raise exception 'existing_identity_unverified: resolve the live pig UUID before activation';
    end if;
    if p_pig_tracking_id is not null
      and p_pig_tracking_id is distinct from v_match.existing_pig_tracking_id
    then
      raise exception 'identity_conflict: pig UUID does not match the verified existing citizen';
    end if;
    v_pig_tracking_id := v_match.existing_pig_tracking_id;
  elsif p_pig_tracking_id is not null then
    v_pig_tracking_id := p_pig_tracking_id;
  else
    v_pig_tracking_id := gen_random_uuid();
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(v_town.state -> 'pigs') = 'array'
        then v_town.state -> 'pigs' else '[]'::jsonb end
    ) pig
    where pig ->> 'trackingId' = v_pig_tracking_id::text
  ) then
    raise exception 'identity_conflict: pig UUID is already present in this town';
  end if;

  select building
  into v_building
  from pg_catalog.jsonb_array_elements(
    case when pg_catalog.jsonb_typeof(v_town.state -> 'buildings') = 'array'
      then v_town.state -> 'buildings' else '[]'::jsonb end
  ) building
  where building ->> 'trackingId' = p_property_tracking_id::text
    and building ->> 'type' in ('hutch', 'beachhome', 'pigmansion', 'lexi-cottage');
  if v_building is null then
    raise exception 'invalid_property: property is not a tracked home';
  end if;

  select count(*)
  into v_occupied
  from public.town_household_assignments
  where town_id = p_town_id
    and property_tracking_id = p_property_tracking_id;

  v_level := greatest(1, least(3,
    case when pg_catalog.jsonb_typeof(v_building -> 'lvl') = 'number'
      then (v_building ->> 'lvl')::integer else 1 end));
  v_capacity := case
    when v_building ->> 'type' = 'lexi-cottage' then 1
    when v_building ->> 'type' = 'pigmansion' then 4
    else case v_level when 1 then 4 when 2 then 6 else 8 end
  end;
  if v_occupied >= v_capacity then
    raise exception 'home_full: property has no open beds';
  end if;

  select coalesce(max((pig ->> 'id')::bigint), 0) + 1
  into v_pig_key
  from pg_catalog.jsonb_array_elements(
    case when pg_catalog.jsonb_typeof(v_town.state -> 'pigs') = 'array'
      then v_town.state -> 'pigs' else '[]'::jsonb end
  ) pig
  where pg_catalog.jsonb_typeof(pig -> 'id') = 'number'
    and pig ->> 'id' ~ '^[0-9]+$';
  if v_pig_key is null or v_pig_key < 1 or v_pig_key > 9007199254740991 then
    v_pig_key := 1;
  end if;

  v_pigs := pg_catalog.jsonb_build_array() ;
  select coalesce(
    jsonb_agg(pig),
    pg_catalog.jsonb_build_array()
  ) into v_pigs
  from pg_catalog.jsonb_array_elements(
    case when pg_catalog.jsonb_typeof(v_town.state -> 'pigs') = 'array'
      then v_town.state -> 'pigs' else '[]'::jsonb end
  ) pig;

  v_profile := pg_catalog.jsonb_build_object(
    'coins', 0,
    'meals', 100,
    'joy', 100,
    'water', 100,
    'health', 100,
    'externalCitizenId', v_citizen.external_id,
    'workbookBirthday', v_citizen.birthday,
    'workbookBreed', v_citizen.breed,
    'workbookCoat', v_citizen.coat,
    'workbookHobby', v_citizen.hobby,
    'traitOne', v_citizen.trait_one,
    'traitTwo', v_citizen.trait_two
  );

  v_state := pigcity_private.jsonb_set_path(
    v_town.state,
    array['pigs'],
    v_pigs || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'id', v_pig_key,
      'trackingId', v_pig_tracking_id,
      'name', v_citizen.display_name,
      'trait', v_citizen.trait_one,
      'age', v_citizen.age,
      'loc', 'home',
      'skin', pg_catalog.jsonb_build_object(
        'coat', v_citizen.coat,
        'breed', v_citizen.breed
      )
    )),
    true
  );
  v_state := pigcity_private.jsonb_set_path(
    v_state,
    array['pigLife','residents',v_pig_key::text],
    v_profile,
    true
  );

  v_result_version := public.save_town(
    p_town_id, p_expected_version, v_state, v_town.name,
    v_town.pig_count + 1, v_town.building_count, v_town.coins,
    v_town.device, 'autosave'::public.save_reason
  );

  insert into public.town_excel_citizen_activations
    (town_id, citizen_external_id, pig_tracking_id, source_household_external_id, activated_at)
  values (
    p_town_id, v_citizen.external_id, v_pig_tracking_id,
    v_citizen.source_home_external_id, clock_timestamp()
  )
  on conflict (town_id, citizen_external_id) do update set
    pig_tracking_id = excluded.pig_tracking_id,
    source_household_external_id = excluded.source_household_external_id,
    activated_at = coalesce(town_excel_citizen_activations.activated_at, clock_timestamp()),
    inactive_reason = null,
    deactivated_at = null,
    updated_at = clock_timestamp();

  insert into public.town_household_assignments
    (town_id, pig_tracking_id, property_tracking_id, assignment_role, moved_at)
  values (p_town_id, v_pig_tracking_id, p_property_tracking_id, 'resident', clock_timestamp())
  on conflict (town_id, pig_tracking_id) do update set
    property_tracking_id = excluded.property_tracking_id,
    assignment_role = 'resident',
    moved_at = clock_timestamp(),
    updated_at = clock_timestamp();

  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id,
    'operation_id', p_operation_id,
    'citizen_external_id', v_citizen.external_id,
    'pig_tracking_id', v_pig_tracking_id,
    'pig_key', v_pig_key,
    'property_tracking_id', p_property_tracking_id,
    'expected_version', p_expected_version,
    'result_version', v_result_version,
    'replayed', false
  );

  insert into public.town_excel_citizen_activation_operations (
    town_id, operation_id, actor_id, citizen_external_id, pig_tracking_id,
    property_tracking_id, expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, v_citizen.external_id, v_pig_tracking_id,
    p_property_tracking_id, p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;

revoke all on function public.activate_excel_town_citizen(
  uuid, integer, uuid, text, uuid, uuid
) from public, anon;
grant execute on function public.activate_excel_town_citizen(
  uuid, integer, uuid, text, uuid, uuid
) to authenticated;

-- Repair one-assessment tax settlement and exact household command receipts.
-- Preserve existing tables, grants, identities and historical operation receipts.
-- No retrospective payment or chore facts are synthesized; existing checkpoint
-- tax totals are reconciled from observed active assessments on a new payment.

create or replace function public.assign_town_household(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_pig_tracking_id uuid,
  p_property_tracking_id uuid,
  p_role text default 'resident'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_household_operations%rowtype;
  v_state jsonb;
  v_pig_index integer;
  v_pig_count integer;
  v_property_matches integer;
  v_upkeep jsonb;
  v_home_id text;
  v_building jsonb;
  v_property_count integer;
  v_capacity integer;
  v_level integer;
  v_result_version integer;
  v_assessments jsonb;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to assign households'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_pig_tracking_id is null or p_property_tracking_id is null
    or p_role is null or p_role not in ('resident', 'owner')
  then
    raise exception 'invalid_household_assignment: request fields are invalid';
  end if;

  select * into v_town from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior from public.town_household_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.kind <> 'assignment'
      or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.property_tracking_id is distinct from p_property_tracking_id
      or v_prior.receipt ->> 'role' is distinct from p_role
      or v_prior.expected_version <> p_expected_version
    then
      raise exception 'idempotency_conflict: operation ID was used with a different household assignment';
    end if;
    return v_prior.receipt || jsonb_build_object('replayed', true);
  end if;

  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;
  if jsonb_typeof(v_town.state) <> 'object' then
    raise exception 'invalid_save: town checkpoint is not an object';
  end if;

  select count(*) into v_property_count
  from public.town_household_assignments
  where town_id = p_town_id
    and property_tracking_id = p_property_tracking_id
    and pig_tracking_id is distinct from p_pig_tracking_id;

  select count(*), (pg_catalog.jsonb_agg(b) -> 0) into v_property_matches, v_building
  from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(v_town.state -> 'buildings') = 'array' then v_town.state -> 'buildings' else '[]'::jsonb end) as buildings(b)
  where b ->> 'trackingId' = p_property_tracking_id::text;
  if v_property_matches <> 1 or v_building ->> 'type' not in ('hutch', 'beachhome', 'pigmansion', 'lexi-cottage') then
    raise exception 'invalid_property: property is not a unique tracked home';
  end if;
  select count(*), min(ordinality - 1)::integer into v_pig_count, v_pig_index
  from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(v_town.state -> 'pigs') = 'array' then v_town.state -> 'pigs' else '[]'::jsonb end) with ordinality as pigs(pig, ordinality)
  where pig ->> 'trackingId' = p_pig_tracking_id::text;
  if v_pig_count <> 1 then raise exception 'invalid_resident: pig is not a unique tracked town resident'; end if;
  if v_building ->> 'type' = 'lexi-cottage' and (v_building #>> '{lexiHome,residentTrackingId}' is distinct from p_pig_tracking_id::text or v_building #>> '{lexiHome,preset}' is distinct from 'lexi_founder_v1' or v_building #>> '{lexiHome,version}' is distinct from '1') then
    raise exception 'invalid_assignment: this cottage is reserved for its founder';
  end if;

  v_level := greatest(1, least(3,
    case when jsonb_typeof(v_building -> 'lvl') = 'number'
      then greatest(1, least(3, (v_building ->> 'lvl')::numeric))::integer else 1 end));
  v_capacity := case
    when v_building ->> 'type' = 'lexi-cottage' then 1
    when v_building ->> 'type' = 'pigmansion' then 4
    else case v_level when 1 then 4 when 2 then 6 else 8 end
  end;
  if v_property_count >= v_capacity then
    raise exception 'home_full: property has no open beds';
  end if;

  insert into public.town_household_assignments
    (town_id, pig_tracking_id, property_tracking_id, assignment_role, moved_at)
  values (p_town_id, p_pig_tracking_id, p_property_tracking_id, p_role, clock_timestamp())
  on conflict (town_id, pig_tracking_id) do update set
    property_tracking_id = excluded.property_tracking_id,
    assignment_role = excluded.assignment_role,
    moved_at = clock_timestamp(),
    updated_at = clock_timestamp();

  insert into public.town_household_upkeep
    (town_id, property_tracking_id)
  values (p_town_id, p_property_tracking_id)
  on conflict (town_id, property_tracking_id) do nothing;

  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'pigTrackingId', pig_tracking_id,
    'propertyTrackingId', property_tracking_id,
    'role', assignment_role
  )) into v_assessments
  from public.town_household_assignments
  where town_id = p_town_id;

  v_state := pigcity_private.jsonb_set_path(
    v_town.state,
    '{households,assignments}',
    coalesce(v_assessments, '[]'::jsonb),
    true
  );
  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'propertyTrackingId', property_tracking_id, 'cleanliness', cleanliness,
    'maintenance', maintenance, 'taxOwedCoins', tax_owed_coins,
    'taxPaidThroughDay', tax_paid_through_day)) into v_upkeep
  from public.town_household_upkeep where town_id = p_town_id;
  v_state := pigcity_private.jsonb_set_path(v_state, '{households,upkeep}', coalesce(v_upkeep, '[]'::jsonb), true);
  if v_building ->> 'type' in ('hutch', 'beachhome') then
    v_home_id := p_property_tracking_id::text;
    v_state := pg_catalog.jsonb_set(v_state, array['pigs', v_pig_index::text, 'homeId'], pg_catalog.to_jsonb(v_home_id), true);
  else
    v_state := v_state #- array['pigs', v_pig_index::text, 'homeId'];
  end if;
  v_result_version := public.save_town(
    p_town_id, p_expected_version, v_state, v_town.name,
    v_town.pig_count, v_town.building_count, v_town.coins,
    v_town.device, 'autosave'::public.save_reason
  );
  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id,
    'operation_id', p_operation_id,
    'pig_tracking_id', p_pig_tracking_id,
    'property_tracking_id', p_property_tracking_id,
    'role', p_role,
    'expected_version', p_expected_version,
    'result_version', v_result_version,
    'replayed', false,
    'home_id', v_home_id,
    'assignment', (select item from pg_catalog.jsonb_array_elements(v_assessments) as items(item) where item ->> 'pigTrackingId' = p_pig_tracking_id::text),
    'household_upkeep', (select item from pg_catalog.jsonb_array_elements(v_upkeep) as items(item) where item ->> 'propertyTrackingId' = p_property_tracking_id::text)
  );
  insert into public.town_household_operations (
    town_id, operation_id, actor_id, kind, pig_tracking_id,
    property_tracking_id, expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, 'assignment', p_pig_tracking_id,
    p_property_tracking_id, p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;

create or replace function public.complete_town_household_chore(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_chore_id uuid,
  p_pig_tracking_id uuid,
  p_property_tracking_id uuid,
  p_chore_key text,
  p_game_day integer,
  p_completed_at timestamptz default clock_timestamp()
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_household_operations%rowtype;
  v_chore public.town_household_chores%rowtype;
  v_state jsonb;
  v_result_version integer;
  v_receipt jsonb;
  v_chores jsonb;
  v_upkeep jsonb;
  v_pig_index integer;
  v_pig_joy numeric;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to complete chores'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_chore_id is null or p_pig_tracking_id is null
    or p_property_tracking_id is null or p_chore_key is null
    or length(p_chore_key) not between 1 and 40 or p_game_day is null or p_game_day < 1
  then
    raise exception 'invalid_household_chore: request fields are invalid';
  end if;

  select * into v_town from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior from public.town_household_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.kind <> 'chore_completion'
      or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.property_tracking_id is distinct from p_property_tracking_id
      or v_prior.receipt ->> 'chore_id' is distinct from p_chore_id::text
      or (v_prior.receipt ? 'chore' and (
        v_prior.receipt #>> '{chore,choreKey}' is distinct from p_chore_key
        or v_prior.receipt #>> '{chore,gameDay}' is distinct from p_game_day::text))
      or v_prior.expected_version <> p_expected_version
    then
      raise exception 'idempotency_conflict: operation ID was used with a different chore';
    end if;
    return v_prior.receipt || jsonb_build_object('replayed', true);
  end if;

  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;
  if not exists (
    select 1 from public.town_household_assignments
    where town_id = p_town_id
      and pig_tracking_id = p_pig_tracking_id
      and property_tracking_id = p_property_tracking_id
  ) then raise exception 'invalid_assignment: pig is not assigned to this property'; end if;

  select * into v_chore from public.town_household_chores
  where town_id = p_town_id and chore_id = p_chore_id;
  if found then
    if v_chore.pig_tracking_id is distinct from p_pig_tracking_id
      or v_chore.property_tracking_id is distinct from p_property_tracking_id
      or v_chore.chore_key is distinct from p_chore_key
      or v_chore.game_day <> p_game_day
    then
      raise exception 'idempotency_conflict: chore ID was used with a different chore';
    end if;
  else
    if exists (select 1 from public.town_household_chores
      where town_id = p_town_id and pig_tracking_id = p_pig_tracking_id
        and property_tracking_id = p_property_tracking_id and game_day = p_game_day) then
      raise exception 'invalid_household_chore: a chore already exists for this occupant and day';
    end if;
    insert into public.town_household_chores (
      town_id, chore_id, pig_tracking_id, property_tracking_id,
      chore_key, game_day, completed, completed_at
    ) values (
      p_town_id, p_chore_id, p_pig_tracking_id, p_property_tracking_id,
      p_chore_key, p_game_day, true, coalesce(p_completed_at, clock_timestamp())
    );
  end if;
  if v_chore.completed then
    v_receipt := pg_catalog.jsonb_build_object(
      'town_id', p_town_id, 'operation_id', p_operation_id,
      'chore_id', p_chore_id, 'pig_tracking_id', p_pig_tracking_id,
      'property_tracking_id', p_property_tracking_id,
      'expected_version', p_expected_version,
      'result_version', v_town.version, 'replayed', true
    );
    insert into public.town_household_operations (
      town_id, operation_id, actor_id, kind, pig_tracking_id,
      property_tracking_id, expected_version, result_version, receipt
    ) values (
      p_town_id, p_operation_id, v_actor, 'chore_completion', p_pig_tracking_id,
      p_property_tracking_id, p_expected_version, v_town.version,
      v_receipt
    );
    return v_receipt;
  end if;

  update public.town_household_chores set
    completed = true,
    completed_at = coalesce(p_completed_at, clock_timestamp())
  where town_id = p_town_id and chore_id = p_chore_id;

  insert into public.town_household_upkeep (town_id, property_tracking_id)
  values (p_town_id, p_property_tracking_id)
  on conflict (town_id, property_tracking_id) do nothing;
  update public.town_household_upkeep set
    cleanliness = least(100, cleanliness + 18),
    maintenance = least(100, maintenance + 4),
    updated_at = clock_timestamp()
  where town_id = p_town_id and property_tracking_id = p_property_tracking_id;

  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'choreId', chore_id,
    'pigTrackingId', pig_tracking_id,
    'propertyTrackingId', property_tracking_id,
    'choreKey', chore_key,
    'gameDay', game_day,
    'completed', completed,
    'completedAt', completed_at
  )) into v_chores
  from public.town_household_chores
  where town_id = p_town_id
    and (chore_id = p_chore_id or exists (
      select 1 from pg_catalog.jsonb_array_elements(coalesce(v_town.state #> '{households,chores}', '[]'::jsonb)) as items(item)
      where item ->> 'choreId' = chore_id::text));

  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'propertyTrackingId', property_tracking_id,
    'cleanliness', cleanliness,
    'maintenance', maintenance,
    'taxOwedCoins', tax_owed_coins,
    'taxPaidThroughDay', tax_paid_through_day
  )) into v_upkeep
  from public.town_household_upkeep
  where town_id = p_town_id;

  v_state := pigcity_private.jsonb_set_path(v_town.state, '{households,chores}', coalesce(v_chores, '[]'::jsonb), true);
  v_state := pigcity_private.jsonb_set_path(v_state, '{households,upkeep}', coalesce(v_upkeep, '[]'::jsonb), true);
  -- Joy is a checkpoint effect of a successfully completed chore. Preserve older
  -- resident shapes that have no numeric joy field.
  select (ordinality - 1)::integer, least(100, (item ->> 'joy')::numeric + 6)
    into v_pig_index, v_pig_joy
  from pg_catalog.jsonb_array_elements(v_state -> 'pigs') with ordinality as items(item, ordinality)
  where item ->> 'trackingId' = p_pig_tracking_id::text
    and pg_catalog.jsonb_typeof(item -> 'joy') = 'number';
  if v_pig_index is not null then
    v_state := pg_catalog.jsonb_set(v_state, array['pigs', v_pig_index::text, 'joy'], pg_catalog.to_jsonb(v_pig_joy), false);
  end if;
  v_result_version := public.save_town(
    p_town_id, p_expected_version, v_state, v_town.name,
    v_town.pig_count, v_town.building_count, v_town.coins,
    v_town.device, 'autosave'::public.save_reason
  );
  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id, 'operation_id', p_operation_id,
    'chore_id', p_chore_id, 'pig_tracking_id', p_pig_tracking_id,
    'property_tracking_id', p_property_tracking_id,
    'expected_version', p_expected_version,
    'result_version', v_result_version, 'replayed', false,
    'chore', (select item from pg_catalog.jsonb_array_elements(v_chores) as items(item)
      where item ->> 'choreId' = p_chore_id::text),
    'household_upkeep', (select item from pg_catalog.jsonb_array_elements(v_upkeep) as items(item)
      where item ->> 'propertyTrackingId' = p_property_tracking_id::text),
    'pig_joy_after', v_pig_joy
  );
  insert into public.town_household_operations (
    town_id, operation_id, actor_id, kind, pig_tracking_id,
    property_tracking_id, expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, 'chore_completion', p_pig_tracking_id,
    p_property_tracking_id, p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;

create or replace function public.pay_town_property_tax(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_assessment_id uuid,
  p_property_tracking_id uuid,
  p_game_day integer,
  p_simulation_time numeric default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_household_operations%rowtype;
  v_assessment public.town_property_tax_assessments%rowtype;
  v_upkeep public.town_household_upkeep%rowtype;
  v_coins numeric;
  v_amount numeric;
  v_state jsonb;
  v_result_version integer;
  v_transaction_id uuid := gen_random_uuid();
  v_receipt jsonb;
  v_assessments jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to pay property tax'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_assessment_id is null
    or p_property_tracking_id is null or p_game_day is null or p_game_day < 1
    or (p_simulation_time is not null
      and (p_simulation_time < 0 or p_simulation_time >= 1000000000000000))
  then
    raise exception 'invalid_property_tax: request fields are invalid';
  end if;

  select * into v_town from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior from public.town_household_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.kind <> 'tax_payment'
      or v_prior.property_tracking_id is distinct from p_property_tracking_id
      or v_prior.receipt ->> 'assessment_id' is distinct from p_assessment_id::text
      or (v_prior.receipt ? 'assessment' and v_prior.receipt #>> '{assessment,gameDay}' is distinct from p_game_day::text)
      or v_prior.expected_version <> p_expected_version
    then
      raise exception 'idempotency_conflict: operation ID was used with a different property tax';
    end if;
    return v_prior.receipt || jsonb_build_object('replayed', true);
  end if;
  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;

  select * into v_assessment from public.town_property_tax_assessments
  where town_id = p_town_id and assessment_id = p_assessment_id;
  if not found then
    raise exception 'invalid_assessment: property tax assessment was not found';
  end if;
  if v_assessment.property_tracking_id is distinct from p_property_tracking_id
    or v_assessment.game_day <> p_game_day
  then
    raise exception 'idempotency_conflict: assessment ID was used with a different property tax';
  end if;
  if not exists (select 1 from pg_catalog.jsonb_array_elements(
    coalesce(v_town.state #> '{households,taxes}', '[]'::jsonb)) as items(item)
    where item ->> 'assessmentId' = p_assessment_id::text) then
    raise exception 'invalid_assessment: tax is absent from the active checkpoint';
  end if;
  if v_assessment.status = 'paid' then
    v_receipt := pg_catalog.jsonb_build_object(
      'town_id', p_town_id, 'operation_id', p_operation_id,
      'assessment_id', p_assessment_id,
      'property_tracking_id', p_property_tracking_id,
      'amount', v_assessment.amount_coins,
      'expected_version', p_expected_version,
      'result_version', v_town.version, 'replayed', true
    );
    insert into public.town_household_operations (
      town_id, operation_id, actor_id, kind, property_tracking_id,
      expected_version, result_version, receipt
    ) values (
      p_town_id, p_operation_id, v_actor, 'tax_payment', p_property_tracking_id,
      p_expected_version, v_town.version, v_receipt
    );
    return v_receipt;
  end if;

  if v_assessment.status <> 'owed' then raise exception 'invalid_assessment: tax is not owed'; end if;
  v_amount := v_assessment.amount_coins;
  if v_amount <= 0 then raise exception 'invalid_assessment: tax amount must be positive'; end if;

  select quantity into v_coins
  from public.town_resource_balances
  where town_id = p_town_id and resource = 'coins';
  if not found then
    if jsonb_typeof(v_town.state -> 'coins') = 'number'
      then v_coins := (v_town.state ->> 'coins')::numeric;
    else raise exception 'balance_unavailable: valid town coins are required';
  end if;
  end if;
  if v_coins < v_amount then raise exception 'insufficient_funds: not enough town coins'; end if;

  select * into v_upkeep from public.town_household_upkeep
  where town_id = p_town_id and property_tracking_id = p_property_tracking_id;
  if not found then
    insert into public.town_household_upkeep (town_id, property_tracking_id)
    values (p_town_id, p_property_tracking_id)
    returning * into v_upkeep;
  end if;

  update public.town_property_tax_assessments set
    status = 'paid',
    paid_at = clock_timestamp()
  where town_id = p_town_id
    and assessment_id = p_assessment_id
    and property_tracking_id = p_property_tracking_id
    and status = 'owed';

  update public.town_household_upkeep set
    -- Outstanding tax is derived from active, observed unpaid assessments.
    -- Do not carry forward a previously duplicated daily accrual.
    tax_owed_coins = (select coalesce(sum(a.amount_coins), 0)
      from public.town_property_tax_assessments a
      where a.town_id = p_town_id and a.property_tracking_id = p_property_tracking_id
        and a.status = 'owed' and exists (
          select 1 from pg_catalog.jsonb_array_elements(v_town.state #> '{households,taxes}') as items(item)
          where item ->> 'assessmentId' = a.assessment_id::text)),
    tax_paid_through_day = greatest(tax_paid_through_day, p_game_day),
    updated_at = clock_timestamp()
  where town_id = p_town_id and property_tracking_id = p_property_tracking_id;

  v_state := pigcity_private.jsonb_set_path(v_town.state, '{coins}', pg_catalog.to_jsonb(v_coins - v_amount), true);
  v_state := pigcity_private.jsonb_set_path(v_state, '{households,upkeep}',
    (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'propertyTrackingId', property_tracking_id,
        'cleanliness', cleanliness,
        'maintenance', maintenance,
        'taxOwedCoins', tax_owed_coins,
        'taxPaidThroughDay', tax_paid_through_day
      ))
      from public.town_household_upkeep
      where town_id = p_town_id
    ),
    true
  );
  v_state := pigcity_private.jsonb_set_path(v_state, '{households,taxes}',
    (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'assessmentId', assessment_id,
        'propertyTrackingId', property_tracking_id,
        'gameDay', game_day,
        'amountCoins', amount_coins,
        'status', status,
        'paidAt', paid_at
      ))
      from public.town_property_tax_assessments
      where town_id = p_town_id and exists (
        select 1 from pg_catalog.jsonb_array_elements(v_town.state #> '{households,taxes}') as items(item)
        where item ->> 'assessmentId' = assessment_id::text)
    ),
    true
  );

  v_result_version := public.save_town(
    p_town_id, p_expected_version, v_state, v_town.name,
    v_town.pig_count, v_town.building_count,
    pg_catalog.floor(v_coins - v_amount)::integer,
    v_town.device, 'autosave'::public.save_reason
  );

  insert into public.town_ledger_transactions (
    town_id, transaction_id, operation_id, actor_id, kind,
    amount, ruleset_version, expected_version, result_version,
    simulation_time, occurred_at, recorded_at, receipt
  ) values (
    p_town_id, v_transaction_id, p_operation_id, v_actor, 'property_tax_payment',
    v_amount, 1, p_expected_version, v_result_version,
    p_simulation_time, clock_timestamp(), clock_timestamp(),
    pg_catalog.jsonb_build_object(
      'town_id', p_town_id, 'operation_id', p_operation_id,
      'assessment_id', p_assessment_id,
      'property_tracking_id', p_property_tracking_id,
      'amount', v_amount, 'expected_version', p_expected_version,
      'result_version', v_result_version, 'replayed', false
    )
  );
  insert into public.town_ledger_entries (town_id, transaction_id, line_number, account_code, amount)
  values
    (p_town_id, v_transaction_id, 1, 'town_wallet', -v_amount),
    (p_town_id, v_transaction_id, 2, 'property_tax_revenue', v_amount);

  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id, 'transaction_id', v_transaction_id,
    'operation_id', p_operation_id, 'assessment_id', p_assessment_id,
    'property_tracking_id', p_property_tracking_id,
    'amount', v_amount, 'coins_after', v_coins - v_amount,
    'expected_version', p_expected_version,
    'result_version', v_result_version, 'replayed', false,
    'assessment', (select item from pg_catalog.jsonb_array_elements(v_state #> '{households,taxes}') as items(item)
      where item ->> 'assessmentId' = p_assessment_id::text),
    'household_upkeep', (select item from pg_catalog.jsonb_array_elements(v_state #> '{households,upkeep}') as items(item)
      where item ->> 'propertyTrackingId' = p_property_tracking_id::text)
  );
  insert into public.town_household_operations (
    town_id, operation_id, actor_id, kind, property_tracking_id,
    expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, 'tax_payment', p_property_tracking_id,
    p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;


-- Existing public snapshots may contain resident wallet operation histories.
-- Redact the returned copy, while preserving public resident profiles.
create or replace function public.get_shared_city(p_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_name text;
  v_state jsonb;
  v_created_at timestamptz;
  v_path text[];
  v_private_key text;
  v_items jsonb;
  v_redacted jsonb;
begin
  select s.name, s.state, s.created_at into v_name, v_state, v_created_at
  from public.city_shares s where s.id = p_id;
  if not found then return null; end if;

  if jsonb_typeof(v_state) = 'object' then
    v_state := v_state - 'postV1' - 'storeV1';
    if jsonb_typeof(v_state -> 'pigLife') = 'object' then
      v_state := jsonb_set(v_state, '{pigLife}', (v_state -> 'pigLife') - 'wallets', false);
    elsif v_state ? 'pigLife' and jsonb_typeof(v_state -> 'pigLife') <> 'null' then
      v_state := jsonb_set(v_state, '{pigLife}', 'null'::jsonb, false);
    end if;
    if jsonb_typeof(v_state -> 'park') not in ('object', 'null') then
      v_state := jsonb_set(v_state, '{park}', 'null'::jsonb, false);
    end if;
    for v_path, v_private_key in
      select * from (values
        (array['pigs'], 'mailRun'),
        (array['buildings'], 'post'),
        (array['city'], 'post'),
        (array['park', 'rides'], 'post')
      ) as paths(path, private_key)
    loop
      v_items := v_state #> v_path;
      if jsonb_typeof(v_items) = 'array' then
        select coalesce(jsonb_agg(
          case jsonb_typeof(item)
            when 'object' then item - v_private_key
            when 'array' then 'null'::jsonb
            else item
          end order by position), '[]'::jsonb)
        into v_redacted
        from jsonb_array_elements(v_items) with ordinality as entries(item, position);
        v_state := jsonb_set(v_state, v_path, v_redacted, false);
      elsif jsonb_typeof(v_items) <> 'null' then
        -- An object or scalar where a list belongs cannot represent a valid town collection.
        v_state := jsonb_set(v_state, v_path, 'null'::jsonb, false);
      end if;
    end loop;
  else
    -- A valid share is an object. An arbitrary JSON array could contain a private mail block.
    v_state := 'null'::jsonb;
  end if;

  return jsonb_build_object('name', v_name, 'state', v_state, 'created_at', v_created_at);
end;
$$;

revoke all on function public.get_shared_city(uuid) from public, anon, authenticated;
grant execute on function public.get_shared_city(uuid) to anon, authenticated;
comment on function public.get_shared_city(uuid) is 'Public lookup of one UUID-addressed read-only city snapshot, with owner-private mail, office state, store inventory and private wallet operation history removed from the returned copy.';

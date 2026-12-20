-- Household and store write repairs.
--
-- 1. Ledger shape check. 20261220061400_household_authority dropped
--    "town_ledger_transactions_check" expecting the original kind/shape check.
--    PostgreSQL had auto-named the two-column result_version > expected_version
--    check "town_ledger_transactions_check" and the table shape check
--    "town_ledger_transactions_check1". The version-order check was removed and
--    the old shape check kept rejecting property_tax_payment and store_purchase
--    rows. This migration finds shape checks by definition, not by name,
--    replaces them with one named check covering every allowed kind and restores
--    the version-order check under an explicit name.
--
-- 2. Checkpoints saved before the household and store releases have no
--    "households", "storeV1" or nested shop/pig objects. jsonb_set(..., true)
--    only creates the last key of a path, so the RPCs wrote their tables but
--    left the checkpoint unchanged, and the next checkpoint projection removed
--    the new household rows. pigcity_private.jsonb_set_path creates missing
--    intermediate objects. The four RPC bodies below are the checked-in bodies
--    from 20261220061400 and 20261220062000 with only their jsonb_set calls
--    switched to the helper. Grants are unchanged by create or replace.
--
-- No rows are backfilled, rewritten or deleted.

do $repair$
declare
  v_constraint record;
begin
  for v_constraint in
    select c.conname
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.town_ledger_transactions'::regclass
      and c.contype = 'c'
      and pg_catalog.pg_get_constraintdef(c.oid) like '%product_code IS NOT NULL%'
      and pg_catalog.pg_get_constraintdef(c.oid) like '%checkpoint_restore_adjustment%'
  loop
    execute pg_catalog.format(
      'alter table public.town_ledger_transactions drop constraint %I',
      v_constraint.conname
    );
  end loop;

  if not exists (
    select 1
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.town_ledger_transactions'::regclass
      and c.contype = 'c'
      and pg_catalog.pg_get_constraintdef(c.oid) = 'CHECK ((result_version > expected_version))'
  ) then
    alter table public.town_ledger_transactions
      add constraint town_ledger_transactions_version_order_check
      check (result_version > expected_version);
  end if;
end;
$repair$;

alter table public.town_ledger_transactions
  add constraint town_ledger_transactions_shape_check
  check (
    (kind = 'market_purchase' and product_code is not null and resource is not null
      and quantity is not null and amount is not null and actor_id is not null)
    or
    (kind = 'checkpoint_restore_adjustment' and product_code is null
      and resource is null and quantity is null and amount is null)
    or
    (kind in ('property_tax_payment', 'store_purchase') and product_code is null
      and resource is null and quantity is null and amount is not null
      and actor_id is not null)
  );

-- jsonb_set with missing parents creates them as objects. Existing containers
-- (objects or arrays) are kept; a scalar in the path is a corrupt checkpoint
-- and is refused rather than overwritten. STRICT matches jsonb_set.
create function pigcity_private.jsonb_set_path(
  p_target jsonb,
  p_path text[],
  p_value jsonb,
  p_create_missing boolean default true
) returns jsonb
language plpgsql immutable strict set search_path = '' as $$
declare
  v_child jsonb;
begin
  if pg_catalog.cardinality(p_path) = 0 then return p_target; end if;
  if pg_catalog.jsonb_typeof(p_target) not in ('object', 'array') then
    raise exception 'invalid_save: checkpoint path is not an object';
  end if;
  if pg_catalog.cardinality(p_path) = 1 or not p_create_missing then
    return pg_catalog.jsonb_set(p_target, p_path, p_value, p_create_missing);
  end if;
  if pg_catalog.jsonb_typeof(p_target) = 'array' then
    if p_path[1] !~ '^-?[0-9]+$' then
      return pg_catalog.jsonb_set(p_target, p_path, p_value, p_create_missing);
    end if;
    v_child := p_target -> (p_path[1])::integer;
    if v_child is null then
      return pg_catalog.jsonb_set(p_target, p_path, p_value, p_create_missing);
    end if;
  else
    v_child := p_target -> p_path[1];
  end if;
  if v_child is null or pg_catalog.jsonb_typeof(v_child) = 'null' then
    v_child := '{}'::jsonb;
  end if;
  return pg_catalog.jsonb_set(
    p_target,
    p_path[1:1],
    pigcity_private.jsonb_set_path(v_child, p_path[2:], p_value, true),
    true
  );
end;
$$;

revoke all on function pigcity_private.jsonb_set_path(jsonb, text[], jsonb, boolean)
  from public, anon, authenticated;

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
  v_pigs jsonb;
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
    or p_role not in ('resident', 'owner')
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

  select b
  into v_building
  from (
    select value as b
    from jsonb_array_elements(
      case when jsonb_typeof(v_town.state -> 'buildings') = 'array'
        then v_town.state -> 'buildings' else '[]'::jsonb end
    )
  ) buildings
  where b ->> 'trackingId' = p_property_tracking_id::text
    and b ->> 'type' in ('hutch', 'beachhome', 'pigmansion', 'lexi-cottage')
  limit 1;
  if v_building is null then raise exception 'invalid_property: property is not a tracked home'; end if;

  if not exists (
    select 1
    from jsonb_array_elements(
      case when jsonb_typeof(v_town.state -> 'pigs') = 'array'
        then v_town.state -> 'pigs' else '[]'::jsonb end
    ) p
    where p ->> 'trackingId' = p_pig_tracking_id::text
  ) then raise exception 'invalid_resident: pig is not a tracked town resident'; end if;

  v_level := greatest(1, least(3,
    case when jsonb_typeof(v_building -> 'lvl') = 'number'
      then (v_building ->> 'lvl')::integer else 1 end));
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
    'replayed', false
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
  where town_id = p_town_id;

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
    'result_version', v_result_version, 'replayed', false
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
    and property_tracking_id = p_property_tracking_id
    and status = 'owed';

  update public.town_household_upkeep set
    tax_owed_coins = 0,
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
      where town_id = p_town_id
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
    'result_version', v_result_version, 'replayed', false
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

create or replace function public.purchase_town_store_product(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_pig_tracking_id uuid,
  p_shop_tracking_id uuid,
  p_sku text,
  p_simulation_time numeric default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_store_operations%rowtype;
  v_product pigcity_private.store_product_catalog%rowtype;
  v_shop jsonb;
  v_pig jsonb;
  v_profile_coins numeric;
  v_shop_stock integer;
  v_bag_quantity integer;
  v_result_version integer;
  v_transaction_id uuid := gen_random_uuid();
  v_account_code text;
  v_state jsonb;
  v_receipt jsonb;
  v_shop_type text;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to buy store products'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_pig_tracking_id is null
    or p_shop_tracking_id is null or p_sku is null
    or (p_simulation_time is not null
      and (p_simulation_time < 0 or p_simulation_time >= 1000000000000000))
  then
    raise exception 'invalid_store_purchase: request fields are invalid';
  end if;

  select * into v_town from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior from public.town_store_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.shop_tracking_id is distinct from p_shop_tracking_id
      or v_prior.sku is distinct from p_sku
      or v_prior.expected_version <> p_expected_version
    then
      raise exception 'idempotency_conflict: operation ID was used with a different purchase';
    end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed', true);
  end if;

  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;
  select * into v_product from pigcity_private.store_product_catalog
  where sku = p_sku and active;
  if not found then raise exception 'invalid_product: store product is unavailable'; end if;

  select value into v_shop
  from pg_catalog.jsonb_array_elements(
    case when pg_catalog.jsonb_typeof(v_town.state -> 'buildings') = 'array'
      then v_town.state -> 'buildings'
      else '[]'::jsonb end
  ) value
  where value ->> 'trackingId' = p_shop_tracking_id::text
  limit 1;
  if v_shop is null then raise exception 'invalid_shop: store is not a tracked building'; end if;
  v_shop_type := v_shop ->> 'type';
  if not v_shop_type = any(v_product.shop_types) then
    raise exception 'invalid_shop: product is not sold at this building';
  end if;

  select value into v_pig
  from pg_catalog.jsonb_array_elements(
    case when pg_catalog.jsonb_typeof(v_town.state -> 'pigs') = 'array'
      then v_town.state -> 'pigs'
      else '[]'::jsonb end
  ) value
  where value ->> 'trackingId' = p_pig_tracking_id::text
  limit 1;
  if v_pig is null then raise exception 'invalid_resident: pig is not tracked in this town'; end if;

  v_profile_coins := case
    when pg_catalog.jsonb_typeof(v_town.state -> 'pigLife' -> 'residents' ->
      (v_pig ->> 'id')) = 'object'
      then (
        v_town.state -> 'pigLife' -> 'residents' ->
        (v_pig ->> 'id') ->> 'coins'
      )::numeric
    else 0
  end;
  if v_profile_coins < v_product.price_coins then
    raise exception 'insufficient_funds: resident has not enough personal coins';
  end if;

  v_shop_stock := coalesce((
    v_town.state -> 'storeV1' -> 'shops' -> p_shop_tracking_id::text ->> p_sku
  )::integer, v_product.initial_stock);
  if v_shop_stock < 1 then raise exception 'sold_out: store has no product in stock'; end if;

  v_bag_quantity := coalesce((
    v_town.state -> 'storeV1' -> 'pigs' -> p_pig_tracking_id::text ->> p_sku
  )::integer, 0);

  v_state := pigcity_private.jsonb_set_path(
    v_town.state,
    array['storeV1','shops',p_shop_tracking_id::text,p_sku],
    pg_catalog.to_jsonb(v_shop_stock - 1),
    true
  );
  v_state := pigcity_private.jsonb_set_path(
    v_state,
    array['storeV1','pigs',p_pig_tracking_id::text,p_sku],
    pg_catalog.to_jsonb(v_bag_quantity + 1),
    true
  );
  v_state := pigcity_private.jsonb_set_path(
    v_state,
    array['pigLife','residents',(v_pig ->> 'id'),'coins'],
    pg_catalog.to_jsonb(v_profile_coins - v_product.price_coins),
    true
  );

  v_result_version := public.save_town(
    p_town_id, p_expected_version, v_state, v_town.name,
    v_town.pig_count, v_town.building_count, v_town.coins,
    v_town.device, 'autosave'::public.save_reason
  );

  v_account_code := 'resident_' || replace(p_pig_tracking_id::text, '-', '_');
  insert into pigcity_private.economy_account_definitions
    (account_code, owner_kind, currency_code, active, description)
  values (v_account_code, 'resident', 'coin', true,
          'Resident personal wallet for stable pig ' || p_pig_tracking_id::text)
  on conflict (account_code) do nothing;
  insert into public.town_accounts
    (town_id, account_code, owner_kind, owner_key, currency_code)
  values (p_town_id, v_account_code, 'resident', p_pig_tracking_id::text, 'coin')
  on conflict (town_id, account_code) do nothing;
  insert into pigcity_private.economy_account_definitions
    (account_code, owner_kind, currency_code, active, description)
  values ('store_revenue', 'system', 'coin', true, 'Revenue received by the product store')
  on conflict (account_code) do nothing;
  insert into public.town_accounts
    (town_id, account_code, owner_kind, owner_key, currency_code)
  values (p_town_id, 'store_revenue', 'system', 'store_revenue', 'coin')
  on conflict (town_id, account_code) do nothing;

  insert into public.town_store_inventory
    (town_id, shop_tracking_id, sku, quantity, capacity)
  values (p_town_id, p_shop_tracking_id, p_sku, v_shop_stock - 1, v_product.initial_stock)
  on conflict (town_id, shop_tracking_id, sku) do update set
    quantity = excluded.quantity, updated_at = clock_timestamp();
  insert into public.town_resident_inventory
    (town_id, pig_tracking_id, sku, quantity)
  values (p_town_id, p_pig_tracking_id, p_sku, v_bag_quantity + 1)
  on conflict (town_id, pig_tracking_id, sku) do update set
    quantity = excluded.quantity, updated_at = clock_timestamp();

  insert into public.town_ledger_transactions (
    town_id, transaction_id, operation_id, actor_id, kind,
    amount, ruleset_version, expected_version, result_version,
    simulation_time, occurred_at, recorded_at, receipt
  ) values (
    p_town_id, v_transaction_id, p_operation_id, v_actor, 'store_purchase',
    v_product.price_coins, 1, p_expected_version, v_result_version,
    p_simulation_time, clock_timestamp(), clock_timestamp(),
    pg_catalog.jsonb_build_object(
      'town_id', p_town_id, 'operation_id', p_operation_id,
      'pig_tracking_id', p_pig_tracking_id,
      'shop_tracking_id', p_shop_tracking_id, 'sku', p_sku,
      'amount', v_product.price_coins, 'quantity', 1,
      'result_version', v_result_version, 'replayed', false
    )
  );
  insert into public.town_ledger_entries
    (town_id, transaction_id, line_number, account_code, amount)
  values
    (p_town_id, v_transaction_id, 1, v_account_code, -v_product.price_coins),
    (p_town_id, v_transaction_id, 2, 'store_revenue', v_product.price_coins);

  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id, 'transaction_id', v_transaction_id,
    'operation_id', p_operation_id, 'pig_tracking_id', p_pig_tracking_id,
    'shop_tracking_id', p_shop_tracking_id, 'sku', p_sku,
    'quantity', 1, 'amount', v_product.price_coins,
    'shop_stock_after', v_shop_stock - 1,
    'bag_quantity_after', v_bag_quantity + 1,
    'expected_version', p_expected_version,
    'result_version', v_result_version, 'replayed', false
  );
  insert into public.town_store_operations (
    town_id, operation_id, actor_id, pig_tracking_id, shop_tracking_id,
    sku, quantity, amount_coins, expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, p_pig_tracking_id, p_shop_tracking_id,
    p_sku, 1, v_product.price_coins, p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;

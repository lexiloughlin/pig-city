-- Transactional household authority.
-- Existing town checkpoints stay restorable; new household RPCs update one checkpoint
-- atomically and append idempotent operations and tax ledger entries.

create table public.town_household_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('assignment', 'chore_completion', 'tax_payment')),
  pig_tracking_id uuid,
  property_tracking_id uuid not null,
  expected_version integer not null check (expected_version > 0),
  result_version integer,
  receipt jsonb not null check (jsonb_typeof(receipt) = 'object'),
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (town_id, operation_id),
  unique (town_id, operation_id)
);

create index town_household_operations_town_occurred
  on public.town_household_operations (town_id, occurred_at desc);

alter table public.town_household_operations enable row level security;
revoke all on public.town_household_operations from public, anon, authenticated;
grant select on public.town_household_operations to authenticated;

create policy town_household_operations_owner_read
  on public.town_household_operations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

alter table public.town_household_assignments
  add column if not exists moved_at timestamptz;
alter table public.town_household_assignments
  add constraint town_household_assignment_property_town
  check (property_tracking_id is not null);

insert into pigcity_private.economy_account_definitions
  (account_code, owner_kind, currency_code, active, description)
values ('property_tax_revenue', 'system', 'coin', true, 'Property tax revenue received by the town')
on conflict (account_code) do nothing;

insert into public.town_accounts (town_id, account_code, owner_kind, owner_key, currency_code)
select t.id, d.account_code, d.owner_kind, d.account_code, d.currency_code
from public.towns t
cross join pigcity_private.economy_account_definitions d
where d.account_code = 'property_tax_revenue' and d.active
on conflict (town_id, account_code) do nothing;

alter table public.town_ledger_transactions drop constraint if exists town_ledger_transactions_kind_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_kind_check
  check (kind in ('market_purchase', 'checkpoint_restore_adjustment', 'property_tax_payment'));

alter table public.town_ledger_entries drop constraint if exists town_ledger_entries_account_code_check;
alter table public.town_ledger_entries add constraint town_ledger_entries_account_code_check
  check (account_code in (
    'town_wallet',
    'market_supplier',
    'checkpoint_restore_adjustment',
    'property_tax_revenue'
  ));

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

  v_state := pg_catalog.jsonb_set(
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

revoke all on function public.assign_town_household(uuid, integer, uuid, uuid, uuid, text)
  from public, anon;
grant execute on function public.assign_town_household(uuid, integer, uuid, uuid, uuid, text)
  to authenticated;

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

  v_state := pg_catalog.jsonb_set(v_town.state, '{households,chores}', coalesce(v_chores, '[]'::jsonb), true);
  v_state := pg_catalog.jsonb_set(v_state, '{households,upkeep}', coalesce(v_upkeep, '[]'::jsonb), true);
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

revoke all on function public.complete_town_household_chore(
  uuid, integer, uuid, uuid, uuid, uuid, text, integer, timestamptz
) from public, anon;
grant execute on function public.complete_town_household_chore(
  uuid, integer, uuid, uuid, uuid, uuid, text, integer, timestamptz
) to authenticated;

alter table public.town_ledger_transactions drop constraint if exists town_ledger_transactions_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_household_check
  check (
    (kind = 'market_purchase' and product_code is not null and resource is not null
      and quantity is not null and amount is not null and actor_id is not null)
    or
    (kind = 'checkpoint_restore_adjustment' and product_code is null
      and resource is null and quantity is null and amount is null)
    or
    (kind = 'property_tax_payment' and product_code is null
      and resource is null and quantity is null and amount is not null and actor_id is not null)
  );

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

  v_state := pg_catalog.jsonb_set(v_town.state, '{coins}', pg_catalog.to_jsonb(v_coins - v_amount), true);
  v_state := pg_catalog.jsonb_set(v_state, '{households,upkeep}',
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
  v_state := pg_catalog.jsonb_set(v_state, '{households,taxes}',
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

revoke all on function public.pay_town_property_tax(
  uuid, integer, uuid, uuid, uuid, integer, numeric
) from public, anon;
grant execute on function public.pay_town_property_tax(
  uuid, integer, uuid, uuid, uuid, integer, numeric
) to authenticated;

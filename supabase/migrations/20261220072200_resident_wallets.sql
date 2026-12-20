-- Durable resident personal wallets.
-- Existing Pig Life coin values are opening balances only.
-- New wages and rewards use idempotent operations and balanced ledger postings.

create table public.town_resident_wallets (
  town_id uuid not null references public.towns(id) on delete cascade,
  pig_tracking_id uuid not null,
  opening_balance_coins numeric not null default 0 check (opening_balance_coins >= 0),
  balance_coins numeric not null default 0 check (balance_coins >= 0),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (town_id, pig_tracking_id)
);

create table public.town_resident_wallet_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  pig_tracking_id uuid not null,
  kind text not null check (kind in ('wage', 'reward')),
  amount_coins numeric not null check (amount_coins > 0),
  expected_version integer not null check (expected_version > 0),
  result_version integer,
  receipt jsonb not null check (pg_catalog.jsonb_typeof(receipt) = 'object'),
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (town_id, operation_id)
);

create index town_resident_wallet_operations_pig
  on public.town_resident_wallet_operations (town_id, pig_tracking_id, occurred_at desc);

alter table public.town_resident_wallets enable row level security;
alter table public.town_resident_wallet_operations enable row level security;
revoke all on public.town_resident_wallets, public.town_resident_wallet_operations
  from public, anon, authenticated;
grant select on public.town_resident_wallets, public.town_resident_wallet_operations
  to authenticated;

create policy town_resident_wallets_owner_read
  on public.town_resident_wallets for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_resident_wallet_operations_owner_read
  on public.town_resident_wallet_operations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

insert into pigcity_private.economy_account_definitions
  (account_code, owner_kind, currency_code, active, description)
values ('coin_issuance', 'system', 'coin', true, 'Issuance account for verified resident rewards')
on conflict (account_code) do nothing;

alter table public.town_ledger_transactions drop constraint if exists town_ledger_transactions_kind_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_kind_check
  check (kind in (
    'market_purchase',
    'checkpoint_restore_adjustment',
    'property_tax_payment',
    'store_purchase',
    'resident_wage',
    'resident_reward'
  ));

alter table public.town_ledger_entries drop constraint if exists town_ledger_entries_account_code_check;
alter table public.town_ledger_entries add constraint town_ledger_entries_account_code_check
  check (
    account_code in (
      'town_wallet',
      'market_supplier',
      'checkpoint_restore_adjustment',
      'property_tax_revenue',
      'store_revenue',
      'coin_issuance'
    )
    or account_code ~ '^resident_[0-9a-f_]{32,36}$'
  );

do $wallet_ledger_repair$
declare
  v_constraint record;
begin
  for v_constraint in
    select c.conname
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.town_ledger_transactions'::regclass
      and c.contype = 'c'
      and pg_catalog.pg_get_constraintdef(c.oid) like '%checkpoint_restore_adjustment%'
      and pg_catalog.pg_get_constraintdef(c.oid) like '%product_code%'
  loop
    execute pg_catalog.format(
      'alter table public.town_ledger_transactions drop constraint %I',
      v_constraint.conname
    );
  end loop;

  if not exists (
    select 1 from pg_catalog.pg_constraint c
    where c.conrelid = 'public.town_ledger_transactions'::regclass
      and c.contype = 'c'
      and c.conname = 'town_ledger_transactions_version_order_check'
  ) then
    alter table public.town_ledger_transactions
      add constraint town_ledger_transactions_version_order_check
      check (result_version > expected_version);
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint c
    where c.conrelid = 'public.town_ledger_transactions'::regclass
      and c.contype = 'c'
      and c.conname = 'town_ledger_transactions_shape_check'
  ) then
    alter table public.town_ledger_transactions
      add constraint town_ledger_transactions_shape_check
      check (
        (kind = 'market_purchase' and product_code is not null and resource is not null
          and quantity is not null and amount is not null and actor_id is not null)
        or
        (kind = 'checkpoint_restore_adjustment' and product_code is null
          and resource is null and quantity is null and amount is null)
        or
        (kind in ('property_tax_payment', 'store_purchase', 'resident_wage', 'resident_reward')
          and product_code is null and resource is null
          and quantity is null and amount is not null and actor_id is not null)
      );
  end if;
end;
$wallet_ledger_repair$;

create function pigcity_private.resident_wallet_jsonb_set(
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
  if pg_catalog.cardinality(p_path) = 1 then
    return pg_catalog.jsonb_set(p_target, p_path, p_value, p_create_missing);
  end if;
  if pg_catalog.jsonb_typeof(p_target) = 'object' then
    v_child := p_target -> p_path[1];
  else
    if p_path[1] !~ '^-?[0-9]+$' then
      return pg_catalog.jsonb_set(p_target, p_path, p_value, p_create_missing);
    end if;
    v_child := p_target -> (p_path[1])::integer;
  end if;
  if v_child is null or pg_catalog.jsonb_typeof(v_child) = 'null' then
    v_child := '{}'::jsonb;
  end if;
  if pg_catalog.jsonb_typeof(v_child) not in ('object', 'array') then
    raise exception 'invalid_save: checkpoint path is not an object';
  end if;
  return pg_catalog.jsonb_set(
    p_target,
    p_path[1:1],
    pigcity_private.resident_wallet_jsonb_set(v_child, p_path[2:], p_value, true),
    true
  );
end;
$$;

revoke all on function pigcity_private.resident_wallet_jsonb_set(jsonb, text[], jsonb, boolean)
  from public, anon, authenticated;

create or replace function public.grant_town_resident_wallet(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_pig_tracking_id uuid,
  p_amount_coins integer,
  p_kind text,
  p_simulation_time numeric default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_resident_wallet_operations%rowtype;
  v_pig jsonb;
  v_profile jsonb;
  v_current numeric;
  v_after numeric;
  v_wallet public.town_resident_wallets%rowtype;
  v_transaction_id uuid := gen_random_uuid();
  v_account_code text;
  v_state jsonb;
  v_result_version integer;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to grant resident wallet funds'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_pig_tracking_id is null
    or p_amount_coins is null or p_amount_coins < 1 or p_amount_coins > 1000000
    or p_kind not in ('wage', 'reward')
    or (p_simulation_time is not null
      and (p_simulation_time < 0 or p_simulation_time >= 1000000000000000))
  then
    raise exception 'invalid_resident_wallet_grant: request fields are invalid';
  end if;

  select * into v_town from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior from public.town_resident_wallet_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.kind is distinct from p_kind
      or v_prior.amount_coins is distinct from p_amount_coins
      or v_prior.expected_version <> p_expected_version
    then
      raise exception 'idempotency_conflict: operation ID was used with a different wallet grant';
    end if;
    return v_prior.receipt || jsonb_build_object('replayed', true);
  end if;

  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;
  select value into v_pig
  from pg_catalog.jsonb_array_elements(
    case when pg_catalog.jsonb_typeof(v_town.state -> 'pigs') = 'array'
      then v_town.state -> 'pigs' else '[]'::jsonb end
  ) value
  where value ->> 'trackingId' = p_pig_tracking_id::text
  limit 1;
  if v_pig is null then raise exception 'invalid_resident: pig is not tracked in this town'; end if;

  v_profile := v_town.state -> 'pigLife' -> 'residents' -> (v_pig ->> 'id');
  v_current := case
    when pg_catalog.jsonb_typeof(v_profile) = 'object'
      and pg_catalog.jsonb_typeof(v_profile -> 'coins') = 'number'
      then (v_profile ->> 'coins')::numeric
    else 0
  end;
  v_after := v_current + p_amount_coins;

  insert into public.town_resident_wallets (
    town_id, pig_tracking_id, opening_balance_coins, balance_coins
  ) values (
    p_town_id, p_pig_tracking_id, v_current, v_after
  )
  on conflict (town_id, pig_tracking_id) do update set
    balance_coins = public.town_resident_wallets.balance_coins + p_amount_coins,
    updated_at = clock_timestamp()
  returning * into v_wallet;

  v_after := v_wallet.balance_coins;
  v_state := pigcity_private.resident_wallet_jsonb_set(
    v_town.state,
    array['pigLife','residents',(v_pig ->> 'id'),'coins'],
    pg_catalog.to_jsonb(v_after),
    true
  );
  v_result_version := public.save_town(
    p_town_id, p_expected_version, v_state, v_town.name,
    v_town.pig_count, v_town.building_count, v_town.coins,
    v_town.device, 'autosave'::public.save_reason
  );

  v_account_code := 'resident_' || replace(p_pig_tracking_id::text, '-', '_');
  insert into public.town_accounts
    (town_id, account_code, owner_kind, owner_key, currency_code)
  values (p_town_id, v_account_code, 'resident', p_pig_tracking_id::text, 'coin')
  on conflict (town_id, account_code) do nothing;
  insert into public.town_accounts
    (town_id, account_code, owner_kind, owner_key, currency_code)
  values (p_town_id, 'coin_issuance', 'system', 'coin_issuance', 'coin')
  on conflict (town_id, account_code) do nothing;

  v_transaction_id := gen_random_uuid();
  insert into public.town_ledger_transactions (
    town_id, transaction_id, operation_id, actor_id, kind,
    amount, ruleset_version, expected_version, result_version,
    simulation_time, occurred_at, recorded_at, receipt
  ) values (
    p_town_id, v_transaction_id, p_operation_id, v_actor,
    case when p_kind = 'wage' then 'resident_wage' else 'resident_reward' end,
    p_amount_coins, 1, p_expected_version, v_result_version,
    p_simulation_time, clock_timestamp(), clock_timestamp(),
    pg_catalog.jsonb_build_object(
      'town_id', p_town_id, 'operation_id', p_operation_id,
      'pig_tracking_id', p_pig_tracking_id, 'kind', p_kind,
      'amount', p_amount_coins, 'balance_after', v_after,
      'result_version', v_result_version, 'replayed', false
    )
  );
  if p_kind = 'wage' then
    insert into public.town_ledger_entries
      (town_id, transaction_id, line_number, account_code, amount)
    values
      (p_town_id, v_transaction_id, 1, 'town_wallet', -p_amount_coins),
      (p_town_id, v_transaction_id, 2, v_account_code, p_amount_coins);
  else
    insert into public.town_ledger_entries
      (town_id, transaction_id, line_number, account_code, amount)
    values
      (p_town_id, v_transaction_id, 1, 'coin_issuance', -p_amount_coins),
      (p_town_id, v_transaction_id, 2, v_account_code, p_amount_coins);
  end if;

  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id, 'transaction_id', v_transaction_id,
    'operation_id', p_operation_id, 'pig_tracking_id', p_pig_tracking_id,
    'kind', p_kind, 'amount', p_amount_coins, 'balance_after', v_after,
    'expected_version', p_expected_version,
    'result_version', v_result_version, 'replayed', false
  );
  insert into public.town_resident_wallet_operations (
    town_id, operation_id, actor_id, pig_tracking_id, kind,
    amount_coins, expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, p_pig_tracking_id, p_kind,
    p_amount_coins, p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;

revoke all on function public.grant_town_resident_wallet(
  uuid, integer, uuid, uuid, integer, text, numeric
) from public, anon;
grant execute on function public.grant_town_resident_wallet(
  uuid, integer, uuid, uuid, integer, text, numeric
) to authenticated;

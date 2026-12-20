-- Atomic resident spending for future shops and businesses.
-- Store purchase already uses a dedicated RPC; this contract supplies the
-- shared resident debit/merchant credit primitive for new venues and goods.

create table public.town_resident_spend_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  pig_tracking_id uuid not null,
  recipient_account_code text not null,
  item_sku text not null check (length(item_sku) between 1 and 160),
  quantity integer not null check (quantity > 0),
  amount_coins integer not null check (amount_coins > 0),
  expected_version integer not null check (expected_version > 0),
  result_version integer,
  receipt jsonb not null check (pg_catalog.jsonb_typeof(receipt) = 'object'),
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (town_id, operation_id)
);

create index town_resident_spend_operations_pig
  on public.town_resident_spend_operations (town_id, pig_tracking_id, occurred_at desc);

alter table public.town_resident_spend_operations enable row level security;
revoke all on public.town_resident_spend_operations
  from public, anon, authenticated;
grant select on public.town_resident_spend_operations
  to authenticated;

create policy town_resident_spend_operations_owner_read
  on public.town_resident_spend_operations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

alter table public.town_ledger_transactions drop constraint if exists town_ledger_transactions_kind_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_kind_check
  check (kind in (
    'market_purchase',
    'checkpoint_restore_adjustment',
    'property_tax_payment',
    'store_purchase',
    'resident_wage',
    'resident_reward',
    'resident_purchase'
  ));

do $resident_spend_repair$
declare
  v_constraint record;
begin
  for v_constraint in
    select c.conname
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.town_ledger_transactions'::regclass
      and c.contype = 'c'
      and c.conname in (
        'town_ledger_transactions_shape_check',
        'town_ledger_transactions_household_check'
      )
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
        (kind in ('property_tax_payment', 'store_purchase', 'resident_wage',
                  'resident_reward', 'resident_purchase')
          and product_code is null and resource is null
          and quantity is null and amount is not null and actor_id is not null)
      );
  end if;
end;
$resident_spend_repair$;

create or replace function public.spend_town_resident_wallet(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_pig_tracking_id uuid,
  p_recipient_account_code text,
  p_item_sku text,
  p_quantity integer,
  p_amount_coins integer,
  p_simulation_time numeric default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_resident_spend_operations%rowtype;
  v_pig jsonb;
  v_profile jsonb;
  v_wallet public.town_resident_wallets%rowtype;
  v_recipient public.town_accounts%rowtype;
  v_account_code text;
  v_before numeric;
  v_after numeric;
  v_transaction_id uuid := gen_random_uuid();
  v_state jsonb;
  v_result_version integer;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to spend resident coins'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_pig_tracking_id is null
    or p_recipient_account_code is null or length(p_recipient_account_code) not between 1 and 64
    or p_item_sku is null or length(p_item_sku) not between 1 and 160
    or p_quantity is null or p_quantity < 1 or p_quantity > 100000
    or p_amount_coins is null or p_amount_coins < 1 or p_amount_coins > 1000000
    or (p_simulation_time is not null
      and (p_simulation_time < 0 or p_simulation_time >= 1000000000000000))
  then
    raise exception 'invalid_resident_purchase: request fields are invalid';
  end if;

  select * into v_town
  from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior
  from public.town_resident_spend_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.recipient_account_code is distinct from p_recipient_account_code
      or v_prior.item_sku is distinct from p_item_sku
      or v_prior.quantity <> p_quantity
      or v_prior.amount_coins <> p_amount_coins
      or v_prior.expected_version <> p_expected_version
    then
      raise exception 'idempotency_conflict: operation ID was used with a different resident purchase';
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

  select * into v_wallet
  from public.town_resident_wallets
  where town_id = p_town_id and pig_tracking_id = p_pig_tracking_id;
  if not found then
    v_profile := v_town.state -> 'pigLife' -> 'residents' -> (v_pig ->> 'id');
    v_before := case
      when pg_catalog.jsonb_typeof(v_profile) = 'object'
        and pg_catalog.jsonb_typeof(v_profile -> 'coins') = 'number'
        then (v_profile ->> 'coins')::numeric
      else 0
    end;
    insert into public.town_resident_wallets (
      town_id, pig_tracking_id, opening_balance_coins, balance_coins
    ) values (
      p_town_id, p_pig_tracking_id, v_before, v_before
    )
    returning * into v_wallet;
  end if;
  if v_wallet.balance_coins < p_amount_coins then
    raise exception 'insufficient_funds: resident has no enough personal coins';
  end if;

  select * into v_recipient
  from public.town_accounts
  where town_id = p_town_id
    and account_code = p_recipient_account_code
    and owner_kind in ('system', 'business');
  if not found then raise exception 'invalid_recipient: merchant account is unavailable'; end if;

  v_account_code := 'resident_' || replace(p_pig_tracking_id::text, '-', '_');
  insert into public.town_accounts (
    town_id, account_code, owner_kind, owner_key, currency_code
  ) values (
    p_town_id, v_account_code, 'resident', p_pig_tracking_id::text, 'coin'
  )
  on conflict (town_id, account_code) do nothing;

  v_after := v_wallet.balance_coins - p_amount_coins;
  update public.town_resident_wallets set
    balance_coins = v_after,
    updated_at = clock_timestamp()
  where town_id = p_town_id and pig_tracking_id = p_pig_tracking_id;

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

  insert into public.town_ledger_transactions (
    town_id, transaction_id, operation_id, actor_id, kind,
    amount, ruleset_version, expected_version, result_version,
    simulation_time, occurred_at, recorded_at, receipt
  ) values (
    p_town_id, v_transaction_id, p_operation_id, v_actor, 'resident_purchase',
    p_amount_coins, 1, p_expected_version, v_result_version,
    p_simulation_time, clock_timestamp(), clock_timestamp(),
    pg_catalog.jsonb_build_object(
      'town_id', p_town_id, 'operation_id', p_operation_id,
      'pig_tracking_id', p_pig_tracking_id,
      'recipient_account_code', p_recipient_account_code,
      'item_sku', p_item_sku, 'quantity', p_quantity,
      'amount', p_amount_coins, 'balance_after', v_after,
      'result_version', v_result_version, 'replayed', false
    )
  );
  insert into public.town_ledger_entries (
    town_id, transaction_id, line_number, account_code, amount
  ) values
    (p_town_id, v_transaction_id, 1, v_account_code, -p_amount_coins),
    (p_town_id, v_transaction_id, 2, p_recipient_account_code, p_amount_coins);

  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id, 'transaction_id', v_transaction_id,
    'operation_id', p_operation_id, 'pig_tracking_id', p_pig_tracking_id,
    'recipient_account_code', p_recipient_account_code,
    'item_sku', p_item_sku, 'quantity', p_quantity,
    'amount', p_amount_coins, 'balance_after', v_after,
    'expected_version', p_expected_version,
    'result_version', v_result_version, 'replayed', false
  );
  insert into public.town_resident_spend_operations (
    town_id, operation_id, actor_id, pig_tracking_id,
    recipient_account_code, item_sku, quantity, amount_coins,
    expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, p_pig_tracking_id,
    p_recipient_account_code, p_item_sku, p_quantity, p_amount_coins,
    p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;

revoke all on function public.spend_town_resident_wallet(
  uuid, integer, uuid, uuid, text, text, integer, integer, numeric
) from public, anon;
grant execute on function public.spend_town_resident_wallet(
  uuid, integer, uuid, uuid, text, text, integer, integer, numeric
) to authenticated;

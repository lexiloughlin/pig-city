-- First transactional economic operation. Cloud checkpoints remain the source
-- for other client-driven economy changes until those writers are migrated.
create table public.town_ledger_transactions (
  town_id uuid not null references public.towns(id) on delete cascade,
  transaction_id uuid not null default gen_random_uuid(),
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('market_purchase', 'checkpoint_restore_adjustment')),
  product_code text,
  resource text check (resource in ('hay', 'water', 'veg')),
  quantity numeric check (quantity > 0 and quantity < 'Infinity'::numeric),
  amount numeric check (amount > 0 and amount < 'Infinity'::numeric),
  ruleset_version integer not null check (ruleset_version > 0),
  expected_version integer not null check (expected_version > 0),
  result_version integer not null check (result_version > expected_version),
  simulation_time numeric check (simulation_time >= 0 and simulation_time < 1000000000000000),
  occurred_at timestamptz not null default clock_timestamp(),
  recorded_at timestamptz not null default clock_timestamp(),
  receipt jsonb not null check (jsonb_typeof(receipt) = 'object'),
  primary key (town_id, transaction_id),
  unique (town_id, operation_id),
  check (
    (kind = 'market_purchase' and product_code is not null and resource is not null
      and quantity is not null and amount is not null and actor_id is not null)
    or
    (kind = 'checkpoint_restore_adjustment' and product_code is null
      and resource is null and quantity is null and amount is null)
  )
);

create index town_ledger_transactions_town_occurred
  on public.town_ledger_transactions (town_id, occurred_at desc);

create table public.town_ledger_entries (
  town_id uuid not null,
  transaction_id uuid not null,
  line_number smallint not null check (line_number > 0),
  account_code text not null check (account_code in ('town_wallet', 'market_supplier', 'checkpoint_restore_adjustment')),
  amount numeric not null check (amount <> 0 and amount > '-Infinity'::numeric and amount < 'Infinity'::numeric),
  created_at timestamptz not null default clock_timestamp(),
  primary key (town_id, transaction_id, line_number),
  foreign key (town_id, transaction_id)
    references public.town_ledger_transactions(town_id, transaction_id) on delete cascade
);

create index town_ledger_entries_town_account
  on public.town_ledger_entries (town_id, account_code, created_at);

create table public.town_resource_movements (
  town_id uuid not null,
  transaction_id uuid not null,
  line_number smallint not null check (line_number > 0),
  resource text not null check (resource in ('hay', 'water', 'veg')),
  quantity numeric not null check (quantity > 0 and quantity < 'Infinity'::numeric),
  source text not null check (source in ('market_supply', 'town_stock', 'checkpoint_restore_adjustment')),
  destination text not null check (destination in ('market_supply', 'town_stock', 'checkpoint_restore_adjustment')),
  simulation_time numeric check (simulation_time >= 0 and simulation_time < 1000000000000000),
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (town_id, transaction_id, line_number),
  foreign key (town_id, transaction_id)
    references public.town_ledger_transactions(town_id, transaction_id) on delete cascade,
  check (source <> destination)
);

create index town_resource_movements_town_resource_time
  on public.town_resource_movements (town_id, resource, occurred_at desc);

comment on table public.town_ledger_transactions is
  'Append-only receipts for the first validated market purchase operation and explicit checkpoint-restore balance adjustments. Not a complete ledger for legacy client-side economy changes.';
comment on table public.town_ledger_entries is
  'Balanced exact-amount coin postings associated with a town ledger transaction.';
comment on table public.town_resource_movements is
  'Explicit resource source/destination movements for market purchases and checkpoint restore adjustments.';

alter table public.town_ledger_transactions enable row level security;
alter table public.town_ledger_entries enable row level security;
alter table public.town_resource_movements enable row level security;
revoke all on public.town_ledger_transactions, public.town_ledger_entries, public.town_resource_movements from public, anon, authenticated;
grant select on public.town_ledger_transactions, public.town_ledger_entries, public.town_resource_movements to authenticated;

create policy town_ledger_transactions_owner_read on public.town_ledger_transactions for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_ledger_entries_owner_read on public.town_ledger_entries for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_resource_movements_owner_read on public.town_resource_movements for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

create table pigcity_private.market_supply_catalog (
  product_code text primary key check (length(product_code) between 1 and 40),
  resource text not null check (resource in ('hay', 'water', 'veg')),
  quantity numeric not null check (quantity > 0 and quantity < 'Infinity'::numeric and quantity = trunc(quantity)),
  price numeric not null check (price > 0 and price < 'Infinity'::numeric and price = trunc(price)),
  ruleset_version integer not null check (ruleset_version > 0),
  active boolean not null default true
);
revoke all on pigcity_private.market_supply_catalog from public, anon, authenticated;
insert into pigcity_private.market_supply_catalog (product_code, resource, quantity, price, ruleset_version)
values ('hay_bundle', 'hay', 5, 10, 1),
       ('water_bundle', 'water', 5, 6, 1),
       ('veg_bundle', 'veg', 3, 12, 1);
comment on table pigcity_private.market_supply_catalog is
  'Server-owned versioned prices and quantities for the existing Market supply buttons.';

create function public.purchase_town_market_supply(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_product_code text,
  p_simulation_time numeric
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_ledger_transactions%rowtype;
  v_product pigcity_private.market_supply_catalog%rowtype;
  v_coins numeric;
  v_stock numeric;
  v_coins_after numeric;
  v_stock_after numeric;
  v_state jsonb;
  v_result_version integer;
  v_transaction_id uuid;
  v_now timestamptz := clock_timestamp();
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to purchase'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_product_code is null
    or p_simulation_time is null or p_simulation_time < 0 or p_simulation_time >= 1000000000000000
  then
    raise exception 'invalid_purchase: request fields are invalid';
  end if;

  select * into v_town from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior from public.town_ledger_transactions
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.kind <> 'market_purchase'
      or v_prior.expected_version <> p_expected_version
      or v_prior.product_code <> p_product_code
      or v_prior.simulation_time is distinct from p_simulation_time
    then
      raise exception 'idempotency_conflict: operation ID was used with a different purchase';
    end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed', true);
  end if;

  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;
  select * into v_product from pigcity_private.market_supply_catalog
  where product_code = p_product_code and active;
  if not found then raise exception 'invalid_product: market product is unavailable'; end if;
  if pg_catalog.jsonb_typeof(v_town.state) <> 'object' then
    raise exception 'invalid_save: town checkpoint is not an object';
  end if;

  select quantity into v_coins from public.town_resource_balances
  where town_id = p_town_id and resource = 'coins';
  if not found then raise exception 'balance_unavailable: valid town coins are required'; end if;
  if v_coins < v_product.price then raise exception 'insufficient_funds: not enough town coins'; end if;

  select quantity into v_stock from public.town_resource_balances
  where town_id = p_town_id and resource = v_product.resource;
  if not found then v_stock := 0; end if;
  v_coins_after := v_coins - v_product.price;
  v_stock_after := v_stock + v_product.quantity;
  if pg_catalog.floor(v_coins_after) > 2147483647
    or v_stock_after > 9007199254740991
  then
    raise exception 'invalid_balance: town balance exceeds the supported range';
  end if;

  v_state := pg_catalog.jsonb_set(v_town.state, '{coins}', pg_catalog.to_jsonb(v_coins_after), true);
  v_state := pg_catalog.jsonb_set(v_state, array[v_product.resource], pg_catalog.to_jsonb(v_stock_after), true);
  v_result_version := public.save_town(
    p_town_id, p_expected_version, v_state, v_town.name, v_town.pig_count,
    v_town.building_count, pg_catalog.floor(v_coins_after)::integer,
    v_town.device, 'autosave'::public.save_reason
  );

  v_transaction_id := gen_random_uuid();
  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id,
    'transaction_id', v_transaction_id,
    'operation_id', p_operation_id,
    'product_code', v_product.product_code,
    'resource', v_product.resource,
    'quantity', v_product.quantity,
    'amount', v_product.price,
    'coins_after', v_coins_after,
    'resource_quantity_after', v_stock_after,
    'expected_version', p_expected_version,
    'result_version', v_result_version,
    'ruleset_version', v_product.ruleset_version,
    'replayed', false
  );
  insert into public.town_ledger_transactions (
    town_id, transaction_id, operation_id, actor_id, kind, product_code,
    resource, quantity, amount, ruleset_version, expected_version,
    result_version, simulation_time, occurred_at, recorded_at, receipt
  ) values (
    p_town_id, v_transaction_id, p_operation_id, v_actor, 'market_purchase',
    v_product.product_code, v_product.resource, v_product.quantity,
    v_product.price, v_product.ruleset_version, p_expected_version,
    v_result_version, p_simulation_time, v_now, v_now, v_receipt
  );
  insert into public.town_ledger_entries (town_id, transaction_id, line_number, account_code, amount)
  values (p_town_id, v_transaction_id, 1, 'town_wallet', -v_product.price),
         (p_town_id, v_transaction_id, 2, 'market_supplier', v_product.price);
  insert into public.town_resource_movements (
    town_id, transaction_id, line_number, resource, quantity, source,
    destination, simulation_time, occurred_at
  ) values (
    p_town_id, v_transaction_id, 1, v_product.resource, v_product.quantity,
    'market_supply', 'town_stock', p_simulation_time, v_now
  );

  return v_receipt;
end;
$$;

revoke all on function public.purchase_town_market_supply(uuid, integer, uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.purchase_town_market_supply(uuid, integer, uuid, text, numeric) to authenticated;
comment on function public.purchase_town_market_supply(uuid, integer, uuid, text, numeric) is
  'Atomically validates an owned cloud town purchase, saves its updated checkpoint, and records balanced money and resource movement history with an idempotency key.';

create function pigcity_private.record_town_restore_adjustments()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_before_state jsonb;
  v_coins_before numeric;
  v_coins_after numeric;
  v_coins_delta numeric := 0;
  v_simulation_time numeric;
  v_resource text;
  v_before numeric;
  v_after numeric;
  v_delta numeric;
  v_transaction_id uuid;
  v_operation_id uuid := gen_random_uuid();
  v_receipt jsonb;
  v_line smallint := 0;
  v_now timestamptz := clock_timestamp();
begin
  if new.reason <> 'restore'::public.save_reason
    or not exists (select 1 from public.town_ledger_transactions where town_id = new.town_id)
  then
    return new;
  end if;

  select state into v_before_state from public.town_versions
  where town_id = new.town_id and version = new.version - 1;
  if not found then raise exception 'restore_reconciliation_failed: previous checkpoint is unavailable'; end if;

  v_coins_before := pigcity_private.checkpoint_building_number(v_before_state -> 'coins', 0, 9007199254740991);
  v_coins_after := pigcity_private.checkpoint_building_number(new.state -> 'coins', 0, 9007199254740991);
  if v_coins_before is not null and v_coins_after is not null then
    v_coins_delta := v_coins_after - v_coins_before;
  end if;
  v_simulation_time := pigcity_private.checkpoint_building_number(new.state -> 'time', 0, 1000000000000000);

  v_receipt := pg_catalog.jsonb_build_object(
    'kind', 'checkpoint_restore_adjustment',
    'town_id', new.town_id,
    'source_version', new.version - 1,
    'restored_version', new.version,
    'coins_before', v_coins_before,
    'coins_after', v_coins_after,
    'coins_delta', v_coins_delta
  );

  for v_resource in select unnest(array['hay', 'water', 'veg'])
  loop
    v_before := pigcity_private.checkpoint_building_number(v_before_state -> v_resource, 0, 9007199254740991);
    v_after := pigcity_private.checkpoint_building_number(new.state -> v_resource, 0, 9007199254740991);
    v_delta := 0;
    if v_before is not null and v_after is not null then v_delta := v_after - v_before; end if;
    v_receipt := v_receipt || pg_catalog.jsonb_build_object(
      v_resource || '_before', v_before,
      v_resource || '_after', v_after,
      v_resource || '_delta', v_delta
    );
  end loop;

  if v_coins_delta = 0 and v_receipt -> 'hay_delta' = '0'::jsonb
    and v_receipt -> 'water_delta' = '0'::jsonb and v_receipt -> 'veg_delta' = '0'::jsonb
  then
    return new;
  end if;

  v_receipt := v_receipt || pg_catalog.jsonb_build_object(
    'operation_id', v_operation_id,
    'simulation_time', v_simulation_time
  );
  v_transaction_id := gen_random_uuid();
  insert into public.town_ledger_transactions (
    town_id, transaction_id, operation_id, actor_id, kind, ruleset_version,
    expected_version, result_version, simulation_time, occurred_at, recorded_at, receipt
  ) values (
    new.town_id, v_transaction_id, v_operation_id, auth.uid(),
    'checkpoint_restore_adjustment', 1, new.version - 1, new.version,
    v_simulation_time, v_now, v_now, v_receipt
  );

  if v_coins_delta <> 0 then
    insert into public.town_ledger_entries (town_id, transaction_id, line_number, account_code, amount)
    values (new.town_id, v_transaction_id, 1, 'town_wallet', v_coins_delta),
           (new.town_id, v_transaction_id, 2, 'checkpoint_restore_adjustment', -v_coins_delta);
  end if;

  v_line := 0;
  for v_resource in select unnest(array['hay', 'water', 'veg'])
  loop
    v_before := pigcity_private.checkpoint_building_number(v_before_state -> v_resource, 0, 9007199254740991);
    v_after := pigcity_private.checkpoint_building_number(new.state -> v_resource, 0, 9007199254740991);
    if v_before is null or v_after is null then continue; end if;
    v_delta := v_after - v_before;
    if v_delta = 0 then continue; end if;
    v_line := v_line + 1;
    insert into public.town_resource_movements (
      town_id, transaction_id, line_number, resource, quantity, source,
      destination, simulation_time, occurred_at
    ) values (
      new.town_id, v_transaction_id, v_line, v_resource, abs(v_delta),
      case when v_delta > 0 then 'checkpoint_restore_adjustment' else 'town_stock' end,
      case when v_delta > 0 then 'town_stock' else 'checkpoint_restore_adjustment' end,
      v_simulation_time, v_now
    );
  end loop;

  return new;
end;
$$;

revoke all on function pigcity_private.record_town_restore_adjustments() from public, anon, authenticated;
create trigger town_versions_record_economic_restore
after insert on public.town_versions
for each row when (new.reason = 'restore'::public.save_reason)
execute function pigcity_private.record_town_restore_adjustments();

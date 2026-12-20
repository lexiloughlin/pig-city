-- Real store products, resident inventory and replay-safe store purchases.
-- Existing town checkpoints remain compatible; this migration adds projections
-- and one server-authorized product transaction writer.

alter table public.town_ledger_transactions drop constraint if exists town_ledger_transactions_kind_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_kind_check
  check (kind in (
    'market_purchase',
    'checkpoint_restore_adjustment',
    'property_tax_payment',
    'store_purchase'
  ));

alter table public.town_ledger_entries drop constraint if exists town_ledger_entries_account_code_check;
alter table public.town_ledger_entries add constraint town_ledger_entries_account_code_check
  check (
    account_code in (
      'town_wallet',
      'market_supplier',
      'checkpoint_restore_adjustment',
      'property_tax_revenue',
      'store_revenue'
    )
    or account_code ~ '^resident_[0-9a-f_]{32,36}$'
  );

create table pigcity_private.store_product_catalog (
  sku text primary key check (length(sku) between 1 and 40),
  display_name text not null,
  shop_types text[] not null,
  price_coins integer not null check (price_coins > 0),
  initial_stock integer not null check (initial_stock >= 0),
  meal_boost integer not null default 0 check (meal_boost >= 0),
  joy_boost integer not null default 0 check (joy_boost >= 0),
  active boolean not null default true
);

revoke all on pigcity_private.store_product_catalog from public, anon, authenticated;
insert into pigcity_private.store_product_catalog
  (sku, display_name, shop_types, price_coins, initial_stock, meal_boost, joy_boost)
values
  ('berry_bun', 'Berry Bun', array['mochibakery'], 4, 6, 25, 8),
  ('hay_latte', 'Hay Latte', array['cafe'], 5, 8, 10, 12),
  ('ramen_bowl', 'Ramen Bowl', array['tokiramen'], 7, 5, 35, 10),
  ('veggie_basket', 'Veggie Basket', array['misomarket','clover-produce-stand'], 6, 8, 20, 6),
  ('flower_bouquet', 'Flower Bouquet', array['store','clover-produce-stand'], 8, 5, 0, 15)
on conflict (sku) do nothing;

create table public.town_store_inventory (
  town_id uuid not null references public.towns(id) on delete cascade,
  shop_tracking_id uuid not null,
  sku text not null,
  quantity integer not null check (quantity >= 0),
  capacity integer not null check (capacity >= 0),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (town_id, shop_tracking_id, sku)
);

create table public.town_resident_inventory (
  town_id uuid not null references public.towns(id) on delete cascade,
  pig_tracking_id uuid not null,
  sku text not null,
  quantity integer not null check (quantity >= 0),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (town_id, pig_tracking_id, sku)
);

create table public.town_store_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  pig_tracking_id uuid not null,
  shop_tracking_id uuid not null,
  sku text not null,
  quantity integer not null check (quantity > 0),
  amount_coins integer not null check (amount_coins > 0),
  expected_version integer not null check (expected_version > 0),
  result_version integer,
  receipt jsonb not null check (pg_catalog.jsonb_typeof(receipt) = 'object'),
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (town_id, operation_id),
  unique (town_id, operation_id)
);

create index town_store_inventory_shop on public.town_store_inventory (town_id, shop_tracking_id);
create index town_resident_inventory_pig on public.town_resident_inventory (town_id, pig_tracking_id);
create index town_store_operations_town on public.town_store_operations (town_id, occurred_at desc);

alter table public.town_store_inventory enable row level security;
alter table public.town_resident_inventory enable row level security;
alter table public.town_store_operations enable row level security;
revoke all on public.town_store_inventory, public.town_resident_inventory, public.town_store_operations
  from public, anon, authenticated;
grant select on public.town_store_inventory, public.town_resident_inventory, public.town_store_operations
  to authenticated;

create policy town_store_inventory_owner_read on public.town_store_inventory for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_resident_inventory_owner_read on public.town_resident_inventory for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_store_operations_owner_read on public.town_store_operations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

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

  v_state := pg_catalog.jsonb_set(
    v_town.state,
    array['storeV1','shops',p_shop_tracking_id::text,p_sku],
    pg_catalog.to_jsonb(v_shop_stock - 1),
    true
  );
  v_state := pg_catalog.jsonb_set(
    v_state,
    array['storeV1','pigs',p_pig_tracking_id::text,p_sku],
    pg_catalog.to_jsonb(v_bag_quantity + 1),
    true
  );
  v_state := pg_catalog.jsonb_set(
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

revoke all on function public.purchase_town_store_product(uuid, integer, uuid, uuid, uuid, text, numeric)
  from public, anon;
grant execute on function public.purchase_town_store_product(uuid, integer, uuid, uuid, uuid, text, numeric)
  to authenticated;

-- Excel economy vertical slice: normalized workbook definitions and replay-safe
-- Mochi Bakery / strawberry cupcake purchase state. This migration does not
-- create towns or migrate/populate existing citizens.

create table public.excel_economy_businesses (
  external_id text primary key check (external_id ~ '^S[0-9]+$'),
  display_name text not null,
  shopkeeper text,
  purpose text,
  source_workbook text not null,
  source_sheet text not null,
  source_row integer not null check (source_row > 0),
  active boolean not null default true
);

create table public.excel_economy_products (
  external_id text primary key check (external_id ~ '^P[0-9]+$'),
  sku text not null unique,
  display_name text not null,
  unit text not null,
  source_workbook text not null,
  source_sheet text not null,
  source_row integer not null check (source_row > 0),
  source_price numeric,
  configured_price_coins integer not null check (configured_price_coins > 0),
  active boolean not null default true
);

create table public.excel_economy_suppliers (
  external_id text primary key,
  display_name text not null,
  source_workbook text not null,
  source_sheet text not null,
  active boolean not null default true
);

create table public.excel_economy_vehicles (
  external_id text primary key,
  display_name text not null,
  source_workbook text not null,
  source_sheet text not null,
  active boolean not null default true
);

create table public.excel_economy_routes (
  external_id text primary key,
  business_external_id text not null references public.excel_economy_businesses(external_id),
  destination text not null,
  vehicle_external_id text not null references public.excel_economy_vehicles(external_id),
  trip_minutes integer not null check (trip_minutes > 0),
  freight_per_unit numeric not null check (freight_per_unit >= 0),
  source_workbook text not null,
  source_sheet text not null,
  source_row integer not null check (source_row > 0)
);

create table public.excel_economy_recipes (
  external_id text primary key check (external_id ~ '^R[0-9]+$'),
  product_external_id text not null references public.excel_economy_products(external_id),
  business_external_id text not null references public.excel_economy_businesses(external_id),
  supplier_external_id text not null references public.excel_economy_suppliers(external_id),
  process text not null,
  batch_size integer not null check (batch_size > 0),
  minutes_per_batch integer not null check (minutes_per_batch > 0),
  source_workbook text not null,
  source_sheet text not null,
  source_row integer not null check (source_row > 0)
);

create table public.excel_economy_recipe_ingredients (
  recipe_external_id text not null references public.excel_economy_recipes(external_id),
  component_code text not null,
  supplier_external_id text not null references public.excel_economy_suppliers(external_id),
  qty_per_unit numeric not null check (qty_per_unit > 0),
  cost_per_unit numeric not null check (cost_per_unit >= 0),
  source_row integer not null check (source_row > 0),
  primary key (recipe_external_id, component_code)
);

insert into public.excel_economy_suppliers
  (external_id, display_name, source_workbook, source_sheet)
values ('supplier_honeycomb_mill', 'Honeycomb Mill', 'Pig_City_Supply_Chain.xlsx', 'Inputs');

insert into public.excel_economy_vehicles
  (external_id, display_name, source_workbook, source_sheet)
values ('vehicle_food_cart', 'Food cart', 'Pig_City_Supply_Chain.xlsx', 'Dispatch');

insert into public.excel_economy_businesses
  (external_id, display_name, shopkeeper, purpose, source_workbook, source_sheet, source_row)
values ('S002', 'Mochi Bakery', 'Mochi', 'Hunger', 'Pig_City_Product_Catalog.xlsx', 'Stores', 6);

insert into public.excel_economy_products
  (external_id, sku, display_name, unit, source_workbook, source_sheet, source_row,
   source_price, configured_price_coins)
values ('P01511', 'strawberry_cupcake', 'Strawberry cupcake', 'each',
  'Pig_City_Product_Catalog.xlsx', 'Products', 1515, 5.5, 6);

insert into public.excel_economy_routes
  (external_id, business_external_id, destination, vehicle_external_id, trip_minutes,
   freight_per_unit, source_workbook, source_sheet, source_row)
values ('S002-FOOD', 'S002', 'Mochi Bakery', 'vehicle_food_cart', 10, 0.08,
  'Pig_City_Supply_Chain.xlsx', 'Dispatch', 7);

insert into public.excel_economy_recipes
  (external_id, product_external_id, business_external_id, supplier_external_id,
   process, batch_size, minutes_per_batch, source_workbook, source_sheet, source_row)
values ('R018', 'P01511', 'S002', 'supplier_honeycomb_mill',
  'Bake', 12, 35, 'Pig_City_Supply_Chain.xlsx', 'Recipes', 22);

insert into public.excel_economy_recipe_ingredients
  (recipe_external_id, component_code, supplier_external_id, qty_per_unit, cost_per_unit, source_row)
values
  ('R018', 'batter', 'supplier_honeycomb_mill', 1, 1.15, 5),
  ('R018', 'icing', 'supplier_honeycomb_mill', 1, 0.45, 6),
  ('R018', 'strawberry_filling', 'supplier_honeycomb_mill', 1, 0.55, 7);

insert into pigcity_private.store_product_catalog
  (sku, display_name, shop_types, price_coins, initial_stock, meal_boost, joy_boost)
values ('strawberry_cupcake', 'Strawberry cupcake', array['mochibakery'], 6, 5, 35, 10)
on conflict (sku) do update set
  display_name = excluded.display_name,
  shop_types = excluded.shop_types,
  price_coins = excluded.price_coins,
  initial_stock = excluded.initial_stock,
  meal_boost = excluded.meal_boost,
  joy_boost = excluded.joy_boost;

create table public.town_excel_economy_purchase_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  pig_tracking_id uuid not null,
  shop_tracking_id uuid not null,
  product_external_id text not null references public.excel_economy_products(external_id),
  sku text not null,
  quantity integer not null check (quantity > 0),
  amount_coins integer not null check (amount_coins > 0),
  expected_version integer not null check (expected_version > 0),
  result_version integer not null check (result_version > expected_version),
  occurred_at timestamptz not null default clock_timestamp(),
  receipt jsonb not null check (pg_catalog.jsonb_typeof(receipt) = 'object'),
  primary key (town_id, operation_id)
);

create index town_excel_economy_purchase_pig
  on public.town_excel_economy_purchase_operations(town_id, pig_tracking_id, occurred_at desc);

alter table public.excel_economy_businesses enable row level security;
alter table public.excel_economy_products enable row level security;
alter table public.excel_economy_suppliers enable row level security;
alter table public.excel_economy_vehicles enable row level security;
alter table public.excel_economy_routes enable row level security;
alter table public.excel_economy_recipes enable row level security;
alter table public.excel_economy_recipe_ingredients enable row level security;
alter table public.town_excel_economy_purchase_operations enable row level security;

revoke all on
  public.excel_economy_businesses,
  public.excel_economy_products,
  public.excel_economy_suppliers,
  public.excel_economy_vehicles,
  public.excel_economy_routes,
  public.excel_economy_recipes,
  public.excel_economy_recipe_ingredients,
  public.town_excel_economy_purchase_operations
  from public, anon, authenticated;

grant select on
  public.excel_economy_businesses,
  public.excel_economy_products,
  public.excel_economy_suppliers,
  public.excel_economy_vehicles,
  public.excel_economy_routes,
  public.excel_economy_recipes,
  public.excel_economy_recipe_ingredients
  to anon, authenticated;
grant select on public.town_excel_economy_purchase_operations to authenticated;

create policy excel_economy_businesses_read on public.excel_economy_businesses
  for select to anon, authenticated using (true);
create policy excel_economy_products_read on public.excel_economy_products
  for select to anon, authenticated using (true);
create policy excel_economy_suppliers_read on public.excel_economy_suppliers
  for select to anon, authenticated using (true);
create policy excel_economy_vehicles_read on public.excel_economy_vehicles
  for select to anon, authenticated using (true);
create policy excel_economy_routes_read on public.excel_economy_routes
  for select to anon, authenticated using (true);
create policy excel_economy_recipes_read on public.excel_economy_recipes
  for select to anon, authenticated using (true);
create policy excel_economy_recipe_ingredients_read on public.excel_economy_recipe_ingredients
  for select to anon, authenticated using (true);
create policy excel_economy_purchase_owner_read
  on public.town_excel_economy_purchase_operations
  for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

create or replace function public.purchase_excel_economy_strawberry_cupcake(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_pig_tracking_id uuid,
  p_shop_tracking_id uuid,
  p_quantity integer default 1
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_excel_economy_purchase_operations%rowtype;
  v_product public.excel_economy_products%rowtype;
  v_stock public.town_store_inventory%rowtype;
  v_spend jsonb;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to purchase'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_pig_tracking_id is null or p_shop_tracking_id is null
    or p_quantity is null or p_quantity <> 1
  then raise exception 'invalid_excel_purchase: request fields are invalid'; end if;

  select * into v_town
  from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior
  from public.town_excel_economy_purchase_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.shop_tracking_id is distinct from p_shop_tracking_id
      or v_prior.quantity <> p_quantity
      or v_prior.expected_version <> p_expected_version
    then raise exception 'idempotency_conflict: operation ID was used with a different purchase'; end if;
    return v_prior.receipt || jsonb_build_object('replayed', true);
  end if;
  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;

  select * into v_product
  from public.excel_economy_products
  where external_id = 'P01511' and sku = 'strawberry_cupcake' and active;
  if not found then raise exception 'invalid_excel_product: strawberry cupcake is unavailable'; end if;

  select * into v_stock
  from public.town_store_inventory
  where town_id = p_town_id
    and shop_tracking_id = p_shop_tracking_id
    and sku = v_product.sku
  for update;
  if not found or v_stock.quantity < p_quantity then
    raise exception 'out_of_stock: strawberry cupcake is unavailable';
  end if;

  v_spend := public.spend_town_resident_wallet(
    p_town_id, p_expected_version, p_operation_id, p_pig_tracking_id,
    'store_revenue', v_product.sku, p_quantity, v_product.configured_price_coins
  );

  update public.town_store_inventory
  set quantity = quantity - p_quantity, updated_at = clock_timestamp()
  where town_id = p_town_id
    and shop_tracking_id = p_shop_tracking_id
    and sku = v_product.sku;

  v_receipt := v_spend || pg_catalog.jsonb_build_object(
    'product_external_id', v_product.external_id,
    'store_external_id', 'S002'
  );

  insert into public.town_excel_economy_purchase_operations (
    town_id, operation_id, actor_id, pig_tracking_id, shop_tracking_id,
    product_external_id, sku, quantity, amount_coins,
    expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, p_pig_tracking_id, p_shop_tracking_id,
    v_product.external_id, v_product.sku, p_quantity, v_product.configured_price_coins,
    p_expected_version, (v_receipt ->> 'result_version')::integer, v_receipt
  );
  return v_receipt;
end;
$$;

revoke all on function public.purchase_excel_economy_strawberry_cupcake(
  uuid, integer, uuid, uuid, uuid, integer
) from public, anon;
grant execute on function public.purchase_excel_economy_strawberry_cupcake(
  uuid, integer, uuid, uuid, uuid, integer
) to authenticated;

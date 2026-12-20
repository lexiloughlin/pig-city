-- Hay Mill production, building furniture, upgrade configurations and the hay commodity price.
--
-- Where state lives (mirrors assets/js/hay-mill.js, version 1):
--   * Current mill state (raw hay, bales, running batches, cash) and the hay price are part of the saved town
--     checkpoint (public.towns.state / town_versions), which the existing save_town and restore_town RPCs
--     write atomically with version checks. Each client operation validates before it changes anything.
--   * Every meaningful change is an append-only public.gameplay_events row (written by public.ingest_gameplay,
--     which enforces ownership and idempotent event ids): mill_opened, mill_raw_purchased, mill_batch_started,
--     mill_batch_completed, mill_bales_sold, mill_profit_collected, mill_closed, commodity_price_recorded.
--   * This migration adds the reference and configuration tables the game reads its rules from, and
--     owner-scoped reporting views over that history. It reuses gameplay_events rather than duplicating
--     inventory or ledger tables; the normalized economy (pigcity_economy, docs/economy_v2_*.sql) remains the
--     planned authoritative store once the economy epoch is deployed.

create table public.commodity_products (
  product_key text primary key check (product_key ~ '^[a-z_]{2,40}$'),
  name text not null check (length(name) between 1 and 60),
  unit text not null default 'unit' check (length(unit) between 1 and 20),
  hay_units numeric(8, 2) check (hay_units is null or hay_units > 0)
);
insert into public.commodity_products (product_key, name, unit, hay_units) values
  ('hay', 'Hay', 'bundle', 1),
  ('hay_bale', 'Packaged hay bale', 'bale', 2);

create table public.production_recipes (
  recipe_key text not null check (recipe_key ~ '^[a-z_]{2,40}$'),
  recipe_version integer not null check (recipe_version >= 1),
  building_type text not null check (length(building_type) between 1 and 40),
  input_product text not null references public.commodity_products (product_key),
  input_quantity integer not null check (input_quantity > 0),
  output_product text not null references public.commodity_products (product_key),
  output_quantity integer not null check (output_quantity > 0),
  station_kind text not null check (station_kind ~ '^[a-z_]{2,30}$'),
  finishing_station_kind text check (finishing_station_kind is null or finishing_station_kind ~ '^[a-z_]{2,30}$'),
  primary key (recipe_key, recipe_version)
);
insert into public.production_recipes values
  ('hay_bale', 1, 'haymill', 'hay', 4, 'hay_bale', 2, 'processor', 'baler');

create table public.building_level_configs (
  building_type text not null check (length(building_type) between 1 and 40),
  level integer not null check (level between 1 and 3),
  config_version integer not null check (config_version >= 1),
  level_name text not null check (length(level_name) between 1 and 60),
  worker_slots integer not null check (worker_slots between 0 and 20),
  raw_capacity integer check (raw_capacity is null or raw_capacity >= 0),
  product_capacity integer check (product_capacity is null or product_capacity >= 0),
  batch_seconds numeric(8, 2) check (batch_seconds is null or batch_seconds > 0),
  max_units_per_sale integer check (max_units_per_sale is null or max_units_per_sale > 0),
  stations jsonb not null default '{}' check (jsonb_typeof(stations) = 'object'),
  primary key (building_type, level, config_version)
);
insert into public.building_level_configs values
  ('haymill', 1, 1, 'Small Hay Mill', 2, 24, 12, 20, 1, '{"processor":1,"baler":1}'),
  ('haymill', 2, 1, 'Expanded Hay Mill', 4, 48, 24, 16, 2, '{"processor":2,"baler":1,"scale":1}'),
  ('haymill', 3, 1, 'Agricultural Distribution Center', 6, 96, 60, 12, 4, '{"processor":2,"baler":2,"scale":1,"packing":1}');

create table public.furniture_definitions (
  furniture_key text primary key check (furniture_key ~ '^[a-z0-9-]{2,60}$'),
  name text not null check (length(name) between 1 and 60),
  building_type text check (building_type is null or length(building_type) between 1 and 40),
  asset_path text not null check (asset_path ~ '^assets/sprites/[a-z0-9/-]+\.png$'),
  width_tiles integer not null check (width_tiles between 1 and 4),
  cost_coins integer not null check (cost_coins >= 0),
  coziness integer not null default 0 check (coziness between 0 and 10)
);
comment on column public.furniture_definitions.building_type is 'Null means any room; otherwise the building whose catalog sells it.';

create table public.furniture_interactions (
  furniture_key text not null references public.furniture_definitions (furniture_key) on delete cascade,
  station_kind text not null check (station_kind ~ '^[a-z_]{2,30}$'),
  activity text not null check (length(activity) between 1 and 60),
  capacity integer not null default 1 check (capacity between 1 and 10),
  adds_station boolean not null default false,
  primary key (furniture_key, station_kind)
);

insert into public.furniture_definitions values
  ('mill-hay-processor', 'Hay Processing Machine', 'haymill', 'assets/sprites/hay-mill/mill-hay-processor.png', 3, 70, 2),
  ('mill-hay-baler', 'Hay Baler', 'haymill', 'assets/sprites/hay-mill/mill-hay-baler.png', 3, 60, 2),
  ('mill-loose-hay', 'Loose Hay Pile', 'haymill', 'assets/sprites/hay-mill/mill-loose-hay.png', 2, 12, 3),
  ('mill-bale-stack', 'Packaged Hay Bales', 'haymill', 'assets/sprites/hay-mill/mill-bale-stack.png', 2, 16, 3),
  ('mill-storage-rack', 'Wooden Storage Rack', 'haymill', 'assets/sprites/hay-mill/mill-storage-rack.png', 2, 28, 2),
  ('mill-weighing-scale', 'Weighing Scale', 'haymill', 'assets/sprites/hay-mill/mill-weighing-scale.png', 2, 30, 2),
  ('mill-packaging-table', 'Packaging Table', 'haymill', 'assets/sprites/hay-mill/mill-packaging-table.png', 3, 26, 2),
  ('mill-delivery-crates', 'Delivery Crates', 'haymill', 'assets/sprites/hay-mill/mill-delivery-crates.png', 2, 18, 2),
  ('mill-sales-counter', 'Mill Sales Counter', 'haymill', 'assets/sprites/hay-mill/mill-sales-counter.png', 3, 34, 3),
  ('mill-inventory-shelf', 'Inventory Shelf', 'haymill', 'assets/sprites/hay-mill/mill-inventory-shelf.png', 1, 24, 2),
  ('mill-break-bench', 'Break Bench & Tea', 'haymill', 'assets/sprites/hay-mill/mill-break-bench.png', 3, 22, 4),
  ('mill-harvest-barrel', 'Harvest Barrel', 'haymill', 'assets/sprites/hay-mill/mill-harvest-barrel.png', 1, 14, 3);

insert into public.furniture_interactions values
  ('mill-hay-processor', 'processor', 'Feeding hay into the processor', 1, true),
  ('mill-hay-baler', 'baler', 'Tying fresh bales', 1, true),
  ('mill-weighing-scale', 'scale', 'Weighing bales', 1, true),
  ('mill-packaging-table', 'packing', 'Wrapping bales for delivery', 1, true),
  ('mill-sales-counter', 'counter', 'Serving customers', 1, false),
  ('mill-break-bench', 'break', 'Taking a tea break', 2, false);

alter table public.commodity_products enable row level security;
alter table public.production_recipes enable row level security;
alter table public.building_level_configs enable row level security;
alter table public.furniture_definitions enable row level security;
alter table public.furniture_interactions enable row level security;
create policy "commodity products are readable" on public.commodity_products for select to anon, authenticated using (true);
create policy "production recipes are readable" on public.production_recipes for select to anon, authenticated using (true);
create policy "building level configs are readable" on public.building_level_configs for select to anon, authenticated using (true);
create policy "furniture definitions are readable" on public.furniture_definitions for select to anon, authenticated using (true);
create policy "furniture interactions are readable" on public.furniture_interactions for select to anon, authenticated using (true);
revoke all on public.commodity_products, public.production_recipes, public.building_level_configs,
  public.furniture_definitions, public.furniture_interactions from anon, authenticated;
grant select on public.commodity_products, public.production_recipes, public.building_level_configs,
  public.furniture_definitions, public.furniture_interactions to anon, authenticated;

-- History views (security_invoker: each player sees only their own events).
create view public.gameplay_mill_batches with (security_invoker = true) as
select e.player_id, e.town_id, e.data ->> 'building_id' as building_id,
  (e.data ->> 'batch_id')::bigint as batch_id, e.data ->> 'station' as station,
  max(e.game_time) filter (where e.kind = 'mill_batch_started') as started_game_time,
  max(e.game_time) filter (where e.kind = 'mill_batch_completed') as completed_game_time,
  max((e.data ->> 'raw_used')::integer) filter (where e.kind = 'mill_batch_started') as raw_used,
  max((e.data ->> 'bales')::integer) filter (where e.kind = 'mill_batch_completed') as bales_made
from public.gameplay_events e
where e.kind in ('mill_batch_started', 'mill_batch_completed') and e.data ? 'batch_id'
group by e.player_id, e.town_id, e.data ->> 'building_id', (e.data ->> 'batch_id')::bigint, e.data ->> 'station';

create view public.gameplay_mill_transactions with (security_invoker = true) as
select e.player_id, e.town_id, e.data ->> 'building_id' as building_id, e.kind,
  case e.kind when 'mill_raw_purchased' then 'expense' when 'mill_bales_sold' then 'revenue'
              when 'mill_profit_collected' then 'transfer_to_town' when 'mill_opened' then 'capital'
              when 'mill_closed' then 'closing' end as entry_type,
  e.data ->> 'buyer' as buyer,
  nullif(e.data ->> 'quantity', '')::integer as quantity,
  nullif(e.data ->> 'unit_price', '')::numeric as unit_price,
  nullif(e.data ->> 'amount', '')::numeric as amount,
  e.game_day, e.game_time, e.occurred_at, e.event_id
from public.gameplay_events e
where e.kind in ('mill_opened', 'mill_raw_purchased', 'mill_bales_sold', 'mill_profit_collected', 'mill_closed');

create view public.gameplay_commodity_price_history with (security_invoker = true) as
select e.player_id, e.town_id, e.data ->> 'commodity' as commodity,
  (e.data ->> 'day')::integer as game_day, (e.data ->> 'price')::numeric as price,
  nullif(e.data ->> 'previous', '')::numeric as previous_price,
  (e.data ->> 'supply')::integer as supply, (e.data ->> 'demand')::integer as demand, e.occurred_at
from public.gameplay_events e
where e.kind = 'commodity_price_recorded';

revoke all on public.gameplay_mill_batches, public.gameplay_mill_transactions, public.gameplay_commodity_price_history from anon, authenticated;
grant select on public.gameplay_mill_batches, public.gameplay_mill_transactions, public.gameplay_commodity_price_history to authenticated;

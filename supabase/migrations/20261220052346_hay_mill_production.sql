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
  hay_units numeric(8, 2) check (hay_units is null or hay_units between 0.01 and 999999.99),
  created_at timestamptz not null default now()
);
insert into public.commodity_products (product_key, name, unit, hay_units) values
  ('hay', 'Hay', 'bundle', 1),
  ('hay_bale', 'Packaged hay bale', 'bale', 2);

create table public.production_recipes (
  recipe_key text not null check (recipe_key ~ '^[a-z_]{2,40}$'),
  recipe_version integer not null check (recipe_version >= 1),
  building_type text not null check (building_type ~ '^[a-z][a-z0-9_-]{0,39}$'),
  input_product text not null references public.commodity_products (product_key),
  input_quantity integer not null check (input_quantity > 0),
  output_product text not null references public.commodity_products (product_key),
  output_quantity integer not null check (output_quantity > 0),
  station_kind text not null check (station_kind ~ '^[a-z_]{2,30}$'),
  finishing_station_kind text check (finishing_station_kind is null or finishing_station_kind ~ '^[a-z_]{2,30}$'),
  created_at timestamptz not null default now(),
  primary key (recipe_key, recipe_version)
);
insert into public.production_recipes values
  ('hay_bale', 1, 'haymill', 'hay', 4, 'hay_bale', 2, 'processor', 'baler');

create table public.building_level_configs (
  building_type text not null check (building_type ~ '^[a-z][a-z0-9_-]{0,39}$'),
  level integer not null check (level between 1 and 3),
  config_version integer not null check (config_version >= 1),
  level_name text not null check (length(level_name) between 1 and 60),
  worker_slots integer not null check (worker_slots between 0 and 20),
  raw_capacity integer check (raw_capacity is null or raw_capacity >= 0),
  product_capacity integer check (product_capacity is null or product_capacity >= 0),
  batch_seconds numeric(8, 2) check (batch_seconds is null or batch_seconds between 0.01 and 999999.99),
  max_units_per_sale integer check (max_units_per_sale is null or max_units_per_sale > 0),
  stations jsonb not null default '{}' check (jsonb_typeof(stations) = 'object'
    and not jsonb_path_exists(stations, 'strict $.* ? (@.type() != "number" || @ < 0 || @ > 20 || @ != @.floor())', '{}', true)
    and not jsonb_path_exists(stations, 'strict $.keyvalue() ? (!(@.key like_regex "^[a-z_]{2,30}$"))', '{}', true)),
  created_at timestamptz not null default now(),
  primary key (building_type, level, config_version)
);
insert into public.building_level_configs values
  ('haymill', 1, 1, 'Small Hay Mill', 2, 24, 12, 20, 1, '{"processor":1,"baler":1}'),
  ('haymill', 2, 1, 'Expanded Hay Mill', 4, 48, 24, 16, 2, '{"processor":2,"baler":1,"scale":1}'),
  ('haymill', 3, 1, 'Agricultural Distribution Center', 6, 96, 60, 12, 4, '{"processor":2,"baler":2,"scale":1,"packing":1}');

-- The earlier shared interior catalog owns stable furniture keys and artwork.
-- Extend it with an optional building-specific catalog scope, preserving every existing row.
alter table public.furniture_definitions add column building_type text
  check (building_type is null or building_type ~ '^[a-z][a-z0-9_-]{0,39}$');
comment on column public.furniture_definitions.building_type is 'Null means no building-specific catalog restriction; otherwise the building whose catalog sells it.';

create table public.furniture_interactions (
  furniture_key text not null references public.furniture_definitions (furniture_key) on delete cascade,
  station_kind text not null check (station_kind ~ '^[a-z_]{2,30}$'),
  activity text not null check (length(activity) between 1 and 60),
  capacity integer not null default 1 check (capacity between 1 and 10),
  adds_station boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (furniture_key, station_kind)
);

insert into public.furniture_definitions
  (furniture_key, display_name, category, placement_layer, tile_width, tile_depth, price_coins, comfort, building_type) values
  ('mill-hay-processor', 'Hay Processing Machine', 'floor', 'floor', 3, 1, 70, 2, 'haymill'),
  ('mill-hay-baler', 'Hay Baler', 'floor', 'floor', 3, 1, 60, 2, 'haymill'),
  ('mill-loose-hay', 'Loose Hay Pile', 'floor', 'floor', 2, 1, 12, 3, 'haymill'),
  ('mill-bale-stack', 'Packaged Hay Bales', 'floor', 'floor', 2, 1, 16, 3, 'haymill'),
  ('mill-storage-rack', 'Wooden Storage Rack', 'floor', 'floor', 2, 1, 28, 2, 'haymill'),
  ('mill-weighing-scale', 'Weighing Scale', 'floor', 'floor', 2, 1, 30, 2, 'haymill'),
  ('mill-packaging-table', 'Packaging Table', 'floor', 'floor', 3, 1, 26, 2, 'haymill'),
  ('mill-delivery-crates', 'Delivery Crates', 'floor', 'floor', 2, 1, 18, 2, 'haymill'),
  ('mill-sales-counter', 'Mill Sales Counter', 'floor', 'floor', 3, 1, 34, 3, 'haymill'),
  ('mill-inventory-shelf', 'Inventory Shelf', 'floor', 'floor', 1, 1, 24, 2, 'haymill'),
  ('mill-break-bench', 'Break Bench & Tea', 'floor', 'floor', 3, 1, 22, 4, 'haymill'),
  ('mill-harvest-barrel', 'Harvest Barrel', 'floor', 'floor', 1, 1, 14, 3, 'haymill');

insert into public.furniture_artwork (furniture_key, variant_key, revision, sprite_path, render_width, anchor_y)
select furniture_key, 'default', 1, 'assets/sprites/hay-mill/' || furniture_key || '.png', tile_width * 38, 0.93
from public.furniture_definitions where building_type = 'haymill';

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
alter table public.furniture_interactions enable row level security;
create policy "commodity products are readable" on public.commodity_products for select to anon, authenticated using (true);
create policy "production recipes are readable" on public.production_recipes for select to anon, authenticated using (true);
create policy "building level configs are readable" on public.building_level_configs for select to anon, authenticated using (true);
create policy "furniture interactions are readable" on public.furniture_interactions for select to anon, authenticated using (true);
revoke all on public.commodity_products, public.production_recipes, public.building_level_configs,
  public.furniture_interactions from public, anon, authenticated;
grant select on public.commodity_products, public.production_recipes, public.building_level_configs,
  public.furniture_interactions to anon, authenticated;

-- History is advisory telemetry. Validate numeric JSON values before casting, since ingestion also
-- supports other event kinds and intentionally keeps the original payload. Ignore malformed facts
-- in these reports without discarding or modifying their underlying events.
create index gameplay_events_mill_history_idx on public.gameplay_events
  (player_id, town_id, kind, game_time desc, occurred_at desc, event_id desc)
  where kind in ('mill_opened', 'mill_raw_purchased', 'mill_batch_started', 'mill_batch_completed',
    'mill_bales_sold', 'mill_profit_collected', 'mill_closed', 'commodity_price_recorded');

create view public.gameplay_mill_batches with (security_invoker = true) as
with typed as (
  select e.player_id, e.town_id, e.kind, e.game_time,
    case when jsonb_typeof(e.data -> 'building_id') = 'string' and e.data ->> 'building_id' ~ '^[A-Za-z0-9_-]{1,120}$'
      then e.data ->> 'building_id' end as building_id,
    case when e.data ->> 'batch_tracking_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (e.data ->> 'batch_tracking_id')::uuid end as batch_tracking_id,
    e.data ->> 'batch_tracking_id' is null as legacy_identity,
    case when jsonb_typeof(e.data -> 'batch_id') = 'number' then (e.data -> 'batch_id')::numeric end as batch_number,
    case when jsonb_typeof(e.data -> 'station') = 'string' and e.data ->> 'station' ~ '^processor-[1-9][0-9]{0,2}$'
      then e.data ->> 'station' end as station,
    case when jsonb_typeof(e.data -> 'raw_used') = 'number' then (e.data -> 'raw_used')::numeric end as raw_number,
    case when jsonb_typeof(e.data -> 'bales') = 'number' then (e.data -> 'bales')::numeric end as bales_number
  from public.gameplay_events e
  where e.kind in ('mill_batch_started', 'mill_batch_completed')
), checked as (
  select *,
    case when batch_number between 1 and 9007199254740991 and batch_number = trunc(batch_number)
      then batch_number::bigint end as batch_id,
    case when raw_number between 1 and 2147483647 and raw_number = trunc(raw_number)
      then raw_number::integer end as raw_used,
    case when bales_number between 1 and 2147483647 and bales_number = trunc(bales_number)
      then bales_number::integer end as bales_made
  from typed
)
select player_id, town_id, building_id, min(batch_id) as batch_id, min(station) as station,
  max(game_time) filter (where kind = 'mill_batch_started') as started_game_time,
  max(game_time) filter (where kind = 'mill_batch_completed') as completed_game_time,
  max(raw_used) filter (where kind = 'mill_batch_started') as raw_used,
  max(bales_made) filter (where kind = 'mill_batch_completed') as bales_made,
  batch_tracking_id
from checked
where building_id is not null and batch_id is not null and station is not null
  and (legacy_identity or batch_tracking_id is not null)
  and ((kind = 'mill_batch_started' and raw_used is not null)
    or (kind = 'mill_batch_completed' and bales_made is not null))
group by player_id, town_id, building_id, batch_tracking_id, case when batch_tracking_id is null then batch_id end
having min(batch_id) = max(batch_id) and min(station) = max(station);

create view public.gameplay_mill_transactions with (security_invoker = true) as
with typed as (
  select e.player_id, e.town_id, e.kind, e.game_day, e.game_time, e.occurred_at, e.event_id,
    case when jsonb_typeof(e.data -> 'building_id') = 'string' and e.data ->> 'building_id' ~ '^[A-Za-z0-9_-]{1,120}$'
      then e.data ->> 'building_id' end as building_id,
    case when jsonb_typeof(e.data -> 'buyer') = 'string' then left(e.data ->> 'buyer', 60) end as buyer,
    case when jsonb_typeof(e.data -> 'quantity') = 'number' then (e.data -> 'quantity')::numeric end as quantity_number,
    case when jsonb_typeof(e.data -> 'unit_price') = 'number' then (e.data -> 'unit_price')::numeric end as unit_price,
    case when e.kind = 'mill_closed' and jsonb_typeof(e.data -> 'cash_returned') = 'number'
      then (e.data -> 'cash_returned')::numeric
      when jsonb_typeof(e.data -> 'amount') = 'number' then (e.data -> 'amount')::numeric end as amount,
    case when jsonb_typeof(e.data -> 'hay_returned') = 'number' then (e.data -> 'hay_returned')::numeric end as returned_number
  from public.gameplay_events e
  where e.kind in ('mill_opened', 'mill_raw_purchased', 'mill_bales_sold', 'mill_profit_collected', 'mill_closed')
), checked as (
  select *, case when quantity_number between 1 and 2147483647 and quantity_number = trunc(quantity_number)
    then quantity_number::integer end as quantity,
    case when returned_number between 0 and 9007199254740991 and returned_number = trunc(returned_number)
    then returned_number::bigint end as hay_returned
  from typed
)
select player_id, town_id, building_id, kind,
  case kind when 'mill_raw_purchased' then 'expense' when 'mill_bales_sold' then 'revenue'
    when 'mill_profit_collected' then 'transfer_to_town' when 'mill_opened' then 'capital'
    when 'mill_closed' then 'closing' end as entry_type,
  buyer, quantity,
  case when kind in ('mill_raw_purchased', 'mill_bales_sold') then unit_price end as unit_price,
  amount, game_day, game_time, occurred_at, event_id, hay_returned
from checked
where building_id is not null and amount between 0 and 9007199254740991 and amount = round(amount, 2)
  and ((kind in ('mill_raw_purchased', 'mill_bales_sold') and quantity is not null
    and unit_price between 0.01 and 9007199254740991 and unit_price = round(unit_price, 2)
    and amount = round(quantity * unit_price, 2))
  or (kind in ('mill_opened', 'mill_profit_collected') and amount > 0)
  or (kind = 'mill_closed' and hay_returned is not null));

create view public.gameplay_commodity_price_history with (security_invoker = true) as
with typed as (
  select e.player_id, e.town_id, e.occurred_at, e.event_id,
    e.data ->> 'commodity' as commodity,
    case when jsonb_typeof(e.data -> 'day') = 'number' then (e.data -> 'day')::numeric end as day_number,
    case when jsonb_typeof(e.data -> 'price') = 'number' then (e.data -> 'price')::numeric end as price,
    case when jsonb_typeof(e.data -> 'previous') = 'number' then (e.data -> 'previous')::numeric end as previous_price,
    e.data ->> 'previous' is null as no_previous,
    case when jsonb_typeof(e.data -> 'supply') = 'number' then (e.data -> 'supply')::numeric end as supply_number,
    case when jsonb_typeof(e.data -> 'demand') = 'number' then (e.data -> 'demand')::numeric end as demand_number
  from public.gameplay_events e join public.commodity_products p on p.product_key = e.data ->> 'commodity'
  where e.kind = 'commodity_price_recorded'
), checked as (
  select *,
    case when day_number between 1 and 2147483647 and day_number = trunc(day_number) then day_number::integer end as game_day,
    case when supply_number between 0 and 9007199254740991 and supply_number = trunc(supply_number) then supply_number::bigint end as supply,
    case when demand_number between 0 and 9007199254740991 and demand_number = trunc(demand_number) then demand_number::bigint end as demand
  from typed
)
select player_id, town_id, commodity, game_day, price, previous_price, supply, demand, occurred_at, event_id
from checked
where game_day is not null and supply is not null and demand is not null
  and price between 0.01 and 9007199254740991 and price = round(price, 2)
  and (no_previous or (previous_price between 0.01 and 9007199254740991 and previous_price = round(previous_price, 2)));

revoke all on public.gameplay_mill_batches, public.gameplay_mill_transactions, public.gameplay_commodity_price_history from public, anon, authenticated;
grant select on public.gameplay_mill_batches, public.gameplay_mill_transactions, public.gameplay_commodity_price_history to authenticated;

comment on view public.gameplay_mill_batches is 'Observed batch starts and completions keyed by owner, telemetry town, mill and stable batch UUID. Legacy numeric IDs remain scoped to that mill; restore-era collisions cannot be reconstructed from older payloads.';
comment on view public.gameplay_mill_transactions is 'Validated mill money observations including closing cash and returned hay. Does not establish an authoritative financial ledger.';
comment on view public.gameplay_commodity_price_history is 'Validated commodity price observations. Multiple observed timelines after checkpoint restore can coexist.';

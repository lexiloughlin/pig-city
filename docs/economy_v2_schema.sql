-- STAGING ONLY: not a versioned migration; no deployment or browser writer.
-- Existing public.towns is the ownership root. A separate epoch prevents restores
-- from replaying historical operations against new current state.
create schema pigcity_economy;
revoke all on schema pigcity_economy from public, anon, authenticated;
alter default privileges in schema pigcity_economy revoke execute on functions from public;
create table pigcity_economy.epochs (
 town_id uuid not null references public.towns(id) on delete cascade,
 epoch_id uuid not null, source_version integer not null check(source_version>=0),
 enabled boolean not null default false, created_at timestamptz not null default now(),
 primary key(town_id,epoch_id)
);
create unique index one_active_economy_epoch on pigcity_economy.epochs(town_id) where enabled;
create table pigcity_economy.building_instances (
 town_id uuid not null, epoch_id uuid not null, building_id uuid not null,
 building_type text not null check(length(building_type)>0),
 map text not null check(map in ('home','city','park')),
 tile_x integer not null,tile_y integer not null,level integer not null check(level between 1 and 3),
 active boolean not null default true,
 primary key(town_id,epoch_id,building_id),
 foreign key(town_id,epoch_id) references pigcity_economy.epochs on delete cascade
);
create table pigcity_economy.products (
 product_id text primary key, name text not null, unit text not null default 'unit'
);
insert into pigcity_economy.products(product_id,name) values
 ('hay','Hay'),('veg','Vegetables'),('water','Water'),('berry_bun','Berry bun');
create table pigcity_economy.recipes (
 recipe_id text not null, version integer not null check(version>0),
 output_id text not null references pigcity_economy.products,
 output_quantity bigint not null check(output_quantity>0),
 duration_seconds integer not null check(duration_seconds>0),
 primary key(recipe_id,version)
);
create table pigcity_economy.recipe_ingredients (
 recipe_id text not null, version integer not null, product_id text not null references pigcity_economy.products,
 quantity bigint not null check(quantity>0),
 primary key(recipe_id,version,product_id),
 foreign key(recipe_id,version) references pigcity_economy.recipes
);
insert into pigcity_economy.recipes values('berry_bun',1,'berry_bun',3,8);
insert into pigcity_economy.recipe_ingredients values('berry_bun',1,'hay',2),('berry_bun',1,'veg',1),('berry_bun',1,'water',1);
create table pigcity_economy.business_inventory (
 town_id uuid not null,epoch_id uuid not null,building_id uuid not null,
 product_id text not null references pigcity_economy.products,
 opening_quantity bigint not null check(opening_quantity>=0),
 quantity bigint not null default 0 check(quantity>=0),
 incoming bigint not null default 0 check(incoming>=0),
 capacity bigint not null check(capacity>=0),
 check(quantity<=capacity-incoming),
 primary key(town_id,epoch_id,building_id,product_id),
 foreign key(town_id,epoch_id,building_id) references pigcity_economy.building_instances
);
create table pigcity_economy.business_accounts (
 town_id uuid not null,epoch_id uuid not null,building_id uuid not null,
 opening_balance bigint not null check(opening_balance>=0),
 balance bigint not null check(balance>=0),
 primary key(town_id,epoch_id,building_id),
 foreign key(town_id,epoch_id,building_id) references pigcity_economy.building_instances
);
create table pigcity_economy.suppliers (
 town_id uuid not null,epoch_id uuid not null,route_id uuid not null,
 supplier_id uuid not null,buyer_id uuid not null,product_id text not null references pigcity_economy.products,
 unit_price bigint not null check(unit_price>0),
 travel_seconds integer not null check(travel_seconds>0),active boolean not null default true,
 check(supplier_id<>buyer_id),primary key(town_id,epoch_id,route_id),
 foreign key(town_id,epoch_id,supplier_id) references pigcity_economy.building_instances,
 foreign key(town_id,epoch_id,buyer_id) references pigcity_economy.building_instances
);
create table pigcity_economy.purchase_orders (
 town_id uuid not null,epoch_id uuid not null,order_id uuid not null,route_id uuid not null,
 supplier_id uuid not null,buyer_id uuid not null,product_id text not null references pigcity_economy.products,
 quantity bigint not null check(quantity>0),unit_price bigint not null check(unit_price>0),
 travel_seconds integer not null check(travel_seconds>0),
 status text not null default 'ordered' check(status in ('ordered','in_transit','delivered','cancelled')),
 ordered_at numeric not null check(ordered_at>=0 and ordered_at<'Infinity'::numeric),
 dispatched_at numeric,ready_at numeric,delivered_at numeric,
 check((status in ('ordered','cancelled') and dispatched_at is null and ready_at is null and delivered_at is null) or
       (status='in_transit' and dispatched_at is not null and ready_at is not null and dispatched_at>=ordered_at and ready_at=dispatched_at+travel_seconds and ready_at<'Infinity'::numeric and delivered_at is null) or
       (status='delivered' and dispatched_at is not null and ready_at is not null and delivered_at is not null and dispatched_at>=ordered_at and ready_at=dispatched_at+travel_seconds and delivered_at>=ready_at and delivered_at<'Infinity'::numeric)),
 primary key(town_id,epoch_id,order_id),
 foreign key(town_id,epoch_id,route_id) references pigcity_economy.suppliers,
 foreign key(town_id,epoch_id,supplier_id,product_id) references pigcity_economy.business_inventory,
 foreign key(town_id,epoch_id,buyer_id,product_id) references pigcity_economy.business_inventory,
 check(supplier_id<>buyer_id)
);
create index purchase_orders_due on pigcity_economy.purchase_orders(town_id,epoch_id,ready_at) where status='in_transit';
create table pigcity_economy.money_transfers (
 town_id uuid not null,epoch_id uuid not null,order_id uuid not null,
 payer_id uuid not null,payee_id uuid not null,amount bigint not null check(amount>0),
 game_time numeric not null check(game_time>=0 and game_time<'Infinity'::numeric),
 created_at timestamptz not null default now(),
 primary key(town_id,epoch_id,order_id),
 foreign key(town_id,epoch_id,order_id) references pigcity_economy.purchase_orders,
 foreign key(town_id,epoch_id,payer_id) references pigcity_economy.business_accounts,
 foreign key(town_id,epoch_id,payee_id) references pigcity_economy.business_accounts,
 check(payer_id<>payee_id)
);
-- A single atomic transfer generates exactly two opposite signed ledger legs.
create view pigcity_economy.ledger_entries with(security_invoker=true) as
 select town_id,epoch_id,order_id,1 as line_no,payer_id as building_id,-amount as amount,game_time from pigcity_economy.money_transfers
 union all
 select town_id,epoch_id,order_id,2,payee_id,amount,game_time from pigcity_economy.money_transfers;
create table pigcity_economy.inventory_movements (
 town_id uuid not null,epoch_id uuid not null,order_id uuid not null,
 stage text not null check(stage in ('dispatch','delivery')),
 building_id uuid not null,product_id text not null,
 quantity_delta bigint not null check(quantity_delta<>0),
 game_time numeric not null check(game_time>=0 and game_time<'Infinity'::numeric),
 created_at timestamptz not null default now(),
 primary key(town_id,epoch_id,order_id,stage),
 foreign key(town_id,epoch_id,order_id) references pigcity_economy.purchase_orders,
 foreign key(town_id,epoch_id,building_id,product_id) references pigcity_economy.business_inventory,
 check((stage='dispatch' and quantity_delta<0) or (stage='delivery' and quantity_delta>0))
);
create table pigcity_economy.production_orders (
 town_id uuid not null,epoch_id uuid not null,building_id uuid not null,order_id uuid not null,
 recipe_id text not null,recipe_version integer not null,
 started_at numeric not null check(started_at>=0 and started_at<'Infinity'::numeric),
 ready_at numeric not null check(ready_at>started_at and ready_at<'Infinity'::numeric),
 completed_at numeric check(completed_at>=ready_at and completed_at<'Infinity'::numeric),
 primary key(town_id,epoch_id,order_id),
 foreign key(town_id,epoch_id,building_id) references pigcity_economy.building_instances,
 foreign key(recipe_id,recipe_version) references pigcity_economy.recipes
);
create unique index one_active_batch on pigcity_economy.production_orders(town_id,epoch_id,building_id) where completed_at is null;
create table pigcity_economy.production_movements (
 town_id uuid not null,epoch_id uuid not null,order_id uuid not null,building_id uuid not null,
 product_id text not null,stage text not null check(stage in ('input','output')),
 quantity_delta bigint not null check(quantity_delta<>0),
 game_time numeric not null check(game_time>=0 and game_time<'Infinity'::numeric),
 created_at timestamptz not null default now(),
 primary key(town_id,epoch_id,order_id,product_id,stage),
 foreign key(town_id,epoch_id,order_id) references pigcity_economy.production_orders,
 foreign key(town_id,epoch_id,building_id,product_id) references pigcity_economy.business_inventory,
 check((stage='input' and quantity_delta<0) or (stage='output' and quantity_delta>0))
);
create view pigcity_economy.deliveries with(security_invoker=true) as
 select town_id,epoch_id,order_id,supplier_id,buyer_id,product_id,quantity,status,dispatched_at,ready_at,delivered_at
 from pigcity_economy.purchase_orders where status in ('in_transit','delivered');
-- Reconcile current stock, reservations and cash against explicit opening balances
-- and immutable movements. These are private staging/analytics read models.
create view pigcity_economy.inventory_reconciliation with(security_invoker=true) as
with movements as (
 select town_id,epoch_id,building_id,product_id,quantity_delta from pigcity_economy.inventory_movements
 union all
 select town_id,epoch_id,building_id,product_id,quantity_delta from pigcity_economy.production_movements
), totals as (
 select town_id,epoch_id,building_id,product_id,sum(quantity_delta) as delta
 from movements group by town_id,epoch_id,building_id,product_id
), reservations as (
 select town_id,epoch_id,buyer_id as building_id,product_id,quantity as qty
 from pigcity_economy.purchase_orders where status='in_transit'
 union all
 select p.town_id,p.epoch_id,p.building_id,r.output_id,r.output_quantity
 from pigcity_economy.production_orders p join pigcity_economy.recipes r
 on (r.recipe_id,r.version)=(p.recipe_id,p.recipe_version) where p.completed_at is null
), incoming as (
 select town_id,epoch_id,building_id,product_id,sum(qty) as qty
 from reservations group by town_id,epoch_id,building_id,product_id
)
select s.town_id,s.epoch_id,s.building_id,s.product_id,s.quantity,s.incoming,s.capacity,
 s.opening_quantity+coalesce(t.delta,0) as expected_quantity,
 coalesce(i.qty,0) as expected_incoming,
 s.quantity-(s.opening_quantity+coalesce(t.delta,0)) as quantity_difference,
 s.incoming-coalesce(i.qty,0) as incoming_difference
from pigcity_economy.business_inventory s
left join totals t using(town_id,epoch_id,building_id,product_id)
left join incoming i using(town_id,epoch_id,building_id,product_id);
create view pigcity_economy.account_reconciliation with(security_invoker=true) as
with totals as (
 select town_id,epoch_id,building_id,sum(amount) as delta
 from pigcity_economy.ledger_entries group by town_id,epoch_id,building_id
)
select a.town_id,a.epoch_id,a.building_id,a.balance,a.opening_balance+coalesce(t.delta,0) as expected_balance,
 a.balance-(a.opening_balance+coalesce(t.delta,0)) as balance_difference
from pigcity_economy.business_accounts a left join totals t using(town_id,epoch_id,building_id);
-- All tables are private and RLS-enabled with no client policies. Future owner reads
-- require explicitly reviewed grants/policies. No direct Data API writes are allowed.
do $$
declare tbl text;
begin
 for tbl in select tablename from pg_catalog.pg_tables where schemaname='pigcity_economy' loop
   execute format('alter table pigcity_economy.%I enable row level security',tbl);
 end loop;
end $$;
revoke all on all tables in schema pigcity_economy from public,anon,authenticated;

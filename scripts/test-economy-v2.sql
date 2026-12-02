-- Run ONLY in an empty disposable PostgreSQL database:
-- psql -X -v ON_ERROR_STOP=1 -f scripts/test-economy-v2.sql
\set ON_ERROR_STOP on
begin;
set local plpgsql.check_asserts=on;
do $$ begin
 if to_regclass('public.towns') is not null or exists(select 1 from pg_namespace where nspname='pigcity_economy') then
   raise exception 'Use an empty disposable database, never Pig City production';
 end if;
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $$;
-- Minimal ownership/version fixture. Real Supabase RLS/restore integration
-- still requires a separate test with the actual migration stack.
create table public.towns(id uuid primary key,player_id uuid not null,version integer not null);
\ir ../docs/economy_v2_schema.sql
\ir ../docs/economy_v2_operations.sql
\ir ../docs/economy_v2_banking.sql
do $$
declare
 t constant uuid:='10000000-0000-0000-0000-000000000001';
 ep constant uuid:='20000000-0000-0000-0000-000000000001';
 actor constant uuid:='30000000-0000-0000-0000-000000000001';
 stranger constant uuid:='30000000-0000-0000-0000-000000000002';
 farm constant uuid:='40000000-0000-0000-0000-000000000001';
 bakery constant uuid:='40000000-0000-0000-0000-000000000002';
 route constant uuid:='50000000-0000-0000-0000-000000000001';
 o1 constant uuid:='60000000-0000-0000-0000-000000000001';
 o2 constant uuid:='60000000-0000-0000-0000-000000000002';
 o3 constant uuid:='60000000-0000-0000-0000-000000000003';
 o4 constant uuid:='60000000-0000-0000-0000-000000000004';
 o5 constant uuid:='60000000-0000-0000-0000-000000000005';
 prod constant uuid:='70000000-0000-0000-0000-000000000001';
 c1 constant uuid:='80000000-0000-0000-0000-000000000001';
 c2 constant uuid:='80000000-0000-0000-0000-000000000002';
 c3 constant uuid:='80000000-0000-0000-0000-000000000003';
 cap pigcity_economy.capital_transfers;
 po pigcity_economy.purchase_orders;
 batch pigcity_economy.production_orders;
begin
 insert into public.towns values(t,actor,7);
 insert into pigcity_economy.epochs(town_id,epoch_id,source_version,enabled) values(t,ep,7,true);
 insert into pigcity_economy.building_instances values
 (t,ep,farm,'hay','home',1,1,1,true),(t,ep,bakery,'mochibakery','city',2,2,1,true);
 insert into pigcity_economy.business_inventory(town_id,epoch_id,building_id,product_id,opening_quantity,quantity,capacity) values
 (t,ep,farm,'hay',20,20,30),(t,ep,bakery,'hay',0,0,12),
 (t,ep,bakery,'veg',2,2,12),(t,ep,bakery,'water',2,2,12),(t,ep,bakery,'berry_bun',0,0,12);
 insert into pigcity_economy.business_accounts values(t,ep,farm,0,0),(t,ep,bakery,30,30);
 insert into pigcity_economy.suppliers values(t,ep,route,farm,bakery,'hay',2,5,true);
 assert not has_schema_privilege('authenticated','pigcity_economy','USAGE');
 assert not has_table_privilege('authenticated','pigcity_economy.business_inventory','UPDATE');
 assert not has_function_privilege('authenticated','pigcity_economy.dispatch_order(uuid,uuid,uuid,uuid,numeric)','EXECUTE');

 -- No stock or funds move on order placement. Duplicate request is idempotent.
 po:=pigcity_economy.place_order(t,ep,actor,o1,route,4,10);
 assert po.status='ordered';
 po:=pigcity_economy.place_order(t,ep,actor,o1,route,4,11);
 assert po.ordered_at=10;
 assert (select quantity from pigcity_economy.business_inventory where town_id=t and epoch_id=ep and building_id=farm and product_id='hay')=20;
 begin
  perform pigcity_economy.place_order(t,ep,actor,o1,route,5,10);
  raise exception 'Expected identity rejection';
 exception when raise_exception then if sqlerrm<>'Order identity collision' then raise; end if; end;
 begin
  perform pigcity_economy.dispatch_order(t,ep,stranger,o1,11);
  raise exception 'Expected owner rejection';
 exception when raise_exception then if sqlerrm<>'Town access denied' then raise; end if; end;

 po:=pigcity_economy.dispatch_order(t,ep,actor,o1,12);
 assert po.status='in_transit' and po.ready_at=17;
 po:=pigcity_economy.dispatch_order(t,ep,actor,o1,13);
 assert po.dispatched_at=12;
 assert (select balance from pigcity_economy.business_accounts where town_id=t and epoch_id=ep and building_id=bakery)=22;
 assert (select balance from pigcity_economy.business_accounts where town_id=t and epoch_id=ep and building_id=farm)=8;
 assert (select sum(amount) from pigcity_economy.ledger_entries where town_id=t and epoch_id=ep and order_id=o1)=0;
 assert (select count(*) from pigcity_economy.ledger_entries where town_id=t and epoch_id=ep and order_id=o1)=2;
 assert (select incoming from pigcity_economy.business_inventory where town_id=t and epoch_id=ep and building_id=bakery and product_id='hay')=4;
 begin
  perform pigcity_economy.deliver_order(t,ep,actor,o1,16);
  raise exception 'Expected early delivery rejection';
 exception when raise_exception then if sqlerrm<>'Delivery not ready' then raise; end if; end;
 po:=pigcity_economy.deliver_order(t,ep,actor,o1,17);
 assert po.status='delivered';
 po:=pigcity_economy.deliver_order(t,ep,actor,o1,18);
 assert po.delivered_at=17;
 assert (select quantity from pigcity_economy.business_inventory where town_id=t and epoch_id=ep and building_id=bakery and product_id='hay')=4;
 assert (select count(*) from pigcity_economy.inventory_movements where town_id=t and epoch_id=ep and order_id=o1)=2;
 assert (select sum(quantity_delta) from pigcity_economy.inventory_movements where town_id=t and epoch_id=ep and order_id=o1)=0;

 -- Destination space, stock and funds checks must roll back dispatch.
 perform pigcity_economy.place_order(t,ep,actor,o2,route,9,20);
 begin
  perform pigcity_economy.dispatch_order(t,ep,actor,o2,20);
  raise exception 'Expected storage rejection';
 exception when raise_exception then if sqlerrm<>'Insufficient destination storage' then raise; end if; end;
 perform pigcity_economy.place_order(t,ep,actor,o3,route,17,20);
 begin
  perform pigcity_economy.dispatch_order(t,ep,actor,o3,20);
  raise exception 'Expected stock rejection';
 exception when raise_exception then if sqlerrm<>'Insufficient supplier stock' then raise; end if; end;
 -- Use lower balance to reach the funds check without failing capacity.
 update pigcity_economy.business_accounts set balance=1 where town_id=t and epoch_id=ep and building_id=bakery;
 perform pigcity_economy.place_order(t,ep,actor,o4,route,1,20);
 begin
  perform pigcity_economy.dispatch_order(t,ep,actor,o4,20);
  raise exception 'Expected funds rejection';
 exception when raise_exception then if sqlerrm<>'Insufficient buyer funds' then raise; end if; end;
 assert (select quantity from pigcity_economy.business_inventory where town_id=t and epoch_id=ep and building_id=farm and product_id='hay')=16;
 assert (select incoming from pigcity_economy.business_inventory where town_id=t and epoch_id=ep and building_id=bakery and product_id='hay')=0;
 assert (select count(*) from pigcity_economy.money_transfers where town_id=t and epoch_id=ep)=1;
 -- Restore fixture balance; direct SQL is fixture setup only, never production API.
 update pigcity_economy.business_accounts set balance=22 where town_id=t and epoch_id=ep and building_id=bakery;
 perform pigcity_economy.place_order(t,ep,actor,o5,route,1,21);
 po:=pigcity_economy.cancel_order(t,ep,actor,o5);
 assert po.status='cancelled';
 po:=pigcity_economy.cancel_order(t,ep,actor,o5);
 assert po.status='cancelled';

 -- Production consumes inputs, reserves output, and cannot complete twice.
 batch:=pigcity_economy.start_production(t,ep,actor,prod,bakery,'berry_bun',1,22);
 assert batch.ready_at=30;
 batch:=pigcity_economy.start_production(t,ep,actor,prod,bakery,'berry_bun',1,23);
 assert batch.started_at=22;
 assert (select quantity from pigcity_economy.business_inventory where town_id=t and epoch_id=ep and building_id=bakery and product_id='hay')=2;
 assert (select incoming from pigcity_economy.business_inventory where town_id=t and epoch_id=ep and building_id=bakery and product_id='berry_bun')=3;
 begin
  perform pigcity_economy.complete_production(t,ep,actor,prod,29);
  raise exception 'Expected early production rejection';
 exception when raise_exception then if sqlerrm<>'Production not ready' then raise; end if; end;
 batch:=pigcity_economy.complete_production(t,ep,actor,prod,30);
 assert batch.completed_at=30;
 batch:=pigcity_economy.complete_production(t,ep,actor,prod,31);
 assert batch.completed_at=30;
 assert (select quantity from pigcity_economy.business_inventory where town_id=t and epoch_id=ep and building_id=bakery and product_id='berry_bun')=3;
 assert (select count(*) from pigcity_economy.production_movements where town_id=t and epoch_id=ep and order_id=prod)=4;
 assert not exists(select 1 from pigcity_economy.inventory_reconciliation where town_id=t and epoch_id=ep and (quantity_difference<>0 or incoming_difference<>0));
 assert not exists(select 1 from pigcity_economy.account_reconciliation where town_id=t and epoch_id=ep and balance_difference<>0);
 -- Funding and withdrawals are transfers, never new coins or sales.
 insert into pigcity_economy.town_treasury values(t,ep,100,100);
 cap:=pigcity_economy.transfer_capital(t,ep,actor,c1,bakery,'fund',15,31);
 assert cap.amount=15;
 cap:=pigcity_economy.transfer_capital(t,ep,actor,c1,bakery,'fund',15,32);
 assert cap.game_time=31;
 assert (select balance from pigcity_economy.town_treasury where town_id=t and epoch_id=ep)=85;
 assert (select balance from pigcity_economy.business_accounts where town_id=t and epoch_id=ep and building_id=bakery)=37;
 begin
  perform pigcity_economy.transfer_capital(t,ep,actor,c1,bakery,'fund',16,32);
  raise exception 'Expected identity collision';
 exception when raise_exception then if sqlerrm<>'Capital identity collision' then raise; end if; end;
 begin
  perform pigcity_economy.transfer_capital(t,ep,stranger,c3,bakery,'fund',1,32);
  raise exception 'Expected access rejection';
 exception when raise_exception then if sqlerrm<>'Town access denied' then raise; end if; end;
 begin
  perform pigcity_economy.transfer_capital(t,ep,actor,c3,bakery,'fund',86,32);
  raise exception 'Expected treasury overdraft rejection';
 exception when raise_exception then if sqlerrm<>'Insufficient treasury funds' then raise; end if; end;
 begin
  perform pigcity_economy.transfer_capital(t,ep,actor,c3,bakery,'withdraw',38,32);
  raise exception 'Expected business overdraft rejection';
 exception when raise_exception then if sqlerrm<>'Insufficient business funds' then raise; end if; end;
 cap:=pigcity_economy.transfer_capital(t,ep,actor,c2,bakery,'withdraw',5,33);
 assert cap.direction='withdraw';
 assert (select balance from pigcity_economy.town_treasury where town_id=t and epoch_id=ep)=90;
 assert (select balance from pigcity_economy.business_accounts where town_id=t and epoch_id=ep and building_id=bakery)=32;
 assert (select count(*) from pigcity_economy.capital_transfers where town_id=t and epoch_id=ep)=2;
 assert (select sum(balance) from pigcity_economy.business_accounts where town_id=t and epoch_id=ep)+(select balance from pigcity_economy.town_treasury where town_id=t and epoch_id=ep)=130;
 assert not exists(select 1 from pigcity_economy.cash_ledger group by town_id,epoch_id,transaction_kind,transaction_id having sum(amount)<>0 or count(*)<>2);
 assert not exists(select 1 from pigcity_economy.account_reconciliation where balance_difference<>0);
 assert not exists(select 1 from pigcity_economy.treasury_reconciliation where balance_difference<>0);
 assert not has_function_privilege('authenticated','pigcity_economy.transfer_capital(uuid,uuid,uuid,uuid,uuid,text,bigint,numeric)','EXECUTE');
 -- A changed cloud checkpoint invalidates old economic writer calls.
 update public.towns set version=8 where id=t;
 begin
  perform pigcity_economy.dispatch_order(t,ep,actor,o4,32);
  raise exception 'Expected stale epoch rejection';
 exception when raise_exception then if sqlerrm<>'Economy epoch inactive or stale' then raise; end if; end;
 raise notice 'Staged economy SQL assertions passed';
end $$;
rollback;

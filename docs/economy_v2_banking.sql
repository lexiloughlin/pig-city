-- STAGING ONLY. Apply after economy_v2_schema.sql and economy_v2_operations.sql.
-- Cash allocations are internal transfers, never income or expense.
create table pigcity_economy.town_treasury (
 town_id uuid not null, epoch_id uuid not null,
 opening_balance bigint not null check(opening_balance>=0),
 balance bigint not null check(balance>=0),
 primary key(town_id,epoch_id),
 foreign key(town_id,epoch_id) references pigcity_economy.epochs on delete cascade
);
create table pigcity_economy.capital_transfers (
 town_id uuid not null,epoch_id uuid not null,transfer_id uuid not null,building_id uuid not null,
 direction text not null check(direction in ('fund','withdraw')),
 amount bigint not null check(amount>0),
 game_time numeric not null check(game_time>=0 and game_time<'Infinity'::numeric),
 created_at timestamptz not null default now(),
 primary key(town_id,epoch_id,transfer_id),
 foreign key(town_id,epoch_id) references pigcity_economy.town_treasury,
 foreign key(town_id,epoch_id,building_id) references pigcity_economy.business_accounts
);
alter table pigcity_economy.town_treasury enable row level security;
alter table pigcity_economy.capital_transfers enable row level security;
revoke all on pigcity_economy.town_treasury,pigcity_economy.capital_transfers from public,anon,authenticated;

create function pigcity_economy.transfer_capital(p_town uuid,p_epoch uuid,p_actor uuid,p_transfer uuid,p_building uuid,p_direction text,p_amount bigint,p_now numeric)
returns pigcity_economy.capital_transfers language plpgsql security invoker set search_path='' as $$
declare c pigcity_economy.capital_transfers;
begin
 perform pigcity_economy.lock_epoch(p_town,p_epoch,p_actor);
 perform pigcity_economy.check_time(p_now);
 if p_transfer is null or p_building is null or p_direction is null or p_direction not in ('fund','withdraw') or p_amount is null or p_amount<=0 then raise exception 'Invalid capital transfer'; end if;
 select * into c from pigcity_economy.capital_transfers where town_id=p_town and epoch_id=p_epoch and transfer_id=p_transfer;
 if found then
  if (c.building_id,c.direction,c.amount) is distinct from (p_building,p_direction,p_amount) then raise exception 'Capital identity collision'; end if;
  return c;
 end if;
 if not exists(select 1 from pigcity_economy.building_instances where town_id=p_town and epoch_id=p_epoch and building_id=p_building and active) then raise exception 'Inactive building'; end if;
 if p_direction='fund' then
  update pigcity_economy.town_treasury set balance=balance-p_amount
   where town_id=p_town and epoch_id=p_epoch and balance>=p_amount;
  if not found then raise exception 'Insufficient treasury funds'; end if;
  update pigcity_economy.business_accounts set balance=balance+p_amount
   where town_id=p_town and epoch_id=p_epoch and building_id=p_building;
  if not found then raise exception 'Business account missing'; end if;
 else
  update pigcity_economy.business_accounts set balance=balance-p_amount
   where town_id=p_town and epoch_id=p_epoch and building_id=p_building and balance>=p_amount;
  if not found then raise exception 'Insufficient business funds'; end if;
  update pigcity_economy.town_treasury set balance=balance+p_amount
   where town_id=p_town and epoch_id=p_epoch;
  if not found then raise exception 'Treasury missing'; end if;
 end if;
 insert into pigcity_economy.capital_transfers(town_id,epoch_id,transfer_id,building_id,direction,amount,game_time)
 values(p_town,p_epoch,p_transfer,p_building,p_direction,p_amount,p_now) returning * into c;
 return c;
end $$;
revoke all on function pigcity_economy.transfer_capital(uuid,uuid,uuid,uuid,uuid,text,bigint,numeric) from public,anon,authenticated;

-- Distinguish capital and supplier transaction namespaces, even if their UUIDs coincide.
create view pigcity_economy.cash_ledger with(security_invoker=true) as
select town_id,epoch_id,'supplier'::text as transaction_kind,order_id as transaction_id,line_no,'business'::text as account_kind,building_id,amount,game_time
from pigcity_economy.ledger_entries
union all
select town_id,epoch_id,'capital',transfer_id,1,'treasury',null::uuid,
 case when direction='fund' then -amount else amount end,game_time from pigcity_economy.capital_transfers
union all
select town_id,epoch_id,'capital',transfer_id,2,'business',building_id,
 case when direction='fund' then amount else -amount end,game_time from pigcity_economy.capital_transfers;

create or replace view pigcity_economy.account_reconciliation with(security_invoker=true) as
with totals as (
 select town_id,epoch_id,building_id,sum(amount) as delta from pigcity_economy.cash_ledger
 where account_kind='business' group by town_id,epoch_id,building_id
)
select a.town_id,a.epoch_id,a.building_id,a.balance,a.opening_balance+coalesce(t.delta,0) as expected_balance,
 a.balance-(a.opening_balance+coalesce(t.delta,0)) as balance_difference
from pigcity_economy.business_accounts a left join totals t using(town_id,epoch_id,building_id);

create view pigcity_economy.treasury_reconciliation with(security_invoker=true) as
with totals as (
 select town_id,epoch_id,sum(amount) as delta from pigcity_economy.cash_ledger
 where account_kind='treasury' group by town_id,epoch_id
)
select a.town_id,a.epoch_id,a.balance,a.opening_balance+coalesce(t.delta,0) as expected_balance,
 a.balance-(a.opening_balance+coalesce(t.delta,0)) as balance_difference
from pigcity_economy.town_treasury a left join totals t using(town_id,epoch_id);
revoke all on pigcity_economy.cash_ledger,pigcity_economy.account_reconciliation,pigcity_economy.treasury_reconciliation from public,anon,authenticated;

-- Reconcile the store and resident wallet contracts after the resident-spending migration.
-- Restore all previously deployed ledger kinds, validate stable checkpoint identities and
-- balance mirrors, and preserve every existing operation and checkpoint.

alter table public.town_ledger_transactions drop constraint town_ledger_transactions_kind_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_kind_check
  check (kind in ('market_purchase','checkpoint_restore_adjustment','property_tax_payment',
    'store_purchase','resident_wage','resident_reward','grocery_restock','resident_purchase'));
alter table public.town_ledger_transactions drop constraint town_ledger_transactions_shape_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_shape_check
  check (
    (kind = 'market_purchase' and product_code is not null and resource is not null
      and quantity is not null and amount is not null and actor_id is not null)
    or (kind = 'checkpoint_restore_adjustment' and product_code is null and resource is null
      and quantity is null and amount is null)
    or (kind in ('property_tax_payment','store_purchase','resident_wage','resident_reward',
                 'grocery_restock','resident_purchase') and product_code is null and resource is null
      and quantity is null and amount is not null and actor_id is not null)
  );

-- A missing sparse stock key means the catalog default; an explicitly malformed null
-- quantity cannot replenish inventory. Nullable legacy profile needs retain their defaults.
create or replace function pigcity_private.store_checkpoint_number(p_value jsonb,p_default numeric,p_min numeric,p_max numeric,p_integer boolean)
returns numeric language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  if p_value is null or (p_value = 'null'::jsonb and not p_integer) then return p_default; end if;
  if pg_catalog.jsonb_typeof(p_value) <> 'number' then raise exception 'invalid_save: invalid store quantity or profile value'; end if;
  v := p_value::numeric;
  if v < p_min or v > p_max or (p_integer and v <> pg_catalog.trunc(v)) then
    raise exception 'invalid_save: store quantity or profile value outside its supported range';
  end if;
  return v;
end;
$$;

-- The registry foreign key requires the resident account definition before its town account.
create function pigcity_private.ensure_resident_wallet_account(p_town_id uuid,p_pig_tracking_id uuid)
returns text language plpgsql set search_path = '' as $$
declare v_account text := 'resident_' || replace(p_pig_tracking_id::text,'-','_');
begin
  insert into pigcity_private.economy_account_definitions(account_code,owner_kind,currency_code,active,description)
  values(v_account,'resident','coin',true,'Resident personal wallet for stable pig '||p_pig_tracking_id::text)
  on conflict(account_code) do nothing;
  insert into public.town_accounts(town_id,account_code,owner_kind,owner_key,currency_code)
  values(p_town_id,v_account,'resident',p_pig_tracking_id::text,'coin')
  on conflict(town_id,account_code) do nothing;
  return v_account;
end;
$$;

-- Calls occur within a locked, owner-validated town mutation. No first-write wallet
-- is manufactured from a malformed profile, and an initialized wallet never silently
-- overwrites a divergent accepted checkpoint.
create function pigcity_private.current_resident_wallet_balance(
  p_town_id uuid,p_state jsonb,p_pig_key text,p_pig_tracking_id uuid
) returns numeric language plpgsql set search_path = '' as $$
declare
  v_profile jsonb := p_state #> array['pigLife','residents',p_pig_key];
  v_balance numeric;
  v_wallet numeric;
begin
  if v_profile is not null and v_profile <> 'null'::jsonb and pg_catalog.jsonb_typeof(v_profile) <> 'object' then
    raise exception 'invalid_save: invalid resident profile';
  end if;
  v_balance := pigcity_private.store_checkpoint_number(v_profile->'coins',0,0,9007199254740991,false);
  select balance_coins into v_wallet from public.town_resident_wallets
    where town_id=p_town_id and pig_tracking_id=p_pig_tracking_id for update;
  if found and v_balance is distinct from pigcity_private.store_checkpoint_number(pg_catalog.to_jsonb(v_wallet),0,0,9007199254740991,false)
  then raise exception 'wallet_conflict: checkpoint profile and resident wallet disagree'; end if;
  return v_balance;
end;
$$;

-- Persist the same wallet value in the resident profile and local wallet mirror.
-- Older array-shaped resident profiles are indexed by numeric resident ID; converting
-- their entries to object keys preserves all values and avoids jsonb_set appending past
-- the intended array index. The bounded local operation list is only a mirror of SQL history.
create function pigcity_private.resident_wallet_checkpoint(
  p_state jsonb,p_pig_key text,p_pig_tracking_id uuid,p_opening numeric,p_balance numeric,
  p_operation_id uuid default null,p_operation_kind text default null,p_amount numeric default null
) returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  v_state jsonb := p_state;
  v_wallet jsonb;
  v_operations jsonb;
begin
  if pg_catalog.jsonb_typeof(v_state #> '{pigLife,residents}') = 'array' then
    v_state := pg_catalog.jsonb_set(v_state,'{pigLife,residents}',coalesce(
      (select pg_catalog.jsonb_object_agg((a.ordinal-1)::text,a.item)
       from pg_catalog.jsonb_array_elements(v_state #> '{pigLife,residents}') with ordinality a(item,ordinal)), '{}'::jsonb),true);
  end if;
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',p_pig_key,'coins'],pg_catalog.to_jsonb(p_balance),true);
  v_wallet := v_state #> array['pigLife','wallets',p_pig_tracking_id::text];
  if v_wallet is null or v_wallet = 'null'::jsonb then v_wallet := '{}'::jsonb; end if;
  if pg_catalog.jsonb_typeof(v_wallet) <> 'object' then raise exception 'invalid_save: invalid resident wallet mirror'; end if;
  v_operations := coalesce(v_wallet->'operations','[]'::jsonb);
  if pg_catalog.jsonb_typeof(v_operations) <> 'array' then raise exception 'invalid_save: invalid resident wallet operation list'; end if;
  if p_operation_id is not null then
    if exists(select 1 from pg_catalog.jsonb_array_elements(v_operations) m where m->>'id'=p_operation_id::text) then
      raise exception 'idempotency_conflict: operation ID already exists in checkpoint wallet history';
    end if;
    v_operations := coalesce((select pg_catalog.jsonb_agg(m.item order by m.ordinal) from (
      select item,ordinal from pg_catalog.jsonb_array_elements(v_operations) with ordinality a(item,ordinal)
      order by ordinal desc limit 199) m),'[]'::jsonb)
      || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id',p_operation_id,'kind',p_operation_kind,
        'amount',p_amount,'walletAfter',p_balance));
  end if;
  v_wallet := v_wallet || pg_catalog.jsonb_build_object('openingBalance',p_opening,'balance',p_balance,'operations',v_operations);
  return pigcity_private.jsonb_set_path(v_state,array['pigLife','wallets',p_pig_tracking_id::text],v_wallet,true);
end;
$$;
revoke all on function pigcity_private.ensure_resident_wallet_account(uuid,uuid),
  pigcity_private.current_resident_wallet_balance(uuid,jsonb,text,uuid),
  pigcity_private.resident_wallet_checkpoint(jsonb,text,uuid,numeric,numeric,uuid,text,numeric)
from public,anon,authenticated;

create or replace function public.grant_town_resident_wallet(
  p_town_id uuid,p_expected_version integer,p_operation_id uuid,p_pig_tracking_id uuid,
  p_amount_coins integer,p_kind text,p_simulation_time numeric default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_resident_wallet_operations%rowtype;
  v_wallet public.town_resident_wallets%rowtype;
  v_pig_key text;
  v_current numeric;
  v_after numeric;
  v_town_coins numeric;
  v_profile jsonb;
  v_pay_day bigint;
  v_today_pay integer;
  v_transaction_id uuid := gen_random_uuid();
  v_account_code text;
  v_state jsonb;
  v_result_version integer;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to grant resident wallet funds'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1 or p_operation_id is null
    or p_pig_tracking_id is null or p_amount_coins is null or p_amount_coins not between 1 and 1000000
    or p_kind is null or p_kind not in ('wage','reward')
    or (p_simulation_time is not null and not (p_simulation_time>=0 and p_simulation_time<1e15))
  then raise exception 'invalid_resident_wallet_grant: request fields are invalid'; end if;
  select * into v_town from public.towns where id=p_town_id and player_id=v_actor for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;
  select * into v_prior from public.town_resident_wallet_operations where town_id=p_town_id and operation_id=p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.kind is distinct from p_kind or v_prior.amount_coins<>p_amount_coins or v_prior.expected_version<>p_expected_version
      or (v_prior.receipt ? 'profile_coins_after' and p_simulation_time is distinct from
        (select simulation_time from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id))
    then raise exception 'idempotency_conflict: operation ID was used with a different wallet grant'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed',true);
  end if;
  if exists(select 1 from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id)
    or exists(select 1 from public.town_store_consumptions where town_id=p_town_id and operation_id=p_operation_id)
  then raise exception 'idempotency_conflict: operation ID was used by another operation'; end if;
  if v_town.version<>p_expected_version then raise exception 'conflict: town was saved by another device'; end if;

  v_pig_key := pigcity_private.store_pig_key(v_town.state,p_pig_tracking_id);
  v_current := pigcity_private.current_resident_wallet_balance(p_town_id,v_town.state,v_pig_key,p_pig_tracking_id);
  v_profile := v_town.state #> array['pigLife','residents',v_pig_key];
  v_pay_day := (floor(pigcity_private.store_checkpoint_number(v_town.state->'clock',0,0,9007199254740991,false)/240)+1)::bigint;
  v_today_pay := case when pigcity_private.store_checkpoint_number(nullif(v_profile->'payDay','null'::jsonb),null,1,9007199254740991,true)=v_pay_day
    then pigcity_private.store_checkpoint_number(nullif(v_profile->'todayPay','null'::jsonb),0,0,90,true)::integer else 0 end;
  if p_amount_coins>90-v_today_pay then raise exception 'daily_pay_limit: resident daily earnings would exceed 90 coins'; end if;
  v_today_pay := v_today_pay+p_amount_coins;
  v_after := v_current+p_amount_coins;
  if v_after>9007199254740991 then raise exception 'invalid_balance: resident wallet exceeds supported range'; end if;
  v_town_coins := pigcity_private.store_checkpoint_number(v_town.state->'coins',v_town.coins,0,9007199254740991,false);
  v_state := v_town.state;
  if p_kind='wage' then
    if v_town_coins<p_amount_coins then raise exception 'insufficient_funds: town cannot fund resident wage'; end if;
    v_town_coins := v_town_coins-p_amount_coins;
    v_state := pg_catalog.jsonb_set(v_state,'{coins}',pg_catalog.to_jsonb(v_town_coins),true);
  end if;
  insert into public.town_resident_wallets(town_id,pig_tracking_id,opening_balance_coins,balance_coins)
  values(p_town_id,p_pig_tracking_id,v_current,v_after)
  on conflict(town_id,pig_tracking_id) do update set balance_coins=excluded.balance_coins,updated_at=clock_timestamp()
  returning * into v_wallet;
  v_state := pigcity_private.resident_wallet_checkpoint(v_state,v_pig_key,p_pig_tracking_id,
    v_wallet.opening_balance_coins,v_after,p_operation_id,p_kind,p_amount_coins);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'payDay'],pg_catalog.to_jsonb(v_pay_day),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'todayPay'],pg_catalog.to_jsonb(v_today_pay),true);
  if v_profile->'pendingWalletAward'->>'id'=p_operation_id::text then
    v_state := v_state #- array['pigLife','residents',v_pig_key,'pendingWalletAward'];
  end if;
  v_result_version := public.save_town(p_town_id,p_expected_version,v_state,v_town.name,v_town.pig_count,
    v_town.building_count,case when p_kind='wage' then least(2147483647,round(v_town_coins))::integer else v_town.coins end,
    v_town.device,'autosave'::public.save_reason);
  v_account_code := pigcity_private.ensure_resident_wallet_account(p_town_id,p_pig_tracking_id);
  insert into public.town_accounts(town_id,account_code,owner_kind,owner_key,currency_code)
  values(p_town_id,'coin_issuance','system','coin_issuance','coin') on conflict(town_id,account_code) do nothing;
  v_receipt := pg_catalog.jsonb_build_object('town_id',p_town_id,'transaction_id',v_transaction_id,'operation_id',p_operation_id,
    'pig_tracking_id',p_pig_tracking_id,'kind',p_kind,'amount',p_amount_coins,'balance_after',v_after,
    'profile_coins_after',v_after,'town_coins_after',v_town_coins,'pay_day',v_pay_day,'today_pay_after',v_today_pay,
    'expected_version',p_expected_version,'result_version',v_result_version,'replayed',false);
  insert into public.town_ledger_transactions(town_id,transaction_id,operation_id,actor_id,kind,amount,
    ruleset_version,expected_version,result_version,simulation_time,receipt)
  values(p_town_id,v_transaction_id,p_operation_id,v_actor,case when p_kind='wage' then 'resident_wage' else 'resident_reward' end,
    p_amount_coins,1,p_expected_version,v_result_version,p_simulation_time,v_receipt);
  insert into public.town_ledger_entries(town_id,transaction_id,line_number,account_code,amount)
  values(p_town_id,v_transaction_id,1,case when p_kind='wage' then 'town_wallet' else 'coin_issuance' end,-p_amount_coins),
    (p_town_id,v_transaction_id,2,v_account_code,p_amount_coins);
  insert into public.town_resident_wallet_operations(town_id,operation_id,actor_id,pig_tracking_id,kind,amount_coins,
    expected_version,result_version,receipt)
  values(p_town_id,p_operation_id,v_actor,p_pig_tracking_id,p_kind,p_amount_coins,p_expected_version,v_result_version,v_receipt);
  return v_receipt;
end;
$$;

create or replace function public.spend_town_resident_wallet(
  p_town_id uuid,p_expected_version integer,p_operation_id uuid,p_pig_tracking_id uuid,
  p_recipient_account_code text,p_item_sku text,p_quantity integer,p_amount_coins integer,p_simulation_time numeric default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_resident_spend_operations%rowtype;
  v_wallet public.town_resident_wallets%rowtype;
  v_pig_key text;
  v_before numeric;
  v_after numeric;
  v_transaction_id uuid := gen_random_uuid();
  v_account_code text;
  v_state jsonb;
  v_result_version integer;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to spend resident coins'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version<1 or p_operation_id is null or p_pig_tracking_id is null
    or p_recipient_account_code is null or length(p_recipient_account_code) not between 1 and 64
    or p_item_sku is null or length(p_item_sku) not between 1 and 160
    or p_quantity is null or p_quantity not between 1 and 100000
    or p_amount_coins is null or p_amount_coins not between 1 and 1000000
    or (p_simulation_time is not null and not(p_simulation_time>=0 and p_simulation_time<1e15))
  then raise exception 'invalid_resident_purchase: request fields are invalid'; end if;
  select * into v_town from public.towns where id=p_town_id and player_id=v_actor for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;
  select * into v_prior from public.town_resident_spend_operations where town_id=p_town_id and operation_id=p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.recipient_account_code is distinct from p_recipient_account_code or v_prior.item_sku is distinct from p_item_sku
      or v_prior.quantity<>p_quantity or v_prior.amount_coins<>p_amount_coins or v_prior.expected_version<>p_expected_version
      or (v_prior.receipt ? 'profile_coins_after' and p_simulation_time is distinct from
        (select simulation_time from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id))
    then raise exception 'idempotency_conflict: operation ID was used with a different resident purchase'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed',true);
  end if;
  if exists(select 1 from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id)
    or exists(select 1 from public.town_store_consumptions where town_id=p_town_id and operation_id=p_operation_id)
  then raise exception 'idempotency_conflict: operation ID was used by another operation'; end if;
  if v_town.version<>p_expected_version then raise exception 'conflict: town was saved by another device'; end if;
  v_pig_key := pigcity_private.store_pig_key(v_town.state,p_pig_tracking_id);
  v_before := pigcity_private.current_resident_wallet_balance(p_town_id,v_town.state,v_pig_key,p_pig_tracking_id);
  if v_before<p_amount_coins then raise exception 'insufficient_funds: resident has not enough personal coins'; end if;
  -- System adjustment, issuance, tax and supplier accounts are not merchants.
  if not exists(select 1 from public.town_accounts a
    join pigcity_private.economy_account_definitions d on d.account_code=a.account_code and d.owner_kind=a.owner_kind
    where a.town_id=p_town_id and a.account_code=p_recipient_account_code and d.active
      and (a.owner_kind='business' or (a.owner_kind='system' and a.account_code='store_revenue')))
  then raise exception 'invalid_recipient: merchant account is unavailable'; end if;
  v_after := v_before-p_amount_coins;
  insert into public.town_resident_wallets(town_id,pig_tracking_id,opening_balance_coins,balance_coins)
  values(p_town_id,p_pig_tracking_id,v_before,v_after)
  on conflict(town_id,pig_tracking_id) do update set balance_coins=excluded.balance_coins,updated_at=clock_timestamp()
  returning * into v_wallet;
  v_account_code := pigcity_private.ensure_resident_wallet_account(p_town_id,p_pig_tracking_id);
  v_state := pigcity_private.resident_wallet_checkpoint(v_town.state,v_pig_key,p_pig_tracking_id,
    v_wallet.opening_balance_coins,v_after,p_operation_id,'purchase',-p_amount_coins);
  v_result_version := public.save_town(p_town_id,p_expected_version,v_state,v_town.name,v_town.pig_count,v_town.building_count,
    v_town.coins,v_town.device,'autosave'::public.save_reason);
  v_receipt := pg_catalog.jsonb_build_object('town_id',p_town_id,'transaction_id',v_transaction_id,'operation_id',p_operation_id,
    'pig_tracking_id',p_pig_tracking_id,'recipient_account_code',p_recipient_account_code,
    'item_sku',p_item_sku,'quantity',p_quantity,'amount',p_amount_coins,'balance_after',v_after,'profile_coins_after',v_after,
    'expected_version',p_expected_version,'result_version',v_result_version,'replayed',false);
  insert into public.town_ledger_transactions(town_id,transaction_id,operation_id,actor_id,kind,amount,
    ruleset_version,expected_version,result_version,simulation_time,receipt)
  values(p_town_id,v_transaction_id,p_operation_id,v_actor,'resident_purchase',p_amount_coins,1,
    p_expected_version,v_result_version,p_simulation_time,v_receipt);
  insert into public.town_ledger_entries(town_id,transaction_id,line_number,account_code,amount)
  values(p_town_id,v_transaction_id,1,v_account_code,-p_amount_coins),
    (p_town_id,v_transaction_id,2,p_recipient_account_code,p_amount_coins);
  insert into public.town_resident_spend_operations(town_id,operation_id,actor_id,pig_tracking_id,recipient_account_code,
    item_sku,quantity,amount_coins,expected_version,result_version,receipt)
  values(p_town_id,p_operation_id,v_actor,p_pig_tracking_id,p_recipient_account_code,
    p_item_sku,p_quantity,p_amount_coins,p_expected_version,v_result_version,v_receipt);
  return v_receipt;
end;
$$;

-- Purchases and consumption use the same checked wallet mirror as grants and generic spending.
create or replace function public.purchase_town_store_product(
  p_town_id uuid,p_expected_version integer,p_operation_id uuid,p_pig_tracking_id uuid,
  p_shop_tracking_id uuid,p_sku text,p_simulation_time numeric default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_store_operations%rowtype;
  v_product pigcity_private.store_product_catalog%rowtype;
  v_wallet public.town_resident_wallets%rowtype;
  v_grocery boolean;
  v_shop_type text;
  v_pig_key text;
  v_profile jsonb;
  v_profile_coins numeric;
  v_meals numeric;
  v_joy numeric;
  v_water numeric;
  v_shop_stock integer;
  v_bag_quantity integer;
  v_result_version integer;
  v_transaction_id uuid := gen_random_uuid();
  v_account_code text;
  v_state jsonb;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to buy store products'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1 or p_operation_id is null
    or p_pig_tracking_id is null or p_shop_tracking_id is null or p_sku is null or length(p_sku) not between 1 and 40
    or (p_simulation_time is not null and not (p_simulation_time >= 0 and p_simulation_time < 1e15))
  then raise exception 'invalid_store_purchase: request fields are invalid'; end if;
  select * into v_town from public.towns where id=p_town_id and player_id=v_actor for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;
  select * into v_prior from public.town_store_operations where town_id=p_town_id and operation_id=p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.shop_tracking_id is distinct from p_shop_tracking_id or v_prior.sku is distinct from p_sku
      or v_prior.expected_version <> p_expected_version
      or (v_prior.receipt ? 'profile_coins_after' and p_simulation_time is distinct from (
        select simulation_time from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id))
    then raise exception 'idempotency_conflict: operation ID was used with a different purchase'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed',true);
  end if;
  if exists(select 1 from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id)
    or exists(select 1 from public.town_store_consumptions where town_id=p_town_id and operation_id=p_operation_id)
  then raise exception 'idempotency_conflict: operation ID was used by another operation'; end if;
  if v_town.version <> p_expected_version then raise exception 'conflict: town was saved by another device'; end if;
  select * into v_product from pigcity_private.store_product_catalog where sku=p_sku and active;
  if not found then raise exception 'invalid_product: store product is unavailable'; end if;
  v_grocery := exists(select 1 from public.grocery_product_definitions where sku=p_sku);
  v_shop_type := pigcity_private.store_shop_type(v_town.state,p_shop_tracking_id);
  if not (v_shop_type = any(v_product.shop_types)) then raise exception 'invalid_shop: product is not sold at this building'; end if;
  v_pig_key := pigcity_private.store_pig_key(v_town.state,p_pig_tracking_id);
  v_profile := v_town.state #> array['pigLife','residents',v_pig_key];
  v_profile_coins := pigcity_private.current_resident_wallet_balance(p_town_id,v_town.state,v_pig_key,p_pig_tracking_id);
  select * into v_wallet from public.town_resident_wallets where town_id=p_town_id and pig_tracking_id=p_pig_tracking_id for update;
  if v_profile_coins < v_product.price_coins then raise exception 'insufficient_funds: resident has not enough personal coins'; end if;
  v_meals := pigcity_private.store_checkpoint_number(v_profile->'meals',85,0,100,false);
  v_joy := pigcity_private.store_checkpoint_number(v_profile->'joy',85,0,100,false);
  v_water := pigcity_private.store_checkpoint_number(v_profile->'water',85,0,100,false);
  v_state := pigcity_private.store_checkpoint(v_town.state);
  v_shop_stock := pigcity_private.store_checkpoint_number(v_state->'storeV1'->'shops'->p_shop_tracking_id::text->p_sku,
    v_product.initial_stock,0,case when v_grocery then v_product.initial_stock else 2147483647 end,true)::integer;
  if v_shop_stock < 1 then raise exception 'sold_out: store has no product in stock'; end if;
  v_bag_quantity := pigcity_private.store_checkpoint_number(v_state->'storeV1'->'pigs'->p_pig_tracking_id::text->p_sku,0,0,2147483646,true)::integer;
  if not v_grocery then
    v_meals := least(100,v_meals+v_product.meal_boost);
    v_joy := least(100,v_joy+v_product.joy_boost);
  end if;
  v_state := pigcity_private.jsonb_set_path(v_state,array['storeV1','shops',p_shop_tracking_id::text,p_sku],pg_catalog.to_jsonb(v_shop_stock-1),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['storeV1','pigs',p_pig_tracking_id::text,p_sku],pg_catalog.to_jsonb(v_bag_quantity+1),true);
  v_state := pigcity_private.resident_wallet_checkpoint(v_state,v_pig_key,p_pig_tracking_id,
    coalesce(v_wallet.opening_balance_coins,v_profile_coins),v_profile_coins-v_product.price_coins,
    p_operation_id,'purchase',-v_product.price_coins);
  if not v_grocery then
    v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'meals'],pg_catalog.to_jsonb(v_meals),true);
    v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'joy'],pg_catalog.to_jsonb(v_joy),true);
  end if;
  v_state := pigcity_private.store_append_move(v_state,pg_catalog.jsonb_build_object('id',p_operation_id,'sku',p_sku,'quantity',1,
    'from',p_shop_tracking_id,'to',p_pig_tracking_id,'amount',v_product.price_coins));
  v_result_version := public.save_town(p_town_id,p_expected_version,v_state,v_town.name,v_town.pig_count,v_town.building_count,
    v_town.coins,v_town.device,'autosave'::public.save_reason);
  insert into public.town_resident_wallets(town_id,pig_tracking_id,opening_balance_coins,balance_coins)
  values(p_town_id,p_pig_tracking_id,v_profile_coins,v_profile_coins-v_product.price_coins)
  on conflict(town_id,pig_tracking_id) do update set balance_coins=excluded.balance_coins,updated_at=clock_timestamp();
  if not v_grocery then
    insert into public.town_store_inventory(town_id,shop_tracking_id,sku,quantity,capacity)
    values(p_town_id,p_shop_tracking_id,p_sku,v_shop_stock-1,v_product.initial_stock)
    on conflict(town_id,shop_tracking_id,sku) do update set quantity=excluded.quantity,updated_at=clock_timestamp();
    insert into public.town_resident_inventory(town_id,pig_tracking_id,sku,quantity)
    values(p_town_id,p_pig_tracking_id,p_sku,v_bag_quantity+1)
    on conflict(town_id,pig_tracking_id,sku) do update set quantity=excluded.quantity,updated_at=clock_timestamp();
  end if;
  v_account_code := pigcity_private.ensure_resident_wallet_account(p_town_id,p_pig_tracking_id);
  insert into pigcity_private.economy_account_definitions(account_code,owner_kind,currency_code,active,description)
  values('store_revenue','system','coin',true,'Revenue received by the product store') on conflict(account_code) do nothing;
  insert into public.town_accounts(town_id,account_code,owner_kind,owner_key,currency_code)
  values(p_town_id,'store_revenue','system','store_revenue','coin') on conflict(town_id,account_code) do nothing;
  v_receipt := pg_catalog.jsonb_build_object('town_id',p_town_id,'transaction_id',v_transaction_id,'operation_id',p_operation_id,
    'pig_tracking_id',p_pig_tracking_id,'shop_tracking_id',p_shop_tracking_id,'sku',p_sku,'quantity',1,'amount',v_product.price_coins,
    'shop_stock_after',v_shop_stock-1,'bag_quantity_after',v_bag_quantity+1,'profile_coins_after',v_profile_coins-v_product.price_coins,
    'profile_meals_after',v_meals,'profile_joy_after',v_joy,'profile_water_after',v_water,
    'expected_version',p_expected_version,'result_version',v_result_version,'replayed',false);
  insert into public.town_ledger_transactions(town_id,transaction_id,operation_id,actor_id,kind,amount,ruleset_version,expected_version,result_version,simulation_time,receipt)
  values(p_town_id,v_transaction_id,p_operation_id,v_actor,'store_purchase',v_product.price_coins,1,p_expected_version,v_result_version,p_simulation_time,v_receipt);
  insert into public.town_ledger_entries(town_id,transaction_id,line_number,account_code,amount)
  values(p_town_id,v_transaction_id,1,v_account_code,-v_product.price_coins),(p_town_id,v_transaction_id,2,'store_revenue',v_product.price_coins);
  insert into public.town_store_operations(town_id,operation_id,actor_id,pig_tracking_id,shop_tracking_id,sku,quantity,amount_coins,expected_version,result_version,receipt)
  values(p_town_id,p_operation_id,v_actor,p_pig_tracking_id,p_shop_tracking_id,p_sku,1,v_product.price_coins,p_expected_version,v_result_version,v_receipt);
  return v_receipt;
end;
$$;

create or replace function public.consume_town_store_product(
  p_town_id uuid,p_expected_version integer,p_operation_id uuid,p_pig_tracking_id uuid,
  p_sku text,p_simulation_time numeric default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_store_consumptions%rowtype;
  v_product pigcity_private.store_product_catalog%rowtype;
  v_grocery public.grocery_product_definitions%rowtype;
  v_wallet public.town_resident_wallets%rowtype;
  v_pig_key text;
  v_profile jsonb;
  v_coins numeric;
  v_meals numeric;
  v_joy numeric;
  v_water numeric;
  v_meal_boost integer;
  v_joy_boost integer;
  v_water_boost integer;
  v_bag_quantity integer;
  v_result_version integer;
  v_state jsonb;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to use store products'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1 or p_operation_id is null
    or p_pig_tracking_id is null or p_sku is null or length(p_sku) not between 1 and 40
    or (p_simulation_time is not null and not(p_simulation_time >= 0 and p_simulation_time < 1e15))
  then raise exception 'invalid_store_consumption: request fields are invalid'; end if;
  select * into v_town from public.towns where id=p_town_id and player_id=v_actor for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;
  select * into v_prior from public.town_store_consumptions where town_id=p_town_id and operation_id=p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.sku is distinct from p_sku or v_prior.expected_version <> p_expected_version
      or v_prior.simulation_time is distinct from p_simulation_time
    then raise exception 'idempotency_conflict: operation ID was used with a different consumption'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed',true);
  end if;
  if exists(select 1 from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id)
    or exists(select 1 from public.town_store_operations where town_id=p_town_id and operation_id=p_operation_id)
  then raise exception 'idempotency_conflict: operation ID was used by another operation'; end if;
  if v_town.version <> p_expected_version then raise exception 'conflict: town was saved by another device'; end if;
  select * into v_product from pigcity_private.store_product_catalog where sku=p_sku and active;
  if not found then raise exception 'invalid_product: store product is unavailable'; end if;
  select * into v_grocery from public.grocery_product_definitions where sku=p_sku;
  if found then
    v_meal_boost := v_grocery.meal_boost; v_joy_boost := v_grocery.joy_boost; v_water_boost := v_grocery.water_boost;
  else
    if v_product.meal_boost < 1 then raise exception 'invalid_product: this legacy item is not consumable'; end if;
    v_meal_boost := v_product.meal_boost; v_joy_boost := 3; v_water_boost := 0;
  end if;
  v_pig_key := pigcity_private.store_pig_key(v_town.state,p_pig_tracking_id);
  v_profile := v_town.state #> array['pigLife','residents',v_pig_key];
  v_coins := pigcity_private.current_resident_wallet_balance(p_town_id,v_town.state,v_pig_key,p_pig_tracking_id);
  select * into v_wallet from public.town_resident_wallets where town_id=p_town_id and pig_tracking_id=p_pig_tracking_id for update;
  v_meals := least(100,pigcity_private.store_checkpoint_number(v_profile->'meals',85,0,100,false)+v_meal_boost);
  v_joy := least(100,pigcity_private.store_checkpoint_number(v_profile->'joy',85,0,100,false)+v_joy_boost);
  v_water := least(100,pigcity_private.store_checkpoint_number(v_profile->'water',85,0,100,false)+v_water_boost);
  v_state := pigcity_private.store_checkpoint(v_town.state);
  v_bag_quantity := pigcity_private.store_checkpoint_number(v_state->'storeV1'->'pigs'->p_pig_tracking_id::text->p_sku,0,0,2147483647,true)::integer;
  if v_bag_quantity < 1 then raise exception 'empty_inventory: resident does not own the product'; end if;
  v_state := pigcity_private.jsonb_set_path(v_state,array['storeV1','pigs',p_pig_tracking_id::text,p_sku],pg_catalog.to_jsonb(v_bag_quantity-1),true);
  v_state := pigcity_private.resident_wallet_checkpoint(v_state,v_pig_key,p_pig_tracking_id,
    coalesce(v_wallet.opening_balance_coins,v_coins),v_coins);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'meals'],pg_catalog.to_jsonb(v_meals),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'joy'],pg_catalog.to_jsonb(v_joy),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'water'],pg_catalog.to_jsonb(v_water),true);
  v_state := pigcity_private.store_append_move(v_state,pg_catalog.jsonb_build_object('id',p_operation_id,'kind','consumption','sku',p_sku,
    'quantity',1,'from',p_pig_tracking_id,'to','consumed','amount',0));
  v_result_version := public.save_town(p_town_id,p_expected_version,v_state,v_town.name,v_town.pig_count,v_town.building_count,
    v_town.coins,v_town.device,'autosave'::public.save_reason);
  if v_grocery.sku is null then
    insert into public.town_resident_inventory(town_id,pig_tracking_id,sku,quantity)
    values(p_town_id,p_pig_tracking_id,p_sku,v_bag_quantity-1)
    on conflict(town_id,pig_tracking_id,sku) do update set quantity=excluded.quantity,updated_at=clock_timestamp();
  end if;
  v_receipt := pg_catalog.jsonb_build_object('town_id',p_town_id,'operation_id',p_operation_id,'pig_tracking_id',p_pig_tracking_id,
    'sku',p_sku,'quantity',1,'bag_quantity_after',v_bag_quantity-1,'profile_coins_after',v_coins,
    'profile_meals_after',v_meals,'profile_joy_after',v_joy,'profile_water_after',v_water,
    'meal_boost',v_meal_boost,'joy_boost',v_joy_boost,'water_boost',v_water_boost,
    'expected_version',p_expected_version,'result_version',v_result_version,'replayed',false);
  insert into public.town_store_consumptions(town_id,operation_id,actor_id,pig_tracking_id,sku,quantity,bag_quantity_after,
    meal_boost,joy_boost,water_boost,profile_meals_after,profile_joy_after,profile_water_after,expected_version,result_version,simulation_time,receipt)
  values(p_town_id,p_operation_id,v_actor,p_pig_tracking_id,p_sku,1,v_bag_quantity-1,v_meal_boost,v_joy_boost,v_water_boost,
    v_meals,v_joy,v_water,p_expected_version,v_result_version,p_simulation_time,v_receipt);
  return v_receipt;
end;
$$;

-- Offline checkpoint moves are useful observations, but must never be reapplied as
-- if they were a newly authorized purchase, consumption, or restock.
create or replace function pigcity_private.store_append_move(p_state jsonb,p_move jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v_moves jsonb := p_state #> '{storeV1,moves}';
begin
  if exists(select 1 from pg_catalog.jsonb_array_elements(v_moves) m where m->>'id'=p_move->>'id') then
    raise exception 'idempotency_conflict: store operation ID already exists in accepted checkpoint';
  end if;
  return pg_catalog.jsonb_set(p_state,'{storeV1,moves}',coalesce(
    (select pg_catalog.jsonb_agg(m.item order by m.ordinal) from (
      select item,ordinal from pg_catalog.jsonb_array_elements(v_moves) with ordinality a(item,ordinal)
      order by ordinal desc limit 199
    ) m),'[]'::jsonb) || pg_catalog.jsonb_build_array(p_move),true);
end;
$$;

-- Restore the exact valid target profile balance for initialized wallets, as a new
-- checkpoint and a balanced, explicit adjustment. The original historical snapshot
-- remains immutable and missing target values do not manufacture history.
create or replace function public.restore_town(
  p_town_id uuid,
  p_version int,
  p_expected_version int
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  current_town public.towns%rowtype;
  checkpoint jsonb;
  restored_coins numeric;
  v_wallet public.town_resident_wallets%rowtype;
  v_key text;
  v_target numeric;
  v_wallet_changes jsonb := '[]'::jsonb;
  v_change jsonb;
  v_pig uuid;
  v_delta numeric;
  v_transaction uuid;
  v_operation uuid;
  v_account_code text;
  v_simulation_time numeric;
  v_result_version integer;
  v_receipt jsonb;
begin
  select * into current_town from public.towns
  where id = p_town_id and player_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'not_found: town is unavailable';
  end if;
  if current_town.version is distinct from p_expected_version then
    raise exception 'conflict: the town was saved by another device';
  end if;

  select state into checkpoint from public.town_versions
  where town_id = p_town_id and version = p_version;
  if not found then
    raise exception 'not_found: save version is unavailable';
  end if;

  -- Match the game decoder's structural checks; early saves omit schema/clock.
  if jsonb_typeof(checkpoint) is distinct from 'object'
    or jsonb_typeof(checkpoint -> 'pigs') is distinct from 'array'
    or jsonb_typeof(checkpoint -> 'buildings') is distinct from 'array'
    or (checkpoint ? 'clock' and jsonb_typeof(checkpoint -> 'clock') <> 'number')
    or (checkpoint ? 'time' and jsonb_typeof(checkpoint -> 'time') <> 'number')
    or (checkpoint ? 'schema' and case
      when jsonb_typeof(checkpoint -> 'schema') = 'number'
      then (checkpoint ->> 'schema')::numeric < 1
        or trunc((checkpoint ->> 'schema')::numeric) <> (checkpoint ->> 'schema')::numeric
      else true end)
  then
    raise exception 'invalid_save: the checkpoint failed validation';
  end if;
  if exists (
    select 1 from unnest(array['city', 'poops', 'items', 'jobHist', 'goalsDone']) as keys(key)
    where coalesce(jsonb_typeof(checkpoint -> key), 'null') not in ('null', 'array')
  ) or exists (
    select 1 from unnest(array['roads', 'paths', 'hoods', 'islands', 'bridges', 'xwalks']) as keys(key)
    where coalesce(jsonb_typeof(checkpoint -> key), 'null') not in ('null', 'object')
      or coalesce(jsonb_typeof(checkpoint -> key -> 'home'), 'null') not in ('null', 'array')
      or coalesce(jsonb_typeof(checkpoint -> key -> 'city'), 'null') not in ('null', 'array')
  ) or coalesce(jsonb_typeof(checkpoint -> 'park'), 'null') not in ('null', 'object')
    or coalesce(jsonb_typeof(checkpoint -> 'park' -> 'rides'), 'null') not in ('null', 'array')
    or (coalesce(jsonb_typeof(checkpoint -> 'mkt'), 'null') <> 'null'
      and (jsonb_typeof(checkpoint -> 'mkt') <> 'object'
        or jsonb_typeof(checkpoint -> 'mkt' -> 'st') is distinct from 'object'))
  then
    raise exception 'invalid_save: the checkpoint failed validation';
  end if;
  if exists (select 1 from jsonb_array_elements(checkpoint -> 'pigs') p
    where jsonb_typeof(p -> 'id') is distinct from 'number')
    or exists (select 1 from jsonb_array_elements(
    (checkpoint -> 'buildings')
    || coalesce(nullif(checkpoint -> 'city', 'null'::jsonb), '[]'::jsonb)
    || coalesce(nullif(checkpoint -> 'park' -> 'rides', 'null'::jsonb), '[]'::jsonb)
  ) b where jsonb_typeof(b -> 'type') is distinct from 'string')
  then
    raise exception 'invalid_save: the checkpoint failed validation';
  end if;

  -- If an earlier client bypassed the history writer, first checkpoint its
  -- current state. A conflicting copy at the same version must be inspected.
  insert into public.town_versions (town_id, version, state, saved_at)
  values (current_town.id, current_town.version, current_town.state, current_town.updated_at)
  on conflict (town_id, version) do nothing;
  if not exists (select 1 from public.town_versions
    where town_id = p_town_id and version = current_town.version and state = current_town.state)
  then
    raise exception 'invalid_save: current town and its history disagree';
  end if;

  restored_coins := case when jsonb_typeof(checkpoint -> 'coins') = 'number'
    then (checkpoint ->> 'coins')::numeric else current_town.coins end;
  -- Only this verified restore path may adjust a resident wallet. An arbitrary save
  -- or directly inserted checkpoint version never creates a resident adjustment.
  -- Use a real numeric profile balance from the target snapshot, if one exists for
  -- an unambiguous resident UUID and its numeric ID. Missing legacy values do not
  -- become invented opening balances.
  for v_wallet in
    select * from public.town_resident_wallets where town_id=p_town_id for update
  loop
    v_target := null;
    begin
      v_key := pigcity_private.store_pig_key(checkpoint,v_wallet.pig_tracking_id);
      v_target := pigcity_private.store_checkpoint_number(
        checkpoint #> array['pigLife','residents',v_key,'coins'],null,0,9007199254740991,false);
    exception when raise_exception then
      if sqlerrm not like 'invalid_resident:%' and sqlerrm not like 'invalid_save:%' then raise; end if;
      v_target := null;
    end;
    if v_target is null or not (v_wallet.balance_coins between 0 and 9007199254740991) then continue; end if;
    -- A malformed historical local mirror must not prevent recovery of the save.
    -- Current validated operations can repair a missing (rather than corrupt) mirror.
    begin
      checkpoint := pigcity_private.resident_wallet_checkpoint(checkpoint,v_key,v_wallet.pig_tracking_id,
        v_wallet.opening_balance_coins,v_target);
    exception when raise_exception then
      if sqlerrm not like 'invalid_save:%' then raise; end if;
    end;
    -- A historical snapshot may predate acknowledgment of an award that already
    -- committed. Its original intent stays in that snapshot, but the new restored
    -- copy must not offer the settled operation as a fresh pending award.
    if exists(select 1 from public.town_resident_wallet_operations o where o.town_id=p_town_id
      and o.pig_tracking_id=v_wallet.pig_tracking_id and o.operation_id::text =
        checkpoint #>> array['pigLife','residents',v_key,'pendingWalletAward','id']) then
      checkpoint := checkpoint #- array['pigLife','residents',v_key,'pendingWalletAward'];
    end if;
    if v_wallet.balance_coins<>v_target then
      v_wallet_changes := v_wallet_changes || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
        'pig_tracking_id',v_wallet.pig_tracking_id,'balance_before',v_wallet.balance_coins,'balance_after',v_target));
    end if;
  end loop;
  v_result_version := public.save_town(
    p_town_id, p_expected_version, checkpoint,
    case when jsonb_typeof(checkpoint -> 'townName') = 'string'
      then nullif(left(checkpoint ->> 'townName', 40), '') end,
    jsonb_array_length(checkpoint -> 'pigs'),
    jsonb_array_length(checkpoint -> 'buildings'),
    least(2147483647, greatest(-2147483648, round(restored_coins)))::int,
    current_town.device, 'restore'
  );
  if pg_catalog.jsonb_typeof(checkpoint->'time')='number' then
    v_simulation_time := (checkpoint->'time')::numeric;
    if not (v_simulation_time>=0 and v_simulation_time<1e15) then v_simulation_time := null; end if;
  end if;
  for v_change in select item from pg_catalog.jsonb_array_elements(v_wallet_changes) a(item)
  loop
    v_pig := (v_change->>'pig_tracking_id')::uuid;
    v_delta := (v_change->>'balance_after')::numeric-(v_change->>'balance_before')::numeric;
    v_transaction := gen_random_uuid();
    v_operation := gen_random_uuid();
    v_account_code := pigcity_private.ensure_resident_wallet_account(p_town_id,v_pig);
    update public.town_resident_wallets set balance_coins=(v_change->>'balance_after')::numeric,updated_at=clock_timestamp()
      where town_id=p_town_id and pig_tracking_id=v_pig;
    v_receipt := v_change || pg_catalog.jsonb_build_object('kind','checkpoint_restore_adjustment','domain','resident_wallet',
      'town_id',p_town_id,'transaction_id',v_transaction,'operation_id',v_operation,
      'source_version',p_version,'expected_version',p_expected_version,'result_version',v_result_version,
      'balance_delta',v_delta);
    insert into public.town_ledger_transactions(town_id,transaction_id,operation_id,actor_id,kind,ruleset_version,
      expected_version,result_version,simulation_time,receipt)
    values(p_town_id,v_transaction,v_operation,auth.uid(),'checkpoint_restore_adjustment',1,p_expected_version,
      v_result_version,v_simulation_time,v_receipt);
    insert into public.town_ledger_entries(town_id,transaction_id,line_number,account_code,amount)
    values(p_town_id,v_transaction,1,v_account_code,v_delta),
      (p_town_id,v_transaction,2,'checkpoint_restore_adjustment',-v_delta);
  end loop;
  return v_result_version;
end;
$$;


revoke all on function public.restore_town(uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.restore_town(uuid,integer,integer) to authenticated;
comment on function public.restore_town(uuid,integer,integer) is
  'Validates only the owner''s stored target checkpoint at the expected version; restores it as a new checkpoint and reconciles explicit initialized resident-wallet balances with balanced adjustment entries.';

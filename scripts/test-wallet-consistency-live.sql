-- Authorized rollback-only verification after wallet/store/restore consistency repair.
begin;
insert into auth.users(id,email) values
  ('f7800007-1111-4111-8111-111111111111','pigcity-wallet-a@example.invalid'),
  ('f7800007-2222-4222-8222-222222222222','pigcity-wallet-b@example.invalid');
insert into public.towns(id,player_id,name,state,coins,pig_count,building_count) values
  ('f7800007-3333-4333-8333-333333333333','f7800007-1111-4111-8111-111111111111','Wallet fixture',
  '{"schema":8,"coins":100,"clock":240,"time":30,"pigs":[{"id":1,"trackingId":"f7800007-4444-4444-8444-444444444444"},{"id":2,"trackingId":"f7800007-5555-4555-8555-555555555555"}],"buildings":[],"city":[{"type":"misomarket","trackingId":"f7800007-6666-4666-8666-666666666666","x":1,"y":1}],"pigLife":{"residents":{"1":{"coins":20,"meals":40,"joy":50},"2":{"coins":15}}}}'::jsonb,100,2,1);
set local role authenticated;
select set_config('request.jwt.claim.sub','f7800007-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"sub":"f7800007-1111-4111-8111-111111111111","role":"authenticated"}',true);
do $$
declare
  town uuid:='f7800007-3333-4333-8333-333333333333';
  pig uuid:='f7800007-4444-4444-8444-444444444444';
  second_pig uuid:='f7800007-5555-4555-8555-555555555555';
  shop uuid:='f7800007-6666-4666-8666-666666666666';
  grant_id uuid:='f7800007-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  sku text:='grocery_gala_apples_96c0625f8dd7f180';
  r jsonb;
  v integer;
begin
  r:=public.grant_town_resident_wallet(town,1,grant_id,pig,12,'wage',30);
  if (r->>'profile_coins_after')::numeric<>32 or (r->>'town_coins_after')::numeric<>88
    or (r->>'pay_day')::integer<>2 or (r->>'today_pay_after')::integer<>12
    or public.grant_town_resident_wallet(town,1,grant_id,pig,12,'wage',30)<>r||'{"replayed":true}'::jsonb
  then raise exception 'Wage receipt, funded balance or retry failed'; end if;
  if (select state #>> array['pigLife','wallets',pig::text,'balance'] from public.towns where id=town)<>'32'
    or (select quantity from public.town_resource_balances where town_id=town and resource='coins')<>88
  then raise exception 'Wage checkpoint/wallet mirror failed'; end if;
  begin
    perform public.grant_town_resident_wallet(town,2,gen_random_uuid(),pig,79,'reward',30);
    raise exception 'daily limit bypassed';
  exception when raise_exception then if sqlerrm not like 'daily_pay_limit:%' then raise; end if; end;
  r:=public.grant_town_resident_wallet(town,2,gen_random_uuid(),pig,3,'reward',31);
  if (r->>'profile_coins_after')::numeric<>35 or (r->>'town_coins_after')::numeric<>88 then raise exception 'Reward issuance failed'; end if;
  r:=public.purchase_town_store_product(town,3,gen_random_uuid(),pig,shop,sku,32);
  if (r->>'profile_coins_after')::numeric<>32 then raise exception 'Shared wallet store debit failed'; end if;
  r:=public.spend_town_resident_wallet(town,4,gen_random_uuid(),second_pig,'store_revenue','merchant_item',1,2,33);
  if (r->>'balance_after')::numeric<>13 then raise exception 'First generic spend account creation failed'; end if;
  if exists(select 1 from public.town_ledger_entries where town_id=town group by transaction_id having sum(amount)<>0 or count(*)<>2)
    or (select count(*) from public.town_ledger_transactions where town_id=town)<>4
  then raise exception 'Wallet and store ledger postings are not balanced'; end if;
  v:=public.restore_town(town,1,5);
  if (select balance_coins from public.town_resident_wallets where town_id=town and pig_tracking_id=pig)<>20
    or (select balance_coins from public.town_resident_wallets where town_id=town and pig_tracking_id=second_pig)<>15
    or (select count(*) from public.town_ledger_transactions t where t.town_id=town and t.receipt->>'domain'='resident_wallet')<>2
    or exists(select 1 from public.town_ledger_entries where town_id=town group by transaction_id having sum(amount)<>0)
  then raise exception 'Explicit wallet restore adjustments failed'; end if;
  perform set_config('request.jwt.claim.sub','f7800007-2222-4222-8222-222222222222',true);
  perform set_config('request.jwt.claims','{"sub":"f7800007-2222-4222-8222-222222222222","role":"authenticated"}',true);
  if exists(select 1 from public.town_resident_wallets) then raise exception 'Wallet owner isolation failed'; end if;
  begin
    perform public.restore_town(town,1,v);
    raise exception 'other owner restore accepted';
  exception when raise_exception then if sqlerrm not like 'not_found:%' then raise; end if; end;
end $$;
reset role;
do $$
begin
  if has_function_privilege('anon','public.restore_town(uuid,integer,integer)','EXECUTE')
    or has_function_privilege('anon','public.grant_town_resident_wallet(uuid,integer,uuid,uuid,integer,text,numeric)','EXECUTE')
    or has_function_privilege('authenticated','pigcity_private.ensure_resident_wallet_account(uuid,uuid)','EXECUTE')
    or has_table_privilege('anon','public.town_resident_wallets','SELECT') then raise exception 'Wallet ACL failed'; end if;
end $$;
rollback;
select 'PASS rollback-only resident wallet, ledger and restore' verification,
  (select count(*) from auth.users where id in ('f7800007-1111-4111-8111-111111111111','f7800007-2222-4222-8222-222222222222')) residual_accounts,
  (select count(*) from public.towns where id='f7800007-3333-4333-8333-333333333333') residual_towns,
  (select count(*) from public.town_ledger_transactions where town_id='f7800007-3333-4333-8333-333333333333') residual_ledger;

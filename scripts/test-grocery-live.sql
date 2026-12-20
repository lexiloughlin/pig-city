-- Authorized project administrator only, after the grocery and resident wallet migrations.
-- All synthetic accounts, purchases, inventory uses and replenishments are rolled back.
begin;
insert into auth.users(id,email) values
  ('f7800005-1111-4111-8111-111111111111','pigcity-grocery-a@example.invalid'),
  ('f7800005-2222-4222-8222-222222222222','pigcity-grocery-b@example.invalid');
insert into public.towns(id,player_id,name,state,coins,pig_count,building_count) values
  ('f7800005-3333-4333-8333-333333333333','f7800005-1111-4111-8111-111111111111','Grocery fixture',
  '{"schema":8,"coins":100,"hay":12,"water":12,"veg":6,"clock":0,"time":0,"pigs":[{"id":1,"name":"Fixture pig","trackingId":"f7800005-4444-4444-8444-444444444444"},{"id":2,"name":"No funds","trackingId":"f7800005-8888-4888-8888-888888888888"}],"buildings":[{"type":"store","trackingId":"f7800005-5555-4555-8555-555555555555","x":1,"y":1},{"type":"mochibakery","trackingId":"f7800005-6666-4666-8666-666666666666","x":4,"y":1}],"city":[{"type":"misomarket","trackingId":"f7800005-7777-4777-8777-777777777777","x":1,"y":1}],"pigLife":{"residents":{"1":{"coins":40,"meals":40,"joy":50,"water":45},"2":{"coins":0,"meals":40,"joy":50,"water":45}}}}'::jsonb,100,2,3);
insert into public.city_shares(id,owner_id,name,state) values
  ('f7800005-9999-4999-8999-999999999999','f7800005-1111-4111-8111-111111111111','Old share with private inventory',
   '{"pigs":[],"buildings":[],"city":[],"storeV1":{"pigs":{"secret":1},"moves":[{"private":true}]},"postV1":{"mail":["private"]},"coins":100}'::jsonb);

set local role authenticated;
select set_config('request.jwt.claim.sub','f7800005-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"sub":"f7800005-1111-4111-8111-111111111111","role":"authenticated"}',true);
do $$
declare
  town uuid := 'f7800005-3333-4333-8333-333333333333';
  pig uuid := 'f7800005-4444-4444-8444-444444444444';
  store_id uuid := 'f7800005-5555-4555-8555-555555555555';
  bakery uuid := 'f7800005-6666-4666-8666-666666666666';
  city_shop uuid := 'f7800005-7777-4777-8777-777777777777';
  apple public.grocery_product_definitions%rowtype;
  beverage public.grocery_product_definitions%rowtype;
  purchase_id uuid := 'f7800005-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  consume_id uuid := 'f7800005-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  restock_id uuid := 'f7800005-cccc-4ccc-8ccc-cccccccccccc';
  receipt jsonb;
  retry jsonb;
  checkpoint jsonb;
  current_version integer;
  restored_version integer;
  missing_profile_version integer;
  expected_coins numeric;
begin
  select * into strict apple from public.grocery_product_definitions where sku='grocery_gala_apples_96c0625f8dd7f180';
  select * into strict beverage from public.grocery_product_definitions where department='Beverages' and water_boost>0 order by source_row limit 1;
  if (select count(*) from public.grocery_product_definitions) <> 1510
    or apple.display_name <> 'Gala apples' or apple.department <> 'Produce' or apple.category <> 'Apples' or apple.unit <> 'lb' or apple.source_row <> 5
    or exists(select 1 from public.town_resident_inventory) or exists(select 1 from public.town_store_inventory)
  then raise exception 'Grocery catalog or sparse older checkpoint failed'; end if;

  receipt:=public.purchase_town_store_product(town,1,purchase_id,pig,city_shop,apple.sku,10);
  expected_coins:=40-apple.price_coins;
  if (receipt->>'result_version')::integer<>2 or (receipt->>'profile_coins_after')::numeric<>expected_coins
    or (receipt->>'profile_meals_after')::numeric<>40 or (receipt->>'profile_joy_after')::numeric<>50
    or (receipt->>'profile_water_after')::numeric<>45 or (receipt->>'shop_stock_after')::integer<>apple.initial_stock-1
    or (receipt->>'bag_quantity_after')::integer<>1 or (receipt->>'replayed')::boolean
  then raise exception 'City grocery purchase receipt failed'; end if;
  retry:=public.purchase_town_store_product(town,1,purchase_id,pig,city_shop,apple.sku,10);
  if retry<>receipt||'{"replayed":true}'::jsonb then raise exception 'Grocery purchase retry failed'; end if;
  select state into strict checkpoint from public.towns where id=town;
  if checkpoint->'storeV1'->'version'<>'1'::jsonb or jsonb_array_length(checkpoint->'storeV1'->'moves')<>1
    or (checkpoint->'pigLife'->'residents'->'1'->>'coins')::numeric<>expected_coins
    or (select balance_coins from public.town_resident_wallets where town_id=town and pig_tracking_id=pig)<>expected_coins
    or (select quantity from public.town_resident_inventory where town_id=town and pig_tracking_id=pig and sku=apple.sku)<>1
    or (select quantity from public.town_store_inventory where town_id=town and shop_tracking_id=city_shop and sku=apple.sku)<>apple.initial_stock-1
  then raise exception 'Purchase checkpoint, wallet or inventory projection mismatch'; end if;
  begin
    perform public.purchase_town_store_product(town,1,purchase_id,pig,city_shop,beverage.sku,10);
    raise exception 'conflicting purchase was accepted';
  exception when raise_exception then if sqlerrm not like 'idempotency_conflict:%' then raise; end if; end;
  begin
    perform public.purchase_town_store_product(town,1,purchase_id,pig,city_shop,apple.sku,11);
    raise exception 'conflicting timestamp accepted';
  exception when raise_exception then if sqlerrm not like 'idempotency_conflict:%' then raise; end if; end;
  begin
    perform public.purchase_town_store_product(town,1,gen_random_uuid(),pig,city_shop,apple.sku,10);
    raise exception 'stale purchase accepted';
  exception when raise_exception then if sqlerrm not like 'conflict:%' then raise; end if; end;
  begin
    perform public.purchase_town_store_product(town,2,gen_random_uuid(),pig,city_shop,apple.sku,'NaN'::numeric);
    raise exception 'invalid simulation time accepted';
  exception when raise_exception then if sqlerrm not like 'invalid_store_purchase:%' then raise; end if; end;
  begin
    perform public.purchase_town_store_product(town,2,gen_random_uuid(),pig,bakery,apple.sku,10);
    raise exception 'wrong grocery shop accepted';
  exception when raise_exception then if sqlerrm not like 'invalid_shop:%' then raise; end if; end;
  begin
    perform public.purchase_town_store_product(town,2,gen_random_uuid(),gen_random_uuid(),city_shop,apple.sku,10);
    raise exception 'unknown resident accepted';
  exception when raise_exception then if sqlerrm not like 'invalid_resident:%' then raise; end if; end;
  begin
    perform public.purchase_town_store_product(town,2,gen_random_uuid(),'f7800005-8888-4888-8888-888888888888',city_shop,apple.sku,10);
    raise exception 'insufficient funds accepted';
  exception when raise_exception then if sqlerrm not like 'insufficient_funds:%' then raise; end if; end;
  begin
    -- This block deliberately rolls back its modified checkpoint after refusing the malformed stock.
    perform public.save_town(town,2,jsonb_set(checkpoint,array['storeV1','shops',city_shop::text,apple.sku],'1e100'::jsonb),p_coins=>100);
    begin
      perform public.purchase_town_store_product(town,3,gen_random_uuid(),pig,city_shop,apple.sku,10);
      raise exception 'malformed stock accepted';
    exception when raise_exception then if sqlerrm not like 'invalid_save:%' then raise; end if; end;
    raise exception 'fixture rollback malformed stock';
  exception when raise_exception then if sqlerrm <> 'fixture rollback malformed stock' then raise; end if; end;

  receipt:=public.consume_town_store_product(town,2,consume_id,pig,apple.sku,12);
  if (receipt->>'bag_quantity_after')::integer<>0 or (receipt->>'profile_meals_after')::numeric<>40+apple.meal_boost
    or (receipt->>'profile_joy_after')::numeric<>50+apple.joy_boost or (receipt->>'profile_coins_after')::numeric<>expected_coins
    or (select count(*) from public.town_ledger_transactions where town_id=town)<>1
  then raise exception 'Grocery use or currency preservation failed'; end if;
  retry:=public.consume_town_store_product(town,2,consume_id,pig,apple.sku,12);
  if retry<>receipt||'{"replayed":true}'::jsonb then raise exception 'Grocery consumption retry failed'; end if;
  begin
    perform public.consume_town_store_product(town,3,gen_random_uuid(),pig,apple.sku,13);
    raise exception 'empty inventory accepted';
  exception when raise_exception then if sqlerrm not like 'empty_inventory:%' then raise; end if; end;

  begin
    select state into strict checkpoint from public.towns where id=town;
    perform public.save_town(town,3,jsonb_set(checkpoint,'{coins}','0'::jsonb),p_coins=>0);
    begin
      perform public.restock_town_grocery_product(town,4,gen_random_uuid(),city_shop,apple.sku,14);
      raise exception 'insufficient town funds accepted';
    exception when raise_exception then if sqlerrm not like 'insufficient_funds:%' then raise; end if; end;
    raise exception 'fixture rollback depleted town';
  exception when raise_exception then if sqlerrm <> 'fixture rollback depleted town' then raise; end if; end;

  receipt:=public.restock_town_grocery_product(town,3,restock_id,city_shop,apple.sku,14);
  if (receipt->>'quantity')::integer<>1 or (receipt->>'amount')::numeric<>apple.unit_cost_coins
    or (receipt->>'town_coins_after')::numeric<>100-apple.unit_cost_coins
    or (receipt->>'shop_stock_after')::integer<>apple.initial_stock
  then raise exception 'Wholesale replenishment receipt failed'; end if;
  retry:=public.restock_town_grocery_product(town,3,restock_id,city_shop,apple.sku,14);
  if retry<>receipt||'{"replayed":true}'::jsonb then raise exception 'Grocery replenishment retry failed'; end if;
  begin
    perform public.restock_town_grocery_product(town,4,gen_random_uuid(),city_shop,apple.sku,15);
    raise exception 'full stock replenishment accepted';
  exception when raise_exception then if sqlerrm not like 'stock_full:%' then raise; end if; end;

  receipt:=public.purchase_town_store_product(town,4,gen_random_uuid(),pig,store_id,beverage.sku,16);
  expected_coins:=expected_coins-beverage.price_coins;
  if (receipt->>'profile_water_after')::numeric<>45 or (receipt->>'profile_coins_after')::numeric<>expected_coins
  then raise exception 'Beverage purchase changed thirst or wallet incorrectly'; end if;
  receipt:=public.consume_town_store_product(town,5,gen_random_uuid(),pig,beverage.sku,17);
  if (receipt->>'profile_water_after')::numeric<>least(100,45+beverage.water_boost)
    or (receipt->>'profile_coins_after')::numeric<>expected_coins
  then raise exception 'Beverage hydration failed'; end if;

  receipt:=public.purchase_town_store_product(town,6,gen_random_uuid(),pig,bakery,'berry_bun',18);
  expected_coins:=expected_coins-4;
  if (receipt->>'profile_meals_after')::numeric<>least(100,40+apple.meal_boost+25)
    or (receipt->>'profile_coins_after')::numeric<>expected_coins
  then raise exception 'Legacy immediate use effect or wallet failed'; end if;
  receipt:=public.consume_town_store_product(town,7,gen_random_uuid(),pig,'berry_bun',19);
  if (receipt->>'profile_meals_after')::numeric<>least(100,40+apple.meal_boost+50)
  then raise exception 'Legacy consumption effect failed'; end if;
  current_version := (receipt->>'result_version')::integer;
  if (select count(*) from public.town_store_operations where town_id=town)<>3
    or (select count(*) from public.town_store_consumptions where town_id=town)<>3
    or (select count(*) from public.town_grocery_restock_operations where town_id=town)<>1
    or (select count(*) from public.town_ledger_transactions where town_id=town)<>4
    or exists(select 1 from public.town_ledger_entries where town_id=town group by transaction_id having count(*)<>2 or sum(amount)<>0)
    or not exists(select 1 from public.town_ledger_entries e join public.town_ledger_transactions t using(town_id,transaction_id)
      where t.operation_id=restock_id and e.account_code='town_wallet' and e.amount=-apple.unit_cost_coins)
    or not exists(select 1 from public.town_ledger_entries e join public.town_ledger_transactions t using(town_id,transaction_id)
      where t.operation_id=restock_id and e.account_code='market_supplier' and e.amount=apple.unit_cost_coins)
  then raise exception 'Grocery operation history or balanced ledger failed'; end if;

  restored_version:=public.restore_town(town,1,current_version);
  if exists(select 1 from public.town_store_inventory where town_id=town and sku=apple.sku)
    or exists(select 1 from public.town_resident_inventory where town_id=town and sku in (apple.sku,beverage.sku))
    or (select count(*) from public.town_store_consumptions where town_id=town)<>3
    or (select count(*) from public.town_grocery_restock_operations where town_id=town)<>1
    or (select balance_coins from public.town_resident_wallets where town_id=town and pig_tracking_id=pig)<>40
    or not exists(select 1 from public.town_ledger_transactions t where t.town_id=town
      and t.kind='checkpoint_restore_adjustment' and t.receipt->>'domain'='resident_wallet'
      and (t.receipt->>'balance_delta')::numeric=40-expected_coins)
  then raise exception 'Restored sparse inventory or retained history failed'; end if;
  restored_version:=public.restore_town(town,current_version,restored_version);
  if (select quantity from public.town_store_inventory where town_id=town and shop_tracking_id=city_shop and sku=apple.sku)<>apple.initial_stock
    or (select quantity from public.town_resident_inventory where town_id=town and pig_tracking_id=pig and sku=apple.sku)<>0
    or (select balance_coins from public.town_resident_wallets where town_id=town and pig_tracking_id=pig)<>expected_coins
  then raise exception 'Restore to grocery checkpoint did not reconcile inventory'; end if;
  select state into strict checkpoint from public.towns where id=town;
  missing_profile_version:=public.save_town(town,restored_version,checkpoint-'pigLife',p_coins=>100-apple.unit_cost_coins);
  restored_version:=public.restore_town(town,restored_version,missing_profile_version);
  restored_version:=public.restore_town(town,missing_profile_version,restored_version);
  if (select balance_coins from public.town_resident_wallets where town_id=town and pig_tracking_id=pig)<>expected_coins
  then raise exception 'Missing legacy profile fabricated a wallet adjustment'; end if;
  begin
    perform public.purchase_town_store_product(town,restored_version,gen_random_uuid(),pig,city_shop,apple.sku,20);
    raise exception 'missing-profile restored wallet accepted';
  exception when raise_exception then if sqlerrm not like 'wallet_conflict:%' then raise; end if; end;

  perform set_config('request.jwt.claim.sub','f7800005-2222-4222-8222-222222222222',true);
  perform set_config('request.jwt.claims','{"sub":"f7800005-2222-4222-8222-222222222222","role":"authenticated"}',true);
  if exists(select 1 from public.town_store_operations) or exists(select 1 from public.town_store_consumptions)
    or exists(select 1 from public.town_grocery_restock_operations) or exists(select 1 from public.town_resident_inventory)
    or exists(select 1 from public.town_store_inventory)
  then raise exception 'Grocery owner isolation failed'; end if;
  begin
    perform public.purchase_town_store_product(town,1,purchase_id,pig,city_shop,apple.sku,10);
    raise exception 'other owner purchase accepted';
  exception when raise_exception then if sqlerrm not like 'not_found:%' then raise; end if; end;
  begin
    perform public.consume_town_store_product(town,2,consume_id,pig,apple.sku,12);
    raise exception 'other owner consumption accepted';
  exception when raise_exception then if sqlerrm not like 'not_found:%' then raise; end if; end;
  begin
    perform public.restock_town_grocery_product(town,3,restock_id,city_shop,apple.sku,14);
    raise exception 'other owner replenishment accepted';
  exception when raise_exception then if sqlerrm not like 'not_found:%' then raise; end if; end;
end $$;

reset role;
do $$
begin
  if not has_table_privilege('anon','public.grocery_product_definitions','SELECT')
    or has_table_privilege('anon','public.grocery_product_definitions','INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated','public.grocery_product_definitions','INSERT,UPDATE,DELETE')
    or has_table_privilege('anon','public.town_store_consumptions','SELECT')
    or has_table_privilege('anon','public.town_grocery_restock_operations','SELECT')
    or has_function_privilege('anon','public.purchase_town_store_product(uuid,integer,uuid,uuid,uuid,text,numeric)','EXECUTE')
    or has_function_privilege('anon','public.consume_town_store_product(uuid,integer,uuid,uuid,text,numeric)','EXECUTE')
    or has_function_privilege('anon','public.restock_town_grocery_product(uuid,integer,uuid,uuid,text,numeric)','EXECUTE')
    or not has_function_privilege('authenticated','public.consume_town_store_product(uuid,integer,uuid,uuid,text,numeric)','EXECUTE')
    or not has_function_privilege('authenticated','public.restock_town_grocery_product(uuid,integer,uuid,uuid,text,numeric)','EXECUTE')
  then raise exception 'Grocery catalog or operation privilege failure'; end if;
  if not exists(select 1 from public.city_shares where id='f7800005-9999-4999-8999-999999999999' and state ? 'storeV1' and state ? 'postV1')
  then raise exception 'Stored share was rewritten'; end if;
end $$;
set local role anon;
do $$
begin
  if (public.get_shared_city('f7800005-9999-4999-8999-999999999999')->'state') is distinct from
    '{"pigs":[],"buildings":[],"city":[],"coins":100}'::jsonb
  then raise exception 'Public share did not redact only private inventory and mail'; end if;
end $$;
reset role;
rollback;
select 'PASS rollback-only grocery catalog, purchase, consumption and replenishment' as verification,
  (select count(*) from auth.users where id in ('f7800005-1111-4111-8111-111111111111','f7800005-2222-4222-8222-222222222222')) as residual_accounts,
  (select count(*) from public.towns where id='f7800005-3333-4333-8333-333333333333') as residual_towns,
  (select count(*) from public.town_ledger_transactions where town_id='f7800005-3333-4333-8333-333333333333') as residual_ledger;

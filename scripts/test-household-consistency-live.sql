-- Authorized administrator only; synthetic household operations roll back.
begin;
insert into auth.users(id,email) values
  ('f7800008-1111-4111-8111-111111111111','pigcity-household-a@example.invalid'),
  ('f7800008-2222-4222-8222-222222222222','pigcity-household-b@example.invalid');
insert into public.towns(id,player_id,name,state,coins,pig_count,building_count) values
  ('f7800008-3333-4333-8333-333333333333','f7800008-1111-4111-8111-111111111111','Household fixture',
  '{"schema":8,"coins":20,"pigs":[{"id":1,"name":"Mochi","joy":70,"trackingId":"f7800008-4444-4444-8444-444444444444","homeId":"f7800008-5555-4555-8555-555555555555"}],"buildings":[{"type":"hutch","x":1,"y":1,"lvl":1,"trackingId":"f7800008-5555-4555-8555-555555555555"},{"type":"hutch","x":4,"y":1,"lvl":1,"trackingId":"f7800008-6666-4666-8666-666666666666"}],"city":[],"households":{"assignments":[{"pigTrackingId":"f7800008-4444-4444-8444-444444444444","propertyTrackingId":"f7800008-5555-4555-8555-555555555555","role":"resident"}],"upkeep":[{"propertyTrackingId":"f7800008-6666-4666-8666-666666666666","cleanliness":50,"maintenance":50,"taxOwedCoins":8,"taxPaidThroughDay":2}],"chores":[{"choreId":"f7800008-7777-4777-8777-777777777777","pigTrackingId":"f7800008-4444-4444-8444-444444444444","propertyTrackingId":"f7800008-6666-4666-8666-666666666666","choreKey":"sweep","gameDay":3,"completed":false,"completedAt":null}],"taxes":[{"assessmentId":"f7800008-8888-4888-8888-888888888888","propertyTrackingId":"f7800008-6666-4666-8666-666666666666","gameDay":3,"amountCoins":3,"status":"owed","paidAt":null},{"assessmentId":"f7800008-9999-4999-8999-999999999999","propertyTrackingId":"f7800008-6666-4666-8666-666666666666","gameDay":4,"amountCoins":5,"status":"owed","paidAt":null}]}}'::jsonb,20,1,2);
set local role authenticated;
select set_config('request.jwt.claim.sub','f7800008-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"sub":"f7800008-1111-4111-8111-111111111111","role":"authenticated"}',true);
do $$
declare
  town uuid:='f7800008-3333-4333-8333-333333333333';
  pig uuid:='f7800008-4444-4444-8444-444444444444';
  property uuid:='f7800008-6666-4666-8666-666666666666';
  chore uuid:='f7800008-7777-4777-8777-777777777777';
  tax1 uuid:='f7800008-8888-4888-8888-888888888888';
  tax2 uuid:='f7800008-9999-4999-8999-999999999999';
  move_op uuid:='f7800008-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  chore_op uuid:='f7800008-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  pay_op uuid:='f7800008-cccc-4ccc-8ccc-cccccccccccc';
  r jsonb;
begin
  r:=public.assign_town_household(town,1,move_op,pig,property,'owner');
  if r->>'home_id'<>property::text or r->'assignment'->>'role'<>'owner'
    or (select state #>> '{pigs,0,homeId}' from public.towns where id=town)<>property::text
    or public.assign_town_household(town,1,move_op,pig,property,'owner')<>r||'{"replayed":true}'::jsonb
  then raise exception 'Canonical household move or retry failed'; end if;
  begin
    perform public.assign_town_household(town,1,move_op,pig,property,'resident');
    raise exception 'changed assignment role accepted';
  exception when raise_exception then if sqlerrm not like 'idempotency_conflict:%' then raise; end if; end;
  r:=public.complete_town_household_chore(town,2,chore_op,chore,pig,property,'sweep',3,'2026-12-20T07:00:00Z');
  if (r->'chore'->>'completed')::boolean is not true or (r->'household_upkeep'->>'cleanliness')::numeric<>68
    or (r->>'pig_joy_after')::numeric<>76 or public.complete_town_household_chore(town,2,chore_op,chore,pig,property,'sweep',3,'2026-12-20T07:00:00Z')<>r||'{"replayed":true}'::jsonb
  then raise exception 'Chore receipt or retry failed'; end if;
  r:=public.pay_town_property_tax(town,3,pay_op,tax1,property,3,240);
  if (r->>'coins_after')::numeric<>17 or (r->'household_upkeep'->>'taxOwedCoins')::numeric<>5
    or not exists(select 1 from public.town_property_tax_assessments where town_id=town and assessment_id=tax2 and status='owed')
    or public.pay_town_property_tax(town,3,pay_op,tax1,property,3,240)<>r||'{"replayed":true}'::jsonb
  then raise exception 'Single-assessment tax debit or retry failed'; end if;
  r:=public.pay_town_property_tax(town,4,gen_random_uuid(),tax2,property,4,480);
  if (r->>'coins_after')::numeric<>12 or (r->'household_upkeep'->>'taxOwedCoins')::numeric<>0
    or (select count(*) from public.town_property_tax_assessments where town_id=town and status='paid')<>2
    or (select sum(amount) from public.town_ledger_entries where town_id=town and account_code='town_wallet')<>-8
    or (select sum(amount) from public.town_ledger_entries where town_id=town and account_code='property_tax_revenue')<>8
    or exists(select 1 from public.town_ledger_entries where town_id=town group by transaction_id having sum(amount)<>0)
  then raise exception 'Remaining assessment settlement or balanced tax ledger failed'; end if;
  perform set_config('request.jwt.claim.sub','f7800008-2222-4222-8222-222222222222',true);
  perform set_config('request.jwt.claims','{"sub":"f7800008-2222-4222-8222-222222222222","role":"authenticated"}',true);
  if exists(select 1 from public.town_household_operations) or exists(select 1 from public.town_property_tax_assessments)
  then raise exception 'Household owner isolation failed'; end if;
end $$;
reset role;
do $$
begin
  if has_table_privilege('anon','public.town_household_operations','SELECT')
    or has_function_privilege('anon','public.assign_town_household(uuid,integer,uuid,uuid,uuid,text)','EXECUTE')
    or has_function_privilege('anon','public.pay_town_property_tax(uuid,integer,uuid,uuid,uuid,integer,numeric)','EXECUTE')
  then raise exception 'Household grants failed'; end if;
end $$;
rollback;
select 'PASS rollback-only household move, chores and individual assessments' verification,
  (select count(*) from auth.users where id in ('f7800008-1111-4111-8111-111111111111','f7800008-2222-4222-8222-222222222222')) residual_accounts,
  (select count(*) from public.towns where id='f7800008-3333-4333-8333-333333333333') residual_towns,
  (select count(*) from public.town_ledger_transactions where town_id='f7800008-3333-4333-8333-333333333333') residual_ledger;

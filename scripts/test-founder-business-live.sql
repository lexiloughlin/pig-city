-- Rollback-only owner, history, save and restore check. Reserved synthetic IDs never remain in the target.
begin;
insert into auth.users(id,email) values
  ('f7810000-1111-4111-8111-111111111111','founder-management-probe@example.invalid'),
  ('f7810000-2222-4222-8222-222222222222','founder-management-other@example.invalid');
select set_config('pigcity_founder_probe.state', $state${"schema":8,"coins":50,"hay":10,"water":10,"veg":10,"clock":0,"time":0,"pigs":[{"id":7,"name":"Founder Probe","mainPig":"device-probe","preset_code":"lexi_founder_v1","trackingId":"f7810000-3333-4333-8333-333333333333","age":100,"food":80,"water":80,"joy":90,"health":100}],"buildings":[{"type":"hay","x":4,"y":4,"trackingId":"f7810000-4444-4444-8444-444444444444","lvl":1,"founderManager":{"version":1,"assignment_id":"f7810000-5555-4555-8555-555555555555","manager_tracking_id":"f7810000-3333-4333-8333-333333333333","manager_citizen_id":7,"preset_code":"lexi_founder_v1","rate_bps":1000,"day":1,"time":0,"created_at":"2026-12-20T05:00:00.000Z"}}],"city":[],"park":{"rides":[]},"poops":[]}$state$,true);
insert into public.towns(id,player_id,name,state,version,pig_count,building_count,coins) values
 ('f7810000-6666-4666-8666-666666666666','f7810000-1111-4111-8111-111111111111','Management Probe',current_setting('pigcity_founder_probe.state')::jsonb,1,1,1,50);
set local role authenticated;
select set_config('request.jwt.claim.sub','f7810000-1111-4111-8111-111111111111',true);
do $$
declare t uuid:='f7810000-6666-4666-8666-666666666666'; st jsonb:=current_setting('pigcity_founder_probe.state')::jsonb;
  ev jsonb:=$event$[{"id":"f7810000-7777-4777-8777-777777777777","town_id":"f7810000-8888-4888-8888-888888888888","kind":"founder_productivity","entity_id":"f7810000-3333-4333-8333-333333333333","game_day":1,"game_time":5,"occurred_at":"2026-12-20T05:00:05.000Z","data":{"founder_assignment_id":"f7810000-5555-4555-8555-555555555555","founder_manager_id":"f7810000-3333-4333-8333-333333333333","founder_citizen_id":7,"building_id":"f7810000-4444-4444-8444-444444444444","founder_mode":"harvest","founder_rate_bps":1000,"founder_units":1,"product":"hay"}}]$event$::jsonb;
begin
  if not exists(select 1 from public.town_founder_managed_businesses where town_id=t and bonus_basis_points=1000 and identity_verification='checkpoint_reported') then raise exception 'owner management absent'; end if;
  perform public.ingest_gameplay('f7810000-8888-4888-8888-888888888888',ev,'f7810000-1111-4111-8111-111111111111');
  perform public.ingest_gameplay('f7810000-8888-4888-8888-888888888888',ev,'f7810000-1111-4111-8111-111111111111');
  if (select count(*) from public.gameplay_founder_management_history where assignment_id='f7810000-5555-4555-8555-555555555555')<>1 then raise exception 'idempotency failed'; end if;
  if public.save_town(t,1,st #- '{buildings,0,founderManager}','Management Probe',1,1,50)<>2 then raise exception 'save failed'; end if;
  if exists(select 1 from public.town_founder_managed_businesses where town_id=t) then raise exception 'released assignment still visible'; end if;
  if public.restore_town(t,1,2)<>3 then raise exception 'restore failed'; end if;
  if not exists(select 1 from public.town_founder_managed_businesses where town_id=t and assignment_id='f7810000-5555-4555-8555-555555555555') then raise exception 'assignment identity changed on restore'; end if;
  if (select state from public.towns where id=t)<>st then raise exception 'checkpoint changed'; end if;
end $$;
select set_config('request.jwt.claim.sub','f7810000-2222-4222-8222-222222222222',true);
do $$ begin
  if exists(select 1 from public.town_founder_managed_businesses where town_id='f7810000-6666-4666-8666-666666666666') or exists(select 1 from public.gameplay_founder_management_history where assignment_id='f7810000-5555-4555-8555-555555555555') then raise exception 'other owner can read founder data'; end if;
end $$;
reset role;
do $$ begin
  if has_table_privilege('anon','public.town_founder_managed_businesses','SELECT') or has_table_privilege('anon','public.gameplay_founder_management_history','SELECT') or has_table_privilege('authenticated','public.founder_business_eligible_types','INSERT,UPDATE,DELETE') then raise exception 'unexpected client grants'; end if;
end $$;
rollback;
select 'PASS rollback-only founder management, history, restore and role checks' as verification,
 (select count(*) from auth.users where id in ('f7810000-1111-4111-8111-111111111111','f7810000-2222-4222-8222-222222222222')) as residual_accounts,
 (select count(*) from public.towns where id='f7810000-6666-4666-8666-666666666666') as residual_towns;

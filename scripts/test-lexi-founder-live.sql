-- Lexi founder account probe. Entire transaction rolls back. Uses generated synthetic IDs only.
begin;
select set_config('pigcity_lexi_probe.owner',gen_random_uuid()::text,true),
       set_config('pigcity_lexi_probe.other',gen_random_uuid()::text,true),
       set_config('pigcity_lexi_probe.town',gen_random_uuid()::text,true);
do $$ begin
  if not exists(select 1 from public.character_presets where code='lexi_founder_v1' and definition_version=1 and business_productivity_bps=1000 and default_config->>'breed'='silkie') then raise exception 'Lexi catalog mismatch'; end if;
  if not has_table_privilege('anon','public.character_presets','SELECT') or has_table_privilege('anon','public.character_preset_history','SELECT') or has_table_privilege('authenticated','public.character_preset_history','INSERT,UPDATE,DELETE') or has_function_privilege('anon','public.save_main_pig(jsonb)','EXECUTE') or not has_function_privilege('authenticated','public.save_main_pig(jsonb)','EXECUTE') or has_function_privilege('anon','public.link_main_pig_to_town(uuid,bigint)','EXECUTE') then raise exception 'Lexi grants differ'; end if;
end $$;
insert into auth.users(id,email) values
 (current_setting('pigcity_lexi_probe.owner')::uuid,current_setting('pigcity_lexi_probe.owner')||'@example.invalid'),
 (current_setting('pigcity_lexi_probe.other')::uuid,current_setting('pigcity_lexi_probe.other')||'@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('pigcity_lexi_probe.owner'),true);
do $$
declare
  cfg jsonb;
  old_cfg jsonb;
  cid uuid;
begin
  select default_config into strict cfg from public.character_presets where code='lexi_founder_v1';
  old_cfg := (cfg - 'preset_code') || jsonb_build_object('name','Preset probe','equipment','{}'::jsonb);
  cid := public.save_main_pig(old_cfg);
  if (select count(*) from public.character_items where character_id=cid)<>17 then raise exception 'Ordinary wardrobe mismatch'; end if;
  if public.save_main_pig(cfg)<>cid or public.save_main_pig(cfg)<>cid then raise exception 'Preset replaced character ID'; end if;
  if (select count(*) from public.character_items where character_id=cid)<>21 or (select count(*) from public.character_preset_history where character_id=cid)<>1 then raise exception 'Grant/history duplicated'; end if;
  old_cfg := old_cfg || '{"name":"Lexi Loughlin","equipment":{"face":"glasses"}}'::jsonb;
  if public.save_main_pig(old_cfg)<>cid then raise exception 'Legacy edit replaced character'; end if;
  if not exists(select 1 from public.player_characters where id=cid and preset_code='lexi_founder_v1') or (select count(*) from public.character_equipment where character_id=cid)<>5 or (select count(*) from public.character_preset_history where character_id=cid)<>1 then raise exception 'Legacy preset or outfit lost'; end if;
  begin
    perform public.save_main_pig(cfg || '{"preset_code":"invalid_preset"}'::jsonb);
    raise exception 'Invalid preset accepted';
  exception when raise_exception then if sqlerrm <> 'invalid_character_preset' then raise; end if;
  end;
  perform set_config('pigcity_lexi_probe.char',cid::text,true);
end $$;
reset role;
insert into public.towns(id,player_id,name,state,coins,pig_count,building_count)
values(current_setting('pigcity_lexi_probe.town')::uuid,current_setting('pigcity_lexi_probe.owner')::uuid,'Lexi preset probe',
 jsonb_build_object('schema',8,'coins',80,'hay',12,'water',12,'veg',6,'buildings','[]'::jsonb,'city','[]'::jsonb,'pigs',jsonb_build_array(
    jsonb_build_object('id',21,'name','Lexi Loughlin','mainPig',current_setting('pigcity_lexi_probe.char'),'preset_code','lexi_founder_v1'),jsonb_build_object('id',22,'name','Other'))),80,2,0);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('pigcity_lexi_probe.owner'),true);
do $$
declare town uuid:=current_setting('pigcity_lexi_probe.town')::uuid;
  first_time timestamptz;
begin
  begin
    perform public.link_main_pig_to_town(town,22);
    raise exception 'Unmatched citizen accepted';
  exception when raise_exception then if sqlerrm <> 'citizen_not_linked_to_character' then raise; end if;
  end;
  perform public.link_main_pig_to_town(town,21);
  select updated_at into strict first_time from public.character_city_memberships where town_id=town and citizen_id=21;
  perform public.link_main_pig_to_town(town,21);
  if not exists(select 1 from public.character_city_memberships where town_id=town and citizen_id=21 and updated_at=first_time) then raise exception 'Retry changed membership'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('pigcity_lexi_probe.other'),true);
do $$
declare town uuid:=current_setting('pigcity_lexi_probe.town')::uuid;
begin
  if exists(select 1 from public.character_preset_history) or exists(select 1 from public.player_characters) or exists(select 1 from public.character_city_memberships) then raise exception 'Another owner reads private character data'; end if;
  begin
    perform public.link_main_pig_to_town(town,21);
    raise exception 'Another owner can link the town';
  exception when raise_exception then if sqlerrm <> 'not_your_town' then raise; end if;
  end;
end $$;
reset role;
rollback;

select 'PASS rollback-only Lexi preset identity and authorization checks' as verification;

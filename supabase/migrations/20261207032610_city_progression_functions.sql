-- City Development Pathway, part 6 of 6: reading a checkpoint, the sync function and reporting views
-- (see 20261207010000 for the design).

-- ------------------------------------------------------------------ reading a checkpoint
-- Every placed building of a checkpoint: Home Town, Job City and park rides. lvl is 1 unless it is 1, 2 or 3.
create function pigcity_private.city_buildings(p_state jsonb)
returns table (building_type text, lvl integer, place smallint, building jsonb)
language sql immutable set search_path = '' as $$
  select b ->> 'type',
    case when pg_catalog.jsonb_typeof(b -> 'lvl') = 'number' and (b ->> 'lvl')::numeric in (1, 2, 3) then (b ->> 'lvl')::numeric::integer else 1 end,
    src, b
  from (
    select 1::smallint as src, e as b from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'buildings') = 'array' then p_state -> 'buildings' else '[]'::jsonb end) e
    union all
    select 2::smallint, e from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'city') = 'array' then p_state -> 'city' else '[]'::jsonb end) e
    union all
    select 3::smallint, e from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'park' -> 'rides') = 'array' then p_state -> 'park' -> 'rides' else '[]'::jsonb end) e
  ) listed
  where pg_catalog.jsonb_typeof(b) = 'object' and pg_catalog.jsonb_typeof(b -> 'type') = 'string';
$$;

create function pigcity_private.city_pigs(p_state jsonb)
returns table (pig jsonb)
language sql immutable set search_path = '' as $$
  select e from pg_catalog.jsonb_array_elements(
    case when pg_catalog.jsonb_typeof(p_state -> 'pigs') = 'array' then p_state -> 'pigs' else '[]'::jsonb end) e
  where pg_catalog.jsonb_typeof(e) = 'object';
$$;

-- One metric of a checkpoint. Same definitions as metric() in assets/js/city-progression.js.
-- p_xp and p_tiers supply the two metrics that depend on progression itself.
create function pigcity_private.city_metric(p_state jsonb, p_metric text, p_params jsonb, p_xp integer, p_tiers jsonb)
returns numeric
language plpgsql immutable set search_path = '' as $$
declare
  v_types text[];
  v_population numeric;
  v_number numeric;
begin
  if pg_catalog.jsonb_typeof(p_params -> 'types') = 'array' then
    select coalesce(pg_catalog.array_agg(t), array[]::text[]) into v_types from pg_catalog.jsonb_array_elements_text(p_params -> 'types') t;
  end if;
  select pg_catalog.count(*) into v_population from pigcity_private.city_pigs(p_state);

  case p_metric
    when 'population' then return v_population;
    when 'building_count' then
      return (select pg_catalog.count(*) from pigcity_private.city_buildings(p_state) b
        where (v_types is null or b.building_type = any (v_types))
          and b.lvl >= case when pg_catalog.jsonb_typeof(p_params -> 'min_level') = 'number' then (p_params ->> 'min_level')::numeric else 1 end);
    when 'distinct_types' then
      return (select pg_catalog.count(distinct b.building_type) from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types));
    when 'upgrade_levels' then
      return (select coalesce(pg_catalog.sum(b.lvl - 1), 0) from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types));
    when 'coverage' then
      select coalesce(pg_catalog.sum(1 + (b.lvl - 1) * 0.5), 0) into v_number from pigcity_private.city_buildings(p_state) b
        where v_types is null or b.building_type = any (v_types);
      return least(999, pg_catalog.floor(100 * v_number
        * case when pg_catalog.jsonb_typeof(p_params -> 'per') = 'number' then (p_params ->> 'per')::numeric else 1 end
        / greatest(1, v_population)));
    when 'housing_capacity', 'housing_coverage' then
      select coalesce(pg_catalog.sum((array[4, 6, 8])[b.lvl]), 0) into v_number from pigcity_private.city_buildings(p_state) b
        where b.place = 1 and b.building_type = 'hutch';
      if p_metric = 'housing_capacity' then return v_number; end if;
      return least(999, pg_catalog.floor(100 * v_number / greatest(1, v_population)));
    when 'happiness_avg' then
      return (select coalesce(pg_catalog.floor(pg_catalog.avg((p.pig ->> 'joy')::numeric)), 0) from pigcity_private.city_pigs(p_state) p
        where pg_catalog.jsonb_typeof(p.pig -> 'joy') = 'number');
    when 'employed' then
      return (select pg_catalog.count(*) from pigcity_private.city_pigs(p_state) p where pg_catalog.jsonb_typeof(p.pig -> 'job') = 'object');
    when 'employment_rate' then
      return (select case when pg_catalog.count(*) = 0 then 0
          else pg_catalog.floor(100 * pg_catalog.count(*) filter (where pg_catalog.jsonb_typeof(p.pig -> 'job') = 'object')::numeric / pg_catalog.count(*)) end
        from pigcity_private.city_pigs(p_state) p
        where pg_catalog.jsonb_typeof(p.pig -> 'age') = 'number' and (p.pig ->> 'age')::numeric >= 90);
    when 'stat' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'stats' -> (p_params ->> 'key')) = 'number'
        then greatest(0, pg_catalog.floor((p_state -> 'stats' ->> (p_params ->> 'key'))::numeric)) else 0 end;
    when 'goals_done' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'goalsDone') = 'array' then pg_catalog.jsonb_array_length(p_state -> 'goalsDone') else 0 end;
    when 'list_total' then
      return (select coalesce(pg_catalog.sum(case when pg_catalog.jsonb_typeof(p_state #> keys.path) = 'array'
          then pg_catalog.jsonb_array_length(p_state #> keys.path) else 0 end), 0)
        from (select (select pg_catalog.array_agg(k) from pg_catalog.jsonb_array_elements_text(one) k) as path
          from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_params -> 'paths') = 'array' then p_params -> 'paths' else '[]'::jsonb end) one) keys);
    when 'furniture_items' then
      return (select coalesce(pg_catalog.sum(case
          when pg_catalog.jsonb_typeof(b -> 'house' -> 'items') = 'array' then pg_catalog.jsonb_array_length(b -> 'house' -> 'items')
          when pg_catalog.jsonb_typeof(b -> 'room' -> 'items') = 'array' then pg_catalog.jsonb_array_length(b -> 'room' -> 'items')
          else 0 end), 0)
        from (
          select e as b from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_state -> 'buildings') = 'array' then p_state -> 'buildings' else '[]'::jsonb end) e
          union all
          select e from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(p_state -> 'city') = 'array' then p_state -> 'city' else '[]'::jsonb end) e
        ) homes where pg_catalog.jsonb_typeof(b) = 'object');
    when 'coins' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'coins') = 'number' then pg_catalog.floor((p_state ->> 'coins')::numeric) else 0 end;
    when 'days' then
      return case when pg_catalog.jsonb_typeof(p_state -> 'clock') = 'number' then pg_catalog.floor((p_state ->> 'clock')::numeric / 240) + 1 else 1 end;
    when 'requests_done' then
      return case when pg_catalog.jsonb_typeof(p_state #> '{progression,requests,done}') = 'number'
        then greatest(0, pg_catalog.floor((p_state #>> '{progression,requests,done}')::numeric)) else 0 end;
    when 'xp' then return coalesce(p_xp, 0);
    when 'branch_tiers' then
      return (select pg_catalog.count(*) from pg_catalog.jsonb_each_text(coalesce(p_tiers, '{}'::jsonb)) t
        where t.value::numeric >= case when pg_catalog.jsonb_typeof(p_params -> 'min_tier') = 'number' then (p_params ->> 'min_tier')::numeric else 1 end);
    else return 0;
  end case;
end $$;

-- XP a source pays for a mark, on its tiered scale.
create function pigcity_private.city_source_xp(p_tiers jsonb, p_unit numeric, p_mark numeric)
returns integer
language plpgsql immutable set search_path = '' as $$
declare
  v_units numeric := pg_catalog.floor(greatest(0, coalesce(p_mark, 0)) / p_unit);
  v_from numeric := 0;
  v_xp numeric := 0;
  v_tier jsonb;
  v_top numeric;
begin
  for v_tier in select t from pg_catalog.jsonb_array_elements(p_tiers) t loop
    v_top := case when pg_catalog.jsonb_typeof(v_tier -> 0) = 'number' then least(v_units, (v_tier ->> 0)::numeric) else v_units end;
    if v_top > v_from then v_xp := v_xp + (v_top - v_from) * (v_tier ->> 1)::numeric; end if;
    exit when pg_catalog.jsonb_typeof(v_tier -> 0) <> 'number' or v_units <= (v_tier ->> 0)::numeric;
    v_from := (v_tier ->> 0)::numeric;
  end loop;
  return v_xp::integer;
end $$;

-- Marks after seeing a checkpoint: never lower than before.
create function pigcity_private.city_marks(p_state jsonb, p_previous jsonb)
returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(pg_catalog.jsonb_object_agg(s.source_key, greatest(
      pigcity_private.city_metric(p_state, s.metric, s.params, null, null),
      case when pg_catalog.jsonb_typeof(p_previous -> s.source_key) = 'number' then (p_previous ->> s.source_key)::numeric else 0 end)), '{}'::jsonb)
  from public.city_xp_sources s;
$$;

revoke all on function pigcity_private.city_buildings(jsonb), pigcity_private.city_pigs(jsonb),
  pigcity_private.city_metric(jsonb, text, jsonb, integer, jsonb),
  pigcity_private.city_source_xp(jsonb, numeric, numeric), pigcity_private.city_marks(jsonb, jsonb)
  from public, anon, authenticated;

-- ------------------------------------------------------------------ projecting an accepted checkpoint
create function public.sync_city_progression(p_town_id uuid, p_expected_version integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_town public.towns%rowtype;
  v_state jsonb;
  v_save jsonb;
  v_prog public.city_progression%rowtype;
  v_mode text;
  v_origin text;
  v_free boolean;
  v_day integer;
  v_marks jsonb;
  v_xp integer;
  v_tiers jsonb;
  v_met jsonb;
  v_last_active smallint;
  v_version integer;
  v_level record;
  v_done jsonb;
  v_reported jsonb;
  v_claim uuid;
  v_source text;
  v_can_verify boolean;
  v_can_place boolean;
  v_existing public.city_level_completions%rowtype;
  v_city_level smallint := 1;
  v_verified smallint := 0;
  v_chain boolean := true;
  v_duplicates jsonb := '[]'::jsonb;
  v_completions jsonb := '[]'::jsonb;
  v_reported_xp integer := 0;
  v_pin text;
  v_requests integer;
begin
  if v_user is null then
    raise exception 'not_authenticated: sign in to sync city progression';
  end if;
  select * into v_town from public.towns where id = p_town_id and player_id = v_user for update;
  if not found then
    raise exception 'not_found: town is unavailable';
  end if;
  if v_town.version is distinct from p_expected_version then
    return pg_catalog.jsonb_build_object('status', 'stale', 'version', v_town.version);
  end if;

  v_state := v_town.state;
  v_save := v_state -> 'progression';
  if pg_catalog.jsonb_typeof(v_save) is distinct from 'object'
    or (v_save ->> 'mode') is null or (v_save ->> 'mode') not in ('campaign', 'legacy', 'sandbox')
    or pg_catalog.jsonb_typeof(v_save -> 'done') is distinct from 'object' then
    return pg_catalog.jsonb_build_object('status', 'no_progression', 'version', v_town.version);
  end if;

  select max(level_number), max(definition_version) into v_last_active, v_version
  from public.city_level_definitions where status = 'active';
  v_day := pigcity_private.city_metric(v_state, 'days', '{}'::jsonb, null, null)::integer;
  v_done := v_save -> 'done';

  -- The mode follows the save (it can be switched back and forth). The origin of a town never changes once
  -- it is known to have existed before the pathway, and free_build_used stays true once it has been.
  v_mode := v_save ->> 'mode';
  select * into v_prog from public.city_progression where town_id = p_town_id for update;
  if not found then
    insert into public.city_progression (town_id, mode, origin, definition_version, town_version, game_day)
    values (p_town_id, v_mode, case when v_save ->> 'origin' = 'existing' or v_mode = 'legacy' then 'existing' else 'new' end,
      v_version, v_town.version, v_day)
    returning * into v_prog;
  end if;
  v_origin := case when v_prog.origin = 'existing' or v_save ->> 'origin' = 'existing' or v_mode = 'legacy' then 'existing' else 'new' end;
  v_free := v_prog.free_build_used or v_mode <> 'campaign' or coalesce(v_save -> 'freeBuild' = 'true'::jsonb, false);

  -- Marks, XP history, total XP and branch tiers, all from the checkpoint.
  v_marks := pigcity_private.city_marks(v_state, v_prog.marks);
  insert into public.city_xp_events (town_id, source_key, mark_to, mark_from, xp, game_day, town_version)
  select p_town_id, s.source_key, (v_marks ->> s.source_key)::numeric,
    coalesce((v_prog.marks ->> s.source_key)::numeric, 0),
    pigcity_private.city_source_xp(s.tiers, s.unit_size, (v_marks ->> s.source_key)::numeric)
      - pigcity_private.city_source_xp(s.tiers, s.unit_size, coalesce((v_prog.marks ->> s.source_key)::numeric, 0)),
    v_day, v_town.version
  from public.city_xp_sources s
  where (v_marks ->> s.source_key)::numeric > coalesce((v_prog.marks ->> s.source_key)::numeric, 0)
  on conflict (town_id, source_key, mark_to) do nothing;

  select coalesce(sum(pigcity_private.city_source_xp(s.tiers, s.unit_size, (v_marks ->> s.source_key)::numeric)), 0)::integer
  into v_xp from public.city_xp_sources s;

  select coalesce(pg_catalog.jsonb_object_agg(b.branch_key, (
      select pg_catalog.count(*) from public.city_branch_tiers t
      where t.branch_key = b.branch_key and t.xp_required <= coalesce((
        select sum(pigcity_private.city_source_xp(s.tiers, s.unit_size, (v_marks ->> s.source_key)::numeric))
        from public.city_xp_sources s where s.branch_key = b.branch_key), 0))), '{}'::jsonb)
  into v_tiers from public.city_development_branches b;

  insert into public.city_branch_progress (town_id, branch_key, tier, branch_xp, game_day)
  select p_town_id, t.branch_key, t.tier, coalesce((
      select sum(pigcity_private.city_source_xp(s.tiers, s.unit_size, (v_marks ->> s.source_key)::numeric))
      from public.city_xp_sources s where s.branch_key = t.branch_key), 0)::integer, v_day
  from public.city_branch_tiers t
  where t.tier <= (v_tiers ->> t.branch_key)::integer
  on conflict (town_id, branch_key, tier) do nothing;

  -- Objectives stay met once an accepted checkpoint has shown them met.
  select v_prog.objectives_met || coalesce(pg_catalog.jsonb_object_agg(r.requirement_key, v_day), '{}'::jsonb)
  into v_met
  from public.city_level_requirements r
  join public.city_level_definitions d on d.level_number = r.level_number and d.status = 'active'
  where not (v_prog.objectives_met ? r.requirement_key)
    and pigcity_private.city_metric(v_state, r.metric, r.params, v_xp, v_tiers) >= r.target;

  -- Levels the save reports as complete, in order. The checkpoint decides whether each is verified.
  for v_level in
    select d.level_number, d.xp_required from public.city_level_definitions d
    where d.status = 'active' order by d.level_number
  loop
    v_reported := v_done -> (v_level.level_number::text);
    select * into v_existing from public.city_level_completions
    where town_id = p_town_id and level_number = v_level.level_number;
    v_can_verify := v_xp >= v_level.xp_required and not exists (
      select 1 from public.city_level_requirements r
      where r.level_number = v_level.level_number and not (v_met ? r.requirement_key));
    -- Placement of a town that predates the pathway: lasting achievements only.
    v_can_place := v_xp >= v_level.xp_required and not exists (
      select 1 from public.city_level_requirements r
      where r.level_number = v_level.level_number and r.counts_for_assessment and not (v_met ? r.requirement_key));
    v_claim := case when (v_reported ->> 'claim') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (v_reported ->> 'claim')::uuid end;

    if v_existing.town_id is not null then
      if v_existing.verification = 'client_reported' and (v_can_verify or (v_existing.source = 'assessed' and v_can_place)) then
        update public.city_level_completions set verification = 'server_verified', verified_at = now()
        where town_id = p_town_id and level_number = v_level.level_number;
        v_existing.verification := 'server_verified';
      end if;
      if v_existing.claim_id is not null and v_claim is not null and v_existing.claim_id <> v_claim then
        v_duplicates := v_duplicates || pg_catalog.to_jsonb(v_level.level_number);
      end if;
    else
      exit when pg_catalog.jsonb_typeof(v_reported) is distinct from 'object';
      v_source := case when v_reported ->> 'src' = 'earned' and v_claim is not null then 'earned' else 'assessed' end;
      -- An assessed level is only ever accepted when the checkpoint supports it.
      exit when v_source = 'assessed' and not v_can_place;
      if v_source = 'assessed' then v_can_verify := true; end if;
      -- A claim id that already paid a reward anywhere is refused.
      if v_source = 'earned' and exists (select 1 from public.city_reward_claims c where c.claim_id = v_claim) then
        v_duplicates := v_duplicates || pg_catalog.to_jsonb(v_level.level_number);
        exit;
      end if;
      insert into public.city_level_completions (town_id, level_number, source, verification, claim_id, game_day, town_version, verified_at)
      values (p_town_id, v_level.level_number, v_source,
        case when v_can_verify then 'server_verified' else 'client_reported' end,
        case when v_source = 'earned' then v_claim end,
        least(v_day, greatest(1, case when pg_catalog.jsonb_typeof(v_reported -> 'day') = 'number' then pg_catalog.floor((v_reported ->> 'day')::numeric)::integer else v_day end)),
        v_town.version, case when v_can_verify then now() end)
      returning * into v_existing;
      if v_source = 'earned' then
        insert into public.city_reward_claims (town_id, level_number, reward_kind, amount, claim_id, game_day)
        select p_town_id, w.level_number, w.reward_kind, w.amount, v_claim, v_existing.game_day
        from public.city_milestone_rewards w where w.level_number = v_level.level_number
        on conflict do nothing;
      end if;
      insert into public.city_unlock_records (town_id, unlock_key, source, level_number)
      select p_town_id, u.unlock_key, 'level', v_level.level_number
      from public.city_unlockables u
      where least(u.level_number, v_last_active) = v_level.level_number
      on conflict (town_id, unlock_key) do nothing;
    end if;

    v_city_level := v_level.level_number;
    if v_chain and v_existing.verification = 'server_verified' then v_verified := v_level.level_number; else v_chain := false; end if;
    v_completions := v_completions || pg_catalog.jsonb_build_object('level', v_level.level_number, 'verification', v_existing.verification, 'source', v_existing.source);
  end loop;

  -- Content the town already has outside its level (from before the pathway, or built in a free mode): kept
  -- available. A building or furniture key is accepted only while the checkpoint actually contains it;
  -- mechanics are taken from the save's own list.
  if pg_catalog.jsonb_typeof(v_save -> 'owned') = 'array' then
    insert into public.city_unlock_records (town_id, unlock_key, source)
    select p_town_id, u.unlock_key, 'owned'
    from pg_catalog.jsonb_array_elements_text(v_save -> 'owned') owned(unlock_key)
    join public.city_unlockables u on u.unlock_key = owned.unlock_key
    where u.kind = 'mechanic'
      or (u.kind = 'building' and exists (select 1 from pigcity_private.city_buildings(v_state) b where b.building_type = u.content_key))
      or (u.kind = 'furniture' and exists (
        select 1 from pigcity_private.city_buildings(v_state) b,
          pg_catalog.jsonb_array_elements(case
            when pg_catalog.jsonb_typeof(b.building -> 'house' -> 'items') = 'array' then b.building -> 'house' -> 'items'
            when pg_catalog.jsonb_typeof(b.building -> 'room' -> 'items') = 'array' then b.building -> 'room' -> 'items'
            else '[]'::jsonb end) item
        where item ->> 'k' = u.content_key))
    on conflict (town_id, unlock_key) do nothing;
  end if;

  if pg_catalog.jsonb_typeof(v_save -> 'marks') = 'object' then
    select least(2000000000, coalesce(sum(pigcity_private.city_source_xp(s.tiers, s.unit_size,
      case when pg_catalog.jsonb_typeof(v_save -> 'marks' -> s.source_key) = 'number' then (v_save -> 'marks' ->> s.source_key)::numeric else 0 end)), 0))::integer
    into v_reported_xp from public.city_xp_sources s;
  end if;
  v_pin := (select r.requirement_key from public.city_level_requirements r where r.requirement_key = v_save ->> 'pin');
  v_requests := pigcity_private.city_metric(v_state, 'requests_done', '{}'::jsonb, null, null)::integer;

  update public.city_progression set
    mode = v_mode, origin = v_origin, free_build_used = v_free, city_level = v_city_level, verified_level = v_verified, development_xp = v_xp, reported_xp = v_reported_xp,
    marks = v_marks, objectives_met = v_met, branch_tiers = v_tiers, pinned_requirement = v_pin, requests_done = v_requests,
    definition_version = v_version, town_version = v_town.version, game_day = v_day, updated_at = now()
  where town_id = p_town_id;

  return pg_catalog.jsonb_build_object('status', 'ok', 'version', v_town.version, 'mode', v_mode, 'origin', v_origin, 'free_build_used', v_free,
    'city_level', v_city_level, 'verified_level', v_verified, 'development_xp', v_xp, 'reported_xp', v_reported_xp,
    'branch_tiers', v_tiers, 'completions', v_completions, 'duplicate_claims', v_duplicates);
end $$;

comment on function public.sync_city_progression(uuid, integer) is
  'Projects the caller''s accepted town checkpoint into the city progression tables. Idempotent: calling it again for the same town version changes nothing. Returns status stale when the town has been saved since.';

revoke all on function public.sync_city_progression(uuid, integer) from public, anon;
grant execute on function public.sync_city_progression(uuid, integer) to authenticated;

-- ------------------------------------------------------------------ reporting
create view public.city_progression_overview with (security_invoker = true) as
select
  p.town_id, t.player_id, t.name as town_name, p.mode, p.origin, p.free_build_used,
  p.city_level, d.name as level_name, s.stage_number, s.name as stage_name,
  p.verified_level, p.development_xp, p.reported_xp, n.level_number as next_level, n.name as next_level_name,
  n.xp_required as next_level_xp, n.status as next_level_status,
  p.branch_tiers, p.requests_done, p.game_day, p.town_version, p.updated_at,
  (select count(*) from public.city_level_completions c where c.town_id = p.town_id) as levels_completed,
  (select coalesce(sum(c.amount), 0) from public.city_reward_claims c where c.town_id = p.town_id and c.reward_kind = 'coins') as reward_coins_claimed
from public.city_progression p
join public.towns t on t.id = p.town_id
join public.city_level_definitions d on d.level_number = p.city_level
join public.city_development_stages s on s.stage_number = d.stage_number
left join public.city_level_definitions n on n.level_number = d.next_level;

create view public.city_xp_by_source with (security_invoker = true) as
select e.town_id, e.source_key, x.name as source_name, x.branch_key,
  sum(e.xp)::integer as xp, max(e.mark_to) as mark, min(e.game_day) as first_game_day, max(e.game_day) as last_game_day
from public.city_xp_events e
join public.city_xp_sources x on x.source_key = e.source_key
group by e.town_id, e.source_key, x.name, x.branch_key;

revoke all on public.city_progression_overview, public.city_xp_by_source from anon, authenticated;
grant select on public.city_progression_overview, public.city_xp_by_source to authenticated;

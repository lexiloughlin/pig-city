-- Restore through the existing versioned save transaction. Require the version
-- shown to the player so a concurrent desktop/browser save cannot be replaced.
create function public.restore_town(
  p_town_id uuid,
  p_version int,
  p_expected_version int
) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  current_town public.towns%rowtype;
  checkpoint jsonb;
  restored_coins numeric;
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
  return public.save_town(
    p_town_id, p_expected_version, checkpoint,
    case when jsonb_typeof(checkpoint -> 'townName') = 'string'
      then nullif(left(checkpoint ->> 'townName', 40), '') end,
    jsonb_array_length(checkpoint -> 'pigs'),
    jsonb_array_length(checkpoint -> 'buildings'),
    least(2147483647, greatest(-2147483648, round(restored_coins)))::int,
    current_town.device, 'restore'
  );
end;
$$;

revoke all on function public.restore_town(uuid, int, int) from public, anon;
grant execute on function public.restore_town(uuid, int, int) to authenticated;
comment on function public.restore_town(uuid, int, int) is
  'Validates an owned checkpoint and saves it as a new version, with an expected current version. The prior current state stays in town_versions.';

-- Preserve the established two-argument API for older callers, including its
-- return value. Its reads still pass through the same checked transaction.
create or replace function public.restore_town(p_town_id uuid, p_version int)
returns int
language plpgsql security invoker set search_path = '' as $$
declare
  current_version int;
begin
  select version into current_version from public.towns
  where id = p_town_id and player_id = (select auth.uid());
  return public.restore_town(p_town_id, p_version, current_version);
end;
$$;
revoke all on function public.restore_town(uuid, int) from public, anon;
grant execute on function public.restore_town(uuid, int) to authenticated;

-- Replay-safe workbook job assignment, attendance and scheduled wage settlement.
-- Existing town checkpoints and resident wallets remain the restore authority.

create table public.town_excel_citizen_employment_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  citizen_external_id text not null,
  pig_tracking_id uuid not null,
  job_external_id text not null references public.excel_citizen_jobs(external_id),
  building_tracking_id uuid not null,
  kind text not null check (kind in ('job_assignment', 'job_end')),
  start_day integer not null check (start_day >= 1),
  end_day integer check (end_day >= start_day),
  expected_version integer not null check (expected_version > 0),
  result_version integer,
  receipt jsonb not null check (pg_catalog.jsonb_typeof(receipt) = 'object'),
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (town_id, operation_id),
  unique (town_id, operation_id)
);

create table public.town_excel_citizen_shift_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  citizen_external_id text not null,
  pig_tracking_id uuid not null,
  job_external_id text not null references public.excel_citizen_jobs(external_id),
  building_tracking_id uuid not null,
  game_day integer not null check (game_day >= 1),
  shift_label text not null check (length(shift_label) between 1 and 80),
  attendance_status text not null check (attendance_status in ('worked', 'absent')),
  wage_coins integer not null check (wage_coins >= 0),
  expected_version integer not null check (expected_version > 0),
  result_version integer,
  receipt jsonb not null check (pg_catalog.jsonb_typeof(receipt) = 'object'),
  occurred_at timestamptz not null default clock_timestamp(),
  primary key (town_id, operation_id),
  unique (town_id, operation_id),
  unique (town_id, citizen_external_id, job_external_id, game_day)
);

create unique index town_excel_citizen_one_active_job
  on public.town_excel_citizen_employment(town_id, citizen_external_id)
  where end_day is null;

alter table public.town_excel_citizen_employment_operations enable row level security;
alter table public.town_excel_citizen_shift_operations enable row level security;
revoke all on public.town_excel_citizen_employment_operations,
  public.town_excel_citizen_shift_operations
  from public, anon, authenticated;
grant select on public.town_excel_citizen_employment_operations,
  public.town_excel_citizen_shift_operations
  to authenticated;

create policy town_excel_citizen_employment_operations_owner_read
  on public.town_excel_citizen_employment_operations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_excel_citizen_shift_operations_owner_read
  on public.town_excel_citizen_shift_operations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

create or replace function public.assign_excel_citizen_job(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_citizen_external_id text,
  p_job_external_id text,
  p_building_tracking_id uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_excel_citizen_employment_operations%rowtype;
  v_activation public.town_excel_citizen_activations%rowtype;
  v_job public.excel_citizen_jobs%rowtype;
  v_current public.town_excel_citizen_employment%rowtype;
  v_game_day integer;
  v_employment_history jsonb;
  v_state jsonb;
  v_result_version integer;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to assign employment'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_citizen_external_id is null
    or p_job_external_id is null or p_building_tracking_id is null
  then raise exception 'invalid_job_assignment: request fields are invalid'; end if;

  select * into v_town
  from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior
  from public.town_excel_citizen_employment_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.citizen_external_id is distinct from p_citizen_external_id
      or v_prior.job_external_id is distinct from p_job_external_id
      or v_prior.building_tracking_id is distinct from p_building_tracking_id
      or v_prior.expected_version <> p_expected_version
    then raise exception 'idempotency_conflict: operation ID was used with a different job assignment'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed', true);
  end if;

  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;

  select * into v_activation
  from public.town_excel_citizen_activations
  where town_id = p_town_id
    and citizen_external_id = p_citizen_external_id
    and activated_at is not null
    and deactivated_at is null;
  if not found then raise exception 'citizen_inactive: citizen is not activated in this town'; end if;

  select * into v_job
  from public.excel_citizen_jobs
  where external_id = p_job_external_id
    and citizen_external_id = p_citizen_external_id;
  if not found then raise exception 'invalid_job: workbook job does not belong to this citizen'; end if;

  if not exists (
    select 1
    from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(v_town.state -> 'buildings') = 'array'
        then v_town.state -> 'buildings' else '[]'::jsonb end
    ) building
    where building ->> 'trackingId' = p_building_tracking_id::text
  ) then raise exception 'invalid_workplace: building is not tracked in this town'; end if;

  select * into v_current
  from public.town_excel_citizen_employment
  where town_id = p_town_id
    and citizen_external_id = p_citizen_external_id
    and end_day is null;
  if found then
    raise exception 'already_employed: citizen already has an active workbook job';
  end if;

  v_game_day := greatest(1,
    case when pg_catalog.jsonb_typeof(v_town.state -> 'day') = 'number'
      then (v_town.state ->> 'day')::integer else 1 end);

  insert into public.town_excel_citizen_employment
    (town_id, citizen_external_id, pig_tracking_id, job_external_id,
     building_tracking_id, start_day)
  values (
    p_town_id, p_citizen_external_id, v_activation.pig_tracking_id,
    p_job_external_id, p_building_tracking_id, v_game_day
  );

  select coalesce(
    jsonb_agg(jsonb_build_object(
      'citizenExternalId', citizen_external_id,
      'pigTrackingId', pig_tracking_id,
      'jobExternalId', job_external_id,
      'buildingTrackingId', building_tracking_id,
      'startDay', start_day,
      'endDay', end_day
    )),
    pg_catalog.jsonb_build_array()
  ) into v_employment_history
  from public.town_excel_citizen_employment
  where town_id = p_town_id;

  v_state := pigcity_private.jsonb_set_path(
    v_town.state,
    array['excelEconomyV1','employment'],
    v_employment_history,
    true
  );
  v_result_version := public.save_town(
    p_town_id, p_expected_version, v_state, v_town.name,
    v_town.pig_count, v_town.building_count, v_town.coins,
    v_town.device, 'autosave'::public.save_reason
  );

  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id,
    'operation_id', p_operation_id,
    'citizen_external_id', p_citizen_external_id,
    'pig_tracking_id', v_activation.pig_tracking_id,
    'job_external_id', p_job_external_id,
    'workplace', v_job.workplace,
    'job_title', v_job.job_title,
    'shift', v_job.shift,
    'pay_per_week_coins', v_job.pay_per_week_coins,
    'building_tracking_id', p_building_tracking_id,
    'start_day', v_game_day,
    'expected_version', p_expected_version,
    'result_version', v_result_version,
    'replayed', false
  );

  insert into public.town_excel_citizen_employment_operations (
    town_id, operation_id, actor_id, citizen_external_id, pig_tracking_id,
    job_external_id, building_tracking_id, kind, start_day,
    expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, p_citizen_external_id,
    v_activation.pig_tracking_id, p_job_external_id, p_building_tracking_id,
    'job_assignment', v_game_day, p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;

create or replace function public.record_excel_citizen_shift(
  p_town_id uuid,
  p_expected_version integer,
  p_operation_id uuid,
  p_citizen_external_id text,
  p_job_external_id text,
  p_game_day integer,
  p_attendance_status text default 'worked'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_excel_citizen_shift_operations%rowtype;
  v_employment public.town_excel_citizen_employment%rowtype;
  v_job public.excel_citizen_jobs%rowtype;
  v_wage integer;
  v_wallet_receipt jsonb;
  v_receipt jsonb;
  v_result_version integer;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to record attendance'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1
    or p_operation_id is null or p_citizen_external_id is null
    or p_job_external_id is null or p_game_day is null or p_game_day < 1
    or p_attendance_status not in ('worked', 'absent')
  then raise exception 'invalid_shift: request fields are invalid'; end if;

  select * into v_town
  from public.towns
  where id = p_town_id and player_id = v_actor
  for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;

  select * into v_prior
  from public.town_excel_citizen_shift_operations
  where town_id = p_town_id and operation_id = p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor
      or v_prior.citizen_external_id is distinct from p_citizen_external_id
      or v_prior.job_external_id is distinct from p_job_external_id
      or v_prior.game_day <> p_game_day
      or v_prior.attendance_status is distinct from p_attendance_status
      or v_prior.expected_version <> p_expected_version
    then raise exception 'idempotency_conflict: operation ID was used with a different shift'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed', true);
  end if;

  if v_town.version <> p_expected_version then
    raise exception 'conflict: town was saved by another device';
  end if;

  select * into v_employment
  from public.town_excel_citizen_employment
  where town_id = p_town_id
    and citizen_external_id = p_citizen_external_id
    and job_external_id = p_job_external_id
    and end_day is null;
  if not found then raise exception 'not_employed: citizen has no active workbook job'; end if;

  select * into v_job
  from public.excel_citizen_jobs
  where external_id = p_job_external_id
    and citizen_external_id = p_citizen_external_id;
  if not found then raise exception 'invalid_job: workbook job is unavailable'; end if;

  v_wage := case
    when p_attendance_status = 'worked'
      then greatest(0, (v_job.pay_per_week_coins / 7))
    else 0
  end;

  if v_wage > 0 then
    v_wallet_receipt := public.grant_town_resident_wallet(
      p_town_id, p_expected_version, p_operation_id,
      v_employment.pig_tracking_id, v_wage, 'wage', p_game_day::numeric
    );
    v_result_version := (v_wallet_receipt ->> 'result_version')::integer;
  else
    v_result_version := p_expected_version;
  end if;

  v_receipt := pg_catalog.jsonb_build_object(
    'town_id', p_town_id,
    'operation_id', p_operation_id,
    'citizen_external_id', p_citizen_external_id,
    'pig_tracking_id', v_employment.pig_tracking_id,
    'job_external_id', p_job_external_id,
    'building_tracking_id', v_employment.building_tracking_id,
    'game_day', p_game_day,
    'shift', v_job.shift,
    'attendance_status', p_attendance_status,
    'wage_coins', v_wage,
    'expected_version', p_expected_version,
    'result_version', v_result_version,
    'replayed', false
  );

  insert into public.town_excel_citizen_shift_operations (
    town_id, operation_id, actor_id, citizen_external_id, pig_tracking_id,
    job_external_id, building_tracking_id, game_day, shift_label,
    attendance_status, wage_coins, expected_version, result_version, receipt
  ) values (
    p_town_id, p_operation_id, v_actor, p_citizen_external_id,
    v_employment.pig_tracking_id, p_job_external_id,
    v_employment.building_tracking_id, p_game_day, v_job.shift,
    p_attendance_status, v_wage, p_expected_version, v_result_version, v_receipt
  );
  return v_receipt;
end;
$$;

revoke all on function public.assign_excel_citizen_job(
  uuid, integer, uuid, text, text, uuid
) from public, anon;
grant execute on function public.assign_excel_citizen_job(
  uuid, integer, uuid, text, text, uuid
) to authenticated;

revoke all on function public.record_excel_citizen_shift(
  uuid, integer, uuid, text, text, integer, text
) from public, anon;
grant execute on function public.record_excel_citizen_shift(
  uuid, integer, uuid, text, text, integer, text
) to authenticated;

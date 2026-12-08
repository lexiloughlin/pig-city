-- Narrow, owner-scoped read reports for natural-language SQL Chat.
-- Chat and query history remain runtime-only; this adds no stored player data.

create function public.pigcity_sql_chat_report(
  p_town_id uuid,
  p_report text,
  p_limit integer default 25
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_rows jsonb;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;
  if p_town_id is null or p_report is null
     or p_report not in ('overview', 'residents', 'resident_needs', 'resources') then
    raise exception using errcode = '22023', message = 'invalid_report';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 25 then
    raise exception using errcode = '22023', message = 'invalid_limit';
  end if;
  if not exists (
    select 1
    from public.towns as t
    where t.id = p_town_id and t.player_id = (select auth.uid())
  ) then
    return null;
  end if;

  case p_report
    when 'overview' then
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(report_row)), '[]'::jsonb)
        into v_rows
      from (
        select t.name as town_name, t.updated_at as saved_at,
               s.resident_count, s.average_happiness, s.average_health
        from public.towns as t
        left join public.town_population_summary as s on s.town_id = t.id
        where t.id = p_town_id and t.player_id = (select auth.uid())
        limit p_limit
      ) as report_row;
    when 'residents' then
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(report_row)), '[]'::jsonb)
        into v_rows
      from (
        select c.citizen_id, left(c.name, 120) as name, left(c.trait, 80) as trait,
               c.health, c.happiness, c.food, c.water, c.map
        from public.town_citizens as c
        join public.towns as t on t.id = c.town_id
        where c.town_id = p_town_id and t.player_id = (select auth.uid())
        order by c.citizen_id
        limit p_limit
      ) as report_row;
    when 'resident_needs' then
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(report_row)), '[]'::jsonb)
        into v_rows
      from (
        select c.citizen_id, left(c.name, 120) as name,
               c.health, c.happiness, c.food, c.water, c.map
        from public.town_citizens as c
        join public.towns as t on t.id = c.town_id
        where c.town_id = p_town_id and t.player_id = (select auth.uid())
        order by c.citizen_id
        limit p_limit
      ) as report_row;
    when 'resources' then
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(report_row)), '[]'::jsonb)
        into v_rows
      from (
        select r.resource, r.quantity, r.updated_at
        from public.town_resource_balances as r
        join public.towns as t on t.id = r.town_id
        where r.town_id = p_town_id and t.player_id = (select auth.uid())
        order by r.resource
        limit p_limit
      ) as report_row;
  end case;

  return pg_catalog.jsonb_build_object('report', p_report, 'rows', v_rows);
end;
$$;

revoke all on function public.pigcity_sql_chat_report(uuid, text, integer) from public, anon;
grant execute on function public.pigcity_sql_chat_report(uuid, text, integer) to authenticated;

comment on function public.pigcity_sql_chat_report(uuid, text, integer) is
  'Read-only, authenticated SQL Chat report catalog. Fixed report branches, explicit town ownership, and a 25-row maximum; does not execute caller-supplied SQL.';

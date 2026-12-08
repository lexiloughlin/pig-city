-- Public player-guide retrieval and owner-scoped, read-only town context for the
-- Pig City assistant. Conversations are intentionally not stored.

create table public.pigcity_knowledge_chunks (
  source_path text not null check (
    source_path ~ '^(docs/[A-Za-z0-9._/-]+\.md|[A-Za-z0-9._-]+\.(md|sql))$'
    and source_path !~ '(^|/)\.\.(/|$)'
  ),
  chunk_index integer not null check (chunk_index >= 0),
  heading text not null check (length(heading) between 1 and 160),
  content text not null check (length(content) between 1 and 6000),
  search_vector tsvector generated always as (
    to_tsvector('english'::regconfig, heading || ' ' || content)
  ) stored,
  indexed_at timestamptz not null default now(),
  primary key (source_path, chunk_index)
);

create index pigcity_knowledge_chunks_search
  on public.pigcity_knowledge_chunks using gin (search_vector);

comment on table public.pigcity_knowledge_chunks is
  'Public, curated product and database documentation passages indexed for full-text retrieval. It contains no player or town data.';

alter table public.pigcity_knowledge_chunks enable row level security;
revoke all on public.pigcity_knowledge_chunks from public, anon, authenticated;

create function public.search_pigcity_knowledge(p_query text, p_limit integer default 5)
returns table (source_path text, heading text, content text, rank real)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_query tsquery;
begin
  if p_query is null or length(btrim(p_query)) not between 1 and 600 then
    raise exception using errcode = '22023', message = 'invalid_query';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 8 then
    raise exception using errcode = '22023', message = 'invalid_limit';
  end if;

  v_query := pg_catalog.websearch_to_tsquery('english'::pg_catalog.regconfig, p_query);
  return query
    select k.source_path, k.heading, k.content, pg_catalog.ts_rank_cd(k.search_vector, v_query)
    from public.pigcity_knowledge_chunks as k
    where k.search_vector @@ v_query
    order by 4 desc, k.source_path, k.chunk_index
    limit p_limit;
end;
$$;

revoke all on function public.search_pigcity_knowledge(text, integer) from public;
grant execute on function public.search_pigcity_knowledge(text, integer) to anon, authenticated;

create function public.replace_pigcity_knowledge_chunks(p_source_path text, p_chunks jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_source_path is null
     or p_source_path !~ '^(docs/[A-Za-z0-9._/-]+\.md|[A-Za-z0-9._-]+\.(md|sql))$'
     or p_source_path ~ '(^|/)\.\.(/|$)' then
    raise exception using errcode = '22023', message = 'invalid_source_path';
  end if;
  if p_chunks is null or pg_catalog.jsonb_typeof(p_chunks) <> 'array'
     or pg_catalog.jsonb_array_length(p_chunks) > 200 then
    raise exception using errcode = '22023', message = 'invalid_chunks';
  end if;

  delete from public.pigcity_knowledge_chunks where source_path = p_source_path;
  insert into public.pigcity_knowledge_chunks (source_path, chunk_index, heading, content)
  select p_source_path, c.chunk_index, c.heading, c.content
  from pg_catalog.jsonb_to_recordset(p_chunks) as c(
    chunk_index integer,
    heading text,
    content text
  );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.replace_pigcity_knowledge_chunks(text, jsonb) from public, anon, authenticated;
grant execute on function public.replace_pigcity_knowledge_chunks(text, jsonb) to service_role;

create function public.pigcity_assistant_town_context(p_town_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_context jsonb;
begin
  select pg_catalog.jsonb_build_object(
    'town_name', t.name,
    'saved_at', t.updated_at,
    'save_version', t.version,
    'building_count', t.building_count,
    'coins', (
      select r.quantity
      from public.town_resource_balances as r
      where r.town_id = t.id and r.resource = 'coins'
    ),
    'resources', coalesce((
      select pg_catalog.jsonb_object_agg(r.resource, r.quantity)
      from public.town_resource_balances as r
      where r.town_id = t.id and r.resource <> 'coins'
    ), '{}'::jsonb),
    'resident_count', (
      select count(*) from public.town_citizens as c where c.town_id = t.id
    ),
    'residents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'name', c.name,
        'trait', c.trait,
        'health', c.health,
        'happiness', c.happiness,
        'food', c.food,
        'water', c.water,
        'map', c.map
      ) order by c.citizen_id)
      from (
        select citizen_id, name, trait, health, happiness, food, water, map
        from public.town_citizens
        where town_id = t.id
        order by citizen_id
        limit 40
      ) as c
    ), '[]'::jsonb),
    'buildings', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('type', b.type, 'count', b.count)
                                  order by b.count desc, b.type)
      from (
        select q.type, count(*) as count
        from (
          select left(e.value ->> 'type', 80) as type
          from pg_catalog.jsonb_array_elements(
            case when pg_catalog.jsonb_typeof(t.state -> 'buildings') = 'array'
              then t.state -> 'buildings' else '[]'::jsonb end
          ) as e(value)
          union all
          select left(e.value ->> 'type', 80)
          from pg_catalog.jsonb_array_elements(
            case when pg_catalog.jsonb_typeof(t.state -> 'city') = 'array'
              then t.state -> 'city' else '[]'::jsonb end
          ) as e(value)
          union all
          select left(e.value ->> 'type', 80)
          from pg_catalog.jsonb_array_elements(
            case when pg_catalog.jsonb_typeof(t.state #> '{park,rides}') = 'array'
              then t.state #> '{park,rides}' else '[]'::jsonb end
          ) as e(value)
        ) as q
        where q.type is not null
        group by q.type
        order by count(*) desc, q.type
        limit 40
      ) as b
    ), '[]'::jsonb)
  )
  into v_context
  from public.towns as t
  where t.id = p_town_id
    and t.player_id = (select auth.uid());

  return v_context;
end;
$$;

revoke all on function public.pigcity_assistant_town_context(uuid) from public, anon;
grant execute on function public.pigcity_assistant_town_context(uuid) to authenticated;

create table public.pigcity_assistant_rate_limits (
  subject_hash text primary key check (subject_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

create index pigcity_assistant_rate_limits_updated
  on public.pigcity_assistant_rate_limits (updated_at);

comment on table public.pigcity_assistant_rate_limits is
  'Short-lived HMAC-keyed assistant request counters. Contains no raw IP, prompt, account ID, or town data.';

alter table public.pigcity_assistant_rate_limits enable row level security;
revoke all on public.pigcity_assistant_rate_limits from public, anon, authenticated;

create function public.consume_pigcity_assistant_quota(
  p_subject_hash text,
  p_request_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_subject_hash is null or p_subject_hash !~ '^[0-9a-f]{64}$'
     or p_request_limit is null or p_request_limit < 1 or p_request_limit > 1000
     or p_window_seconds is null or p_window_seconds < 60 or p_window_seconds > 86400 then
    raise exception using errcode = '22023', message = 'invalid_quota_request';
  end if;

  insert into public.pigcity_assistant_rate_limits as existing_row (
    subject_hash, window_started_at, request_count, updated_at
  ) values (p_subject_hash, now(), 1, now())
  on conflict (subject_hash) do update set
    window_started_at = case
      when existing_row.window_started_at <= now() - pg_catalog.make_interval(secs => p_window_seconds::double precision)
        then now()
      else existing_row.window_started_at
    end,
    request_count = case
      when existing_row.window_started_at <= now() - pg_catalog.make_interval(secs => p_window_seconds::double precision)
        then 1
      else existing_row.request_count + 1
    end,
    updated_at = now()
  returning request_count into v_count;

  delete from public.pigcity_assistant_rate_limits
  where updated_at < now() - interval '1 day';

  return v_count <= p_request_limit;
end;
$$;

revoke all on function public.consume_pigcity_assistant_quota(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_pigcity_assistant_quota(text, integer, integer) to service_role;

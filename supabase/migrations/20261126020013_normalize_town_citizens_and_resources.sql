-- Read-side normalization of the accepted cloud checkpoint. Keep the original
-- save/restore contract and history until each domain has a transactional writer.
create schema if not exists pigcity_private;
revoke all on schema pigcity_private from public, anon, authenticated;

create table public.town_citizens (
  town_id uuid not null references public.towns(id) on delete cascade,
  citizen_id bigint not null check (citizen_id between 0 and 9007199254740991),
  tracking_id uuid,
  name text,
  trait text,
  appearance jsonb check (jsonb_typeof(appearance) = 'object'),
  age_game_seconds numeric check (age_game_seconds >= 0),
  health numeric check (health between 0 and 100),
  happiness numeric check (happiness between 0 and 100),
  food numeric check (food between 0 and 100),
  water numeric check (water between 0 and 100),
  map text check (map in ('home', 'city', 'park')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (town_id, citizen_id)
);

create table public.town_resource_balances (
  town_id uuid not null references public.towns(id) on delete cascade,
  resource text not null check (resource in ('coins', 'hay', 'water', 'veg')),
  quantity numeric not null check (quantity >= 0 and quantity < 'Infinity'::numeric),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (town_id, resource)
);

comment on table public.town_citizens is 'Current residents projected from the accepted cloud checkpoint. Citizen IDs belong to the save town, not the telemetry town.';
comment on table public.town_resource_balances is 'Observed current town resources from the accepted checkpoint. Not an economic ledger or independently writable inventory.';

alter table public.town_citizens enable row level security;
alter table public.town_resource_balances enable row level security;
revoke all on public.town_citizens, public.town_resource_balances from public, anon, authenticated;
grant select on public.town_citizens, public.town_resource_balances to authenticated;

create policy town_citizens_owner_read on public.town_citizens for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
create policy town_resource_balances_owner_read on public.town_resource_balances for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

create view public.town_population_summary with (security_invoker = true) as
select town_id, count(*) as resident_count, avg(happiness) as average_happiness, avg(health) as average_health
from public.town_citizens
group by town_id;
revoke all on public.town_population_summary from public, anon, authenticated;
grant select on public.town_population_summary to authenticated;

-- Save input is legacy player data. Return null for missing, wrongly typed, or
-- out-of-bounds measurements. The checkpoint itself is never altered.
create function pigcity_private.checkpoint_number(
  p_value jsonb, p_min numeric, p_max numeric default null
) returns numeric
language sql immutable set search_path = '' as $$
  select case when pg_catalog.jsonb_typeof(p_value) = 'number' then
    case when p_value::numeric >= p_min and (p_max is null or p_value::numeric <= p_max)
      then p_value::numeric end
  end;
$$;

create function pigcity_private.project_town_checkpoint(p_town_id uuid, p_state jsonb)
returns void
language plpgsql set search_path = '' as $$
begin
  -- For corrupt imports with duplicate IDs, use the first occurrence,
  -- matching the simulation's first-match lookups. Skip unusable IDs.
  with candidates as (
    select pig, ordinal,
      pigcity_private.checkpoint_number(pig -> 'id', 0, 9007199254740991) as id
    from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(p_state -> 'pigs') = 'array' then p_state -> 'pigs' else '[]'::jsonb end
    ) with ordinality as element(pig, ordinal)
  ), residents as materialized (
    select distinct on (id) id::bigint as citizen_id,
      case when pig ->> 'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        then (pig ->> 'trackingId')::uuid end as tracking_id,
      case when pg_catalog.jsonb_typeof(pig -> 'name') = 'string' then pig ->> 'name' end as name,
      case when pg_catalog.jsonb_typeof(pig -> 'trait') = 'string' then pig ->> 'trait' end as trait,
      case when pg_catalog.jsonb_typeof(pig -> 'skin') = 'object' then pig -> 'skin' end as appearance,
      pigcity_private.checkpoint_number(pig -> 'age', 0) as age_game_seconds,
      pigcity_private.checkpoint_number(pig -> 'health', 0, 100) as health,
      pigcity_private.checkpoint_number(pig -> 'joy', 0, 100) as happiness,
      pigcity_private.checkpoint_number(pig -> 'food', 0, 100) as food,
      pigcity_private.checkpoint_number(pig -> 'water', 0, 100) as water,
      case
        when pig ->> 'loc' is null then 'home'
        when pig ->> 'loc' in ('home', 'city', 'park') then pig ->> 'loc'
      end as map
    from candidates
    where id = pg_catalog.trunc(id)
    order by id, ordinal
  ), synced as (
    insert into public.town_citizens as current (
      town_id, citizen_id, tracking_id, name, trait, appearance, age_game_seconds, health, happiness, food, water, map
    )
    select p_town_id, citizen_id, tracking_id, name, trait, appearance, age_game_seconds, health, happiness, food, water, map
    from residents
    on conflict (town_id, citizen_id) do update set
      tracking_id = excluded.tracking_id, name = excluded.name, trait = excluded.trait,
      appearance = excluded.appearance, age_game_seconds = excluded.age_game_seconds,
      health = excluded.health, happiness = excluded.happiness, food = excluded.food,
      water = excluded.water, map = excluded.map, updated_at = now()
    where (current.tracking_id, current.name, current.trait, current.appearance, current.age_game_seconds,
           current.health, current.happiness, current.food, current.water, current.map)
      is distinct from
          (excluded.tracking_id, excluded.name, excluded.trait, excluded.appearance, excluded.age_game_seconds,
           excluded.health, excluded.happiness, excluded.food, excluded.water, excluded.map)
  )
  delete from public.town_citizens c
  where c.town_id = p_town_id and not exists (select 1 from residents r where r.citizen_id = c.citizen_id);

  with balances as materialized (
    select resource, quantity
    from (values ('coins'), ('hay'), ('water'), ('veg')) as keys(resource)
    cross join lateral (select pigcity_private.checkpoint_number(p_state -> resource, 0) as quantity) as value
    where quantity is not null
  ), synced as (
    insert into public.town_resource_balances as current (town_id, resource, quantity)
    select p_town_id, resource, quantity from balances
    on conflict (town_id, resource) do update set quantity = excluded.quantity, updated_at = now()
    where current.quantity is distinct from excluded.quantity
  )
  delete from public.town_resource_balances b
  where b.town_id = p_town_id and not exists (select 1 from balances n where n.resource = b.resource);
end;
$$;

-- The existing owner-checked INSERT/save/restore writes towns.state. The
-- trigger can maintain the read model without giving clients table writes.
create function pigcity_private.sync_cloud_town_checkpoint()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pigcity_private.project_town_checkpoint(new.id, new.state);
  return new;
end;
$$;

revoke all on function pigcity_private.checkpoint_number(jsonb, numeric, numeric) from public, anon, authenticated;
revoke all on function pigcity_private.project_town_checkpoint(uuid, jsonb) from public, anon, authenticated;
revoke all on function pigcity_private.sync_cloud_town_checkpoint() from public, anon, authenticated;

create trigger towns_project_first_checkpoint
after insert on public.towns
for each row execute function pigcity_private.sync_cloud_town_checkpoint();

create trigger towns_project_changed_checkpoint
after update of state on public.towns
for each row when (old.state is distinct from new.state)
execute function pigcity_private.sync_cloud_town_checkpoint();

-- Keep the backfill and trigger installation in the same migration transaction.
do $$
declare
  existing record;
begin
  for existing in select id, state from public.towns loop
    perform pigcity_private.project_town_checkpoint(existing.id, existing.state);
  end loop;
end;
$$;

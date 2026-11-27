
create table if not exists public.city_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  state jsonb not null,
  created_at timestamptz not null default now(),
  constraint city_shares_state_size check (octet_length(state::text) <= 2000000)
);
create index if not exists city_shares_owner_created_idx on public.city_shares(owner_id, created_at desc);
alter table public.city_shares enable row level security;
revoke all on public.city_shares from public, anon, authenticated;
grant select, insert, delete on public.city_shares to authenticated;
create policy "Owner can list shared snapshots" on public.city_shares
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owner can publish a snapshot" on public.city_shares
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owner can unpublish a snapshot" on public.city_shares
  for delete to authenticated using ((select auth.uid()) = owner_id);
-- A public link can view a single unguessable snapshot by its UUID, but cannot list snapshots.
create or replace function public.get_shared_city(p_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('name', s.name, 'state', s.state, 'created_at', s.created_at)
  from public.city_shares s where s.id = p_id
$$;
revoke all on function public.get_shared_city(uuid) from public, anon, authenticated;
grant execute on function public.get_shared_city(uuid) to anon, authenticated;

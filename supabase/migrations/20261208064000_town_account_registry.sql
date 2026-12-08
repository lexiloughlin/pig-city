-- Normalize the account identities used by the first town ledger operations.
-- This does not add balances or change the checkpoint's write authority.

create table pigcity_private.economy_account_definitions (
  account_code text primary key check (length(account_code) between 1 and 64),
  owner_kind text not null check (owner_kind in ('town', 'system', 'resident', 'business')),
  currency_code text not null check (currency_code = 'coin'),
  active boolean not null default true,
  description text not null check (length(description) between 1 and 240),
  unique (account_code, owner_kind, currency_code)
);

revoke all on pigcity_private.economy_account_definitions from public, anon, authenticated;

insert into pigcity_private.economy_account_definitions
  (account_code, owner_kind, currency_code, description)
values
  ('town_wallet', 'town', 'coin', 'Town-owned coin wallet'),
  ('market_supplier', 'system', 'coin', 'Counterparty for market supply purchases'),
  ('checkpoint_restore_adjustment', 'system', 'coin', 'Explicit checkpoint restore reconciliation');

comment on table pigcity_private.economy_account_definitions is
  'Server-owned account code and owner-kind definitions. It defines identities, not balances.';

create table public.town_accounts (
  town_id uuid not null references public.towns(id) on delete cascade,
  account_code text not null,
  owner_kind text not null check (owner_kind in ('town', 'system', 'resident', 'business')),
  owner_key text not null check (length(owner_key) between 1 and 160),
  currency_code text not null check (currency_code = 'coin'),
  created_at timestamptz not null default clock_timestamp(),
  primary key (town_id, account_code),
  foreign key (account_code, owner_kind, currency_code)
    references pigcity_private.economy_account_definitions(account_code, owner_kind, currency_code)
    on update restrict on delete restrict,
  check (owner_kind <> 'town' or owner_key = town_id::text),
  check (owner_kind <> 'system' or owner_key = account_code)
);

create index town_accounts_town_owner
  on public.town_accounts (town_id, owner_kind, owner_key);

alter table public.town_accounts enable row level security;
revoke all on public.town_accounts from public, anon, authenticated;
grant select on public.town_accounts to authenticated;

create policy town_accounts_owner_read on public.town_accounts for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));

create function pigcity_private.ensure_town_economy_accounts()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.town_accounts (town_id, account_code, owner_kind, owner_key, currency_code)
  select new.id, d.account_code, d.owner_kind,
         case when d.owner_kind = 'town' then new.id::text else d.account_code end,
         d.currency_code
  from pigcity_private.economy_account_definitions d
  where d.active and d.owner_kind in ('town', 'system')
  on conflict (town_id, account_code) do nothing;
  return new;
end;
$$;

revoke all on function pigcity_private.ensure_town_economy_accounts() from public, anon, authenticated;

create trigger towns_create_economy_accounts
after insert on public.towns
for each row execute function pigcity_private.ensure_town_economy_accounts();

insert into public.town_accounts (town_id, account_code, owner_kind, owner_key, currency_code)
select t.id, d.account_code, d.owner_kind,
       case when d.owner_kind = 'town' then t.id::text else d.account_code end,
       d.currency_code
from public.towns t
cross join pigcity_private.economy_account_definitions d
where d.active and d.owner_kind in ('town', 'system')
on conflict (town_id, account_code) do nothing;

alter table public.town_ledger_entries
  add constraint town_ledger_entries_account_fk
  foreign key (town_id, account_code)
  references public.town_accounts (town_id, account_code)
  on update restrict on delete restrict;

comment on table public.town_accounts is
  'Town-scoped identities for accounts referenced by economic postings. Balances remain checkpoint-derived until a domain cutover.';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');

async function main() {
  const db = await PGlite.create();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create schema pigcity_private;
    create type public.save_reason as enum ('autosave','restore','import','upload');
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    create table public.players (id uuid primary key);
    create table public.towns (
      id uuid primary key,
      player_id uuid not null references public.players(id),
      name text not null default 'Pig City',
      state jsonb not null,
      version integer not null default 1,
      pig_count integer not null default 0,
      building_count integer not null default 0,
      coins integer not null default 0,
      device text
    );
    alter table public.towns enable row level security;
    grant select on public.towns to authenticated;
    create policy towns_owner_read on public.towns for select to authenticated
      using (player_id = (select auth.uid()));
    create table pigcity_private.economy_account_definitions (
      account_code text primary key,
      owner_kind text not null,
      currency_code text not null,
      active boolean not null,
      description text not null
    );
    insert into pigcity_private.economy_account_definitions values
      ('town_wallet','town','coin',true,'Town wallet'),
      ('coin_issuance','system','coin',true,'Issuance');
    create table public.town_accounts (
      town_id uuid not null,
      account_code text not null,
      owner_kind text not null,
      owner_key text not null,
      currency_code text not null,
      primary key (town_id, account_code)
    );
    create table public.town_ledger_transactions (
      town_id uuid not null,
      transaction_id uuid not null,
      operation_id uuid not null,
      actor_id uuid,
      kind text not null,
      product_code text,
      resource text,
      quantity numeric,
      amount numeric,
      ruleset_version integer not null,
      expected_version integer not null,
      result_version integer not null,
      simulation_time numeric,
      occurred_at timestamptz,
      recorded_at timestamptz,
      receipt jsonb,
      primary key (town_id, transaction_id),
      unique (town_id, operation_id)
    );
    create table public.town_ledger_entries (
      town_id uuid not null,
      transaction_id uuid not null,
      line_number smallint not null,
      account_code text not null,
      amount numeric not null,
      primary key (town_id, transaction_id, line_number)
    );
    create function public.save_town(
      p_town_id uuid, p_expected_version integer, p_state jsonb,
      p_name text, p_pig_count integer, p_building_count integer,
      p_coins integer, p_device text, p_reason public.save_reason
    ) returns integer language plpgsql as $$
    begin
      update public.towns set state=p_state, version=version+1,
        pig_count=p_pig_count, building_count=p_building_count,
        coins=p_coins, device=p_device
      where id=p_town_id and version=p_expected_version;
      if not found then raise exception 'conflict'; end if;
      return (select version from public.towns where id=p_town_id);
    end $$;
  `);

  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220072200_resident_wallets.sql'), 'utf8');
  await db.exec('begin;\n' + migration + '\ncommit;');

  const alice = '10000000-0000-4000-8000-000000000001';
  const townId = '20000000-0000-4000-8000-000000000001';
  const pigId = '30000000-0000-4000-8000-000000000001';
  await db.query('insert into auth.users (id) values ($1)', [alice]);
  await db.query('insert into public.players (id) values ($1)', [alice]);
  const state = {
    coins: 100,
    pigs: [{ id: 1, trackingId: pigId, name: 'Mochi' }],
    buildings: [],
    pigLife: { residents: { 1: { coins: 12 } } },
  };
  await db.query('insert into public.towns (id, player_id, name, state, coins) values ($1,$2,$3,$4::jsonb,100)', [townId, alice, 'Wallet Town', JSON.stringify(state)]);
  await db.query("insert into public.town_accounts (town_id,account_code,owner_kind,owner_key,currency_code) values ($1::uuid,'town_wallet','town',$1::text,'coin')", [townId]);
  await db.exec("select set_config('request.jwt.claim.sub', '" + alice + "', false)");
  await db.exec('set role authenticated');

  const wageOperation = '40000000-0000-4000-8000-000000000001';
  const wage = (await db.query(
    'select public.grant_town_resident_wallet($1,$2,$3,$4,$5,$6,$7) as receipt',
    [townId, 1, wageOperation, pigId, 16, 'wage', 240],
  )).rows[0].receipt;
  assert.equal(wage.replayed, false);
  assert.equal(wage.balance_after, 28);
  const wageReplay = (await db.query(
    'select public.grant_town_resident_wallet($1,$2,$3,$4,$5,$6,$7) as receipt',
    [townId, 1, wageOperation, pigId, 16, 'wage', 240],
  )).rows[0].receipt;
  assert.equal(wageReplay.replayed, true);

  const rewardOperation = '40000000-0000-4000-8000-000000000002';
  const reward = (await db.query(
    'select public.grant_town_resident_wallet($1,$2,$3,$4,$5,$6,$7) as receipt',
    [townId, 2, rewardOperation, pigId, 5, 'reward', 300],
  )).rows[0].receipt;
  assert.equal(reward.replayed, false);
  assert.equal(reward.balance_after, 33);

  const wallet = (await db.query(
    'select balance_coins, opening_balance_coins from public.town_resident_wallets where town_id=$1 and pig_tracking_id=$2',
    [townId, pigId],
  )).rows[0];
  assert.equal(Number(wallet.balance_coins), 33);
  assert.equal(Number(wallet.opening_balance_coins), 12);
  assert.equal((await db.query(
    'select count(*)::int as count from public.town_resident_wallet_operations where town_id=$1',
    [townId],
  )).rows[0].count, 2);

  await db.exec('reset role');
  await db.exec("select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000001', false)");
  await db.exec('set role authenticated');
  assert.equal((await db.query('select * from public.town_resident_wallets')).rows.length, 0);

  console.log('PASS resident wallet SQL: opening balance, wage/reward, replay and owner RLS');
  await db.close();
}

main().catch(error => { console.error(error); process.exit(1); });

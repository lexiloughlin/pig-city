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
    create table public.town_resident_wallets (
      town_id uuid not null,
      pig_tracking_id uuid not null,
      opening_balance_coins numeric not null,
      balance_coins numeric not null,
      created_at timestamptz default clock_timestamp(),
      updated_at timestamptz default clock_timestamp(),
      primary key (town_id, pig_tracking_id)
    );
    alter table public.town_resident_wallets enable row level security;
    grant select on public.town_resident_wallets to authenticated;
    create policy resident_wallet_owner_read on public.town_resident_wallets
      for select to authenticated
      using (town_id in (select id from public.towns where player_id=(select auth.uid())));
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
    create function pigcity_private.resident_wallet_jsonb_set(
      p_target jsonb, p_path text[], p_value jsonb, p_create_missing boolean
    ) returns jsonb language sql immutable as $$
      select pg_catalog.jsonb_set(p_target, p_path, p_value, p_create_missing)
    $$;
  `);

  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220073000_resident_spending.sql'), 'utf8');
  await db.exec('begin;\n' + migration + '\ncommit;');

  const alice = '10000000-0000-4000-8000-000000000001';
  const townId = '20000000-0000-4000-8000-000000000001';
  const pigId = '30000000-0000-4000-8000-000000000001';
  const operationId = '40000000-0000-4000-8000-000000000001';
  await db.query('insert into auth.users (id) values ($1)', [alice]);
  await db.query('insert into public.players (id) values ($1)', [alice]);
  const state = {
    coins: 100,
    pigs: [{ id: 1, trackingId: pigId, name: 'Mochi' }],
    pigLife: { residents: { 1: { coins: 20 } } },
  };
  await db.query('insert into public.towns (id, player_id, name, state, coins) values ($1,$2,$3,$4::jsonb,100)', [townId, alice, 'Spend Town', JSON.stringify(state)]);
  await db.query("insert into public.town_resident_wallets (town_id,pig_tracking_id,opening_balance_coins,balance_coins) values ($1,$2,20,20)", [townId, pigId]);
  await db.query("insert into public.town_accounts (town_id,account_code,owner_kind,owner_key,currency_code) values ($1::uuid,'store_revenue','system','store_revenue','coin')", [townId]);

  await db.exec("select set_config('request.jwt.claim.sub', '" + alice + "', false)");
  await db.exec('set role authenticated');
  const receipt = (await db.query(
    'select public.spend_town_resident_wallet($1,$2,$3,$4,$5,$6,$7,$8,$9) as receipt',
    [townId, 1, operationId, pigId, 'store_revenue', 'gala_apples', 2, 6, 240],
  )).rows[0].receipt;
  assert.equal(receipt.replayed, false);
  assert.equal(receipt.balance_after, 14);
  const replay = (await db.query(
    'select public.spend_town_resident_wallet($1,$2,$3,$4,$5,$6,$7,$8,$9) as receipt',
    [townId, 1, operationId, pigId, 'store_revenue', 'gala_apples', 2, 6, 240],
  )).rows[0].receipt;
  assert.equal(replay.replayed, true);
  assert.equal(Number((await db.query(
    'select balance_coins from public.town_resident_wallets where town_id=$1 and pig_tracking_id=$2',
    [townId, pigId],
  )).rows[0].balance_coins), 14);

  await assert.rejects(
    db.query(
      'select public.spend_town_resident_wallet($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [townId, 2, '40000000-0000-4000-8000-000000000002', pigId, 'store_revenue', 'gala_apples', 20, 100, 240],
    ),
    /insufficient_funds/,
  );

  await db.exec('reset role');
  await db.exec("select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000001', false)");
  await db.exec('set role authenticated');
  assert.equal((await db.query('select * from public.town_resident_spend_operations')).rows.length, 0);

  console.log('PASS resident spending SQL: debit, merchant credit, replay and owner RLS');
  await db.close();
}

main().catch(error => { console.error(error); process.exit(1); });

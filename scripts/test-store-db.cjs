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
    create table public.town_resource_balances (
      town_id uuid not null,
      resource text not null,
      quantity numeric not null,
      primary key (town_id, resource)
    );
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
    create table pigcity_private.economy_account_definitions (
      account_code text primary key,
      owner_kind text not null,
      currency_code text not null,
      active boolean not null,
      description text not null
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

  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220062000_store_inventory.sql'), 'utf8');
  await db.exec('begin;\n' + migration + '\ncommit;');

  const alice = '10000000-0000-4000-8000-000000000001';
  const townId = '20000000-0000-4000-8000-000000000001';
  const pigId = '30000000-0000-4000-8000-000000000001';
  const bakeryId = '40000000-0000-4000-8000-000000000001';
  const cafeId = '40000000-0000-4000-8000-000000000002';
  const ramenId = '40000000-0000-4000-8000-000000000003';
  const marketId = '40000000-0000-4000-8000-000000000004';
  const storeId = '40000000-0000-4000-8000-000000000005';
  const operation = '50000000-0000-4000-8000-000000000001';

  await db.query('insert into public.players (id) values ($1)', [alice]);
  await db.query('insert into auth.users (id) values ($1)', [alice]);
  const state = {
    coins: 100,
    pigs: [{ id: 1, trackingId: pigId, name: 'Mochi' }],
    buildings: [
      { trackingId: bakeryId, type: 'mochibakery', x: 1, y: 1, lvl: 1 },
      { trackingId: cafeId, type: 'cafe', x: 3, y: 1, lvl: 1 },
      { trackingId: ramenId, type: 'tokiramen', x: 5, y: 1, lvl: 1 },
      { trackingId: marketId, type: 'misomarket', x: 7, y: 1, lvl: 1 },
      { trackingId: storeId, type: 'store', x: 9, y: 1, lvl: 1 },
    ],
    pigLife: { residents: { 1: { coins: 100, meals: 50, joy: 70 } } },
    storeV1: { version: 1, shops: {}, pigs: {}, moves: [] },
  };
  await db.query('insert into public.towns (id, player_id, name, state, version, coins) values ($1,$2,$3,$4::jsonb,1,100)', [townId, alice, 'Store Town', JSON.stringify(state)]);
  await db.exec("select set_config('request.jwt.claim.sub', '" + alice + "', false)");
  await db.exec('set role authenticated');

  const products = [
    [operation, bakeryId, 'berry_bun'],
    ['50000000-0000-4000-8000-000000000002', cafeId, 'hay_latte'],
    ['50000000-0000-4000-8000-000000000003', ramenId, 'ramen_bowl'],
    ['50000000-0000-4000-8000-000000000004', marketId, 'veggie_basket'],
    ['50000000-0000-4000-8000-000000000005', storeId, 'flower_bouquet'],
  ];
  let expected = 1;
  for (const [operationId, shopId, sku] of products) {
    const result = (await db.query(
      'select public.purchase_town_store_product($1,$2,$3,$4,$5,$6,$7) as receipt',
      [townId, expected, operationId, pigId, shopId, sku, 240],
    )).rows[0].receipt;
    assert.equal(result.replayed, false);
    assert.equal(result.sku, sku);
    expected = result.result_version;

    const replay = (await db.query(
      'select public.purchase_town_store_product($1,$2,$3,$4,$5,$6,$7) as receipt',
      [townId, expected - 1, operationId, pigId, shopId, sku, 240],
    )).rows[0].receipt;
    assert.equal(replay.replayed, true);
  }

  const inventory = (await db.query(
    'select count(*)::int as count from public.town_resident_inventory where town_id=$1 and pig_tracking_id=$2',
    [townId, pigId],
  )).rows[0].count;
  assert.equal(inventory, 5);
  const shopCount = (await db.query(
    'select count(*)::int as count from public.town_store_inventory where town_id=$1',
    [townId],
  )).rows[0].count;
  assert.equal(shopCount, 5);
  const operations = (await db.query(
    'select count(*)::int as count from public.town_store_operations where town_id=$1',
    [townId],
  )).rows[0].count;
  assert.equal(operations, 5);

  await db.exec('reset role');
  await db.exec("select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000001', false)");
  await db.exec('set role authenticated');
  assert.equal((await db.query('select * from public.town_store_operations')).rows.length, 0);

  console.log('PASS store SQL: all five products, replay, resident/shop inventory and owner RLS');
  await db.close();
}

main().catch(error => { console.error(error); process.exit(1); });

'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');

async function main() {
  const db = await PGlite.create();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create schema pigcity_private;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      create table public.towns(
        id uuid primary key,
        player_id uuid not null,
        name text not null default 'Pig City',
        state jsonb not null,
        version integer not null default 1,
        pig_count integer not null default 0,
        building_count integer not null default 0,
        coins integer not null default 0,
        device text
      );
      create table pigcity_private.store_product_catalog(
        sku text primary key,
        display_name text not null,
        shop_types text[] not null,
        price_coins integer not null,
        initial_stock integer not null,
        meal_boost integer not null default 0,
        joy_boost integer not null default 0,
        active boolean not null default true
      );
      create table public.town_store_inventory(
        town_id uuid not null references public.towns(id),
        shop_tracking_id uuid not null,
        sku text not null,
        quantity integer not null,
        capacity integer not null,
        updated_at timestamptz not null default clock_timestamp(),
        primary key(town_id, shop_tracking_id, sku)
      );
      create function public.spend_town_resident_wallet(
        p_town_id uuid, p_expected_version integer, p_operation_id uuid,
        p_pig_tracking_id uuid, p_recipient_account_code text,
        p_item_sku text, p_quantity integer, p_amount_coins integer
      ) returns jsonb language sql stable as $$
        select jsonb_build_object(
          'town_id', p_town_id,
          'operation_id', p_operation_id,
          'pig_tracking_id', p_pig_tracking_id,
          'item_sku', p_item_sku,
          'quantity', p_quantity,
          'amount', p_amount_coins,
          'expected_version', p_expected_version,
          'result_version', p_expected_version + 1,
          'replayed', false
        )
      $$;
    `);

    const migration = path.join(__dirname, '../supabase/migrations/20261221000000_excel_economy_vertical_slice.sql');
    await db.exec('begin;\n' + fs.readFileSync(migration, 'utf8') + '\ncommit;');

    const owner = '10000000-0000-4000-8000-000000000001';
    const other = '10000000-0000-4000-8000-000000000002';
    const town = '20000000-0000-4000-8000-000000000001';
    const pig = '30000000-0000-4000-8000-000000000001';
    const shop = '40000000-0000-4000-8000-000000000001';
    const operation = '50000000-0000-4000-8000-000000000001';
    await db.exec(`insert into auth.users(id) values('${owner}'),('${other}');
      insert into public.towns(id,player_id,state,version,pig_count,building_count,coins)
      values('${town}','${owner}','{"pigs":[]}',1,1,1,20);
      insert into public.town_store_inventory(town_id,shop_tracking_id,sku,quantity,capacity)
      values('${town}','${shop}','strawberry_cupcake',5,5);`);
    await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false); set role authenticated`);

    const run = async (sql, params) => (await db.query(sql, params)).rows;
    const first = (await run(
      'select public.purchase_excel_economy_strawberry_cupcake($1,1,$2,$3,$4,1) receipt',
      [town, operation, pig, shop]
    ))[0].receipt;
    assert.equal(first.product_external_id, 'P01511');
    assert.equal(first.amount, 6);
    assert.equal(first.result_version, 2);

    const replay = (await run(
      'select public.purchase_excel_economy_strawberry_cupcake($1,1,$2,$3,$4,1) receipt',
      [town, operation, pig, shop]
    ))[0].receipt;
    assert.equal(replay.replayed, true);
    await db.exec('reset role');
    assert.equal((await run(
      'select quantity from public.town_store_inventory where town_id=$1 and shop_tracking_id=$2 and sku=$3',
      [town, shop, 'strawberry_cupcake']
    ))[0].quantity, 4);

    await db.exec(`select set_config('request.jwt.claim.sub','${other}',false); set role authenticated`);
    await assert.rejects(run(
      'select public.purchase_excel_economy_strawberry_cupcake($1,1,$2,$3,$4,1)',
      [town, '50000000-0000-4000-8000-000000000002', pig, shop]
    ), /not_found/i);
    await db.exec('reset role');

    console.log('PASS Excel economy PGlite: migration parse, normalized seed, purchase replay, inventory deduction and owner isolation');
  } finally {
    await db.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

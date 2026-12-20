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
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      create table public.towns(
        id uuid primary key,
        player_id uuid not null,
        name text not null default 'Pig City',
        state jsonb not null,
        version integer not null default 1
      );
      grant select on public.towns to authenticated;
    `);
    const migration = path.join(__dirname, '../supabase/migrations/20261222000000_excel_citizen_population_pool.sql');
    await db.exec('begin;\n' + fs.readFileSync(migration, 'utf8') + '\ncommit;');
    const seed = path.join(__dirname, '../supabase/migrations/20261222001000_excel_citizen_population_seed.sql');
    await db.exec(fs.readFileSync(seed, 'utf8'));
    await db.exec(fs.readFileSync(seed, 'utf8'));

    const owner = '10000000-0000-4000-8000-000000000001';
    const other = '10000000-0000-4000-8000-000000000002';
    const town = '20000000-0000-4000-8000-000000000001';
    const pig = '30000000-0000-4000-8000-000000000001';
    await db.exec(`insert into auth.users(id) values('${owner}'),('${other}');
      insert into public.towns(id,player_id,state,version)
      values('${town}','${owner}','{"pigs":[]}',1);`);

    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_pool')).rows[0].n, 1000);
    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_households')).rows[0].n, 400);
    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_jobs')).rows[0].n, 675);
    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_relationships')).rows[0].n, 2996);
    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_favorites')).rows[0].n, 1000);
    await db.query(
      `insert into public.town_excel_citizen_activations
        (town_id,citizen_external_id,pig_tracking_id,source_household_external_id,activated_at)
       values($1,$2,$3,$4,clock_timestamp())`,
      [town, 'C0001', pig, 'H0001']
    );
    await db.query(
      `insert into public.town_excel_citizen_employment
        (town_id,citizen_external_id,pig_tracking_id,job_external_id,start_day)
       values($1,$2,$3,$4,1)`,
      [town, 'C0001', pig, 'J0001']
    );

    await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false); set role authenticated`);
    const run = async (sql, params) => (await db.query(sql, params)).rows;
    assert.equal((await run(
      'select count(*)::integer as n from public.town_excel_citizen_activations where town_id=$1',
      [town]
    ))[0].n, 1);
    await db.exec('reset role');
    await db.exec(`select set_config('request.jwt.claim.sub','${other}',false); set role authenticated`);
    assert.equal((await run(
      'select count(*)::integer as n from public.town_excel_citizen_activations where town_id=$1',
      [town]
    ))[0].n, 0);
    await db.exec('reset role');


    console.log('PASS Excel citizen PGlite: normalized pool schema, household, activation, employment, and owner RLS');
  } finally {
    await db.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

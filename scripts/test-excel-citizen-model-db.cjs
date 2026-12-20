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
      create type public.save_reason as enum ('autosave','restore','import','upload');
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
      grant select on public.towns to authenticated;
      create table public.town_household_assignments(
        town_id uuid not null,
        pig_tracking_id uuid not null,
        property_tracking_id uuid not null,
        assignment_role text not null,
        moved_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        primary key(town_id,pig_tracking_id)
      );
      create function public.save_town(
        p_town_id uuid,p_expected_version integer,p_state jsonb,p_name text,
        p_pig_count integer,p_building_count integer,p_coins integer,
        p_device text,p_reason public.save_reason
      ) returns integer language plpgsql as $$
      begin
        update public.towns set state=p_state,version=version+1
        where id=p_town_id and version=p_expected_version;
        if not found then raise exception 'conflict'; end if;
        return p_expected_version+1;
      end $$;
      create function public.grant_town_resident_wallet(
        p_town_id uuid,p_expected_version integer,p_operation_id uuid,
        p_pig_tracking_id uuid,p_amount_coins integer,p_kind text,
        p_simulation_time numeric
      ) returns jsonb language sql stable as $$
        select pg_catalog.jsonb_build_object(
          'town_id',p_town_id,
          'operation_id',p_operation_id,
          'pig_tracking_id',p_pig_tracking_id,
          'amount',p_amount_coins,
          'kind',p_kind,
          'expected_version',p_expected_version,
          'result_version',p_expected_version+1,
          'replayed',false
        )
      $$;
      create function pigcity_private.jsonb_set_path(
        p_target jsonb,p_path text[],p_value jsonb,p_create_missing boolean
      ) returns jsonb language plpgsql as $$
      declare v_result jsonb; v_child jsonb;
      begin
        if cardinality(p_path)=1 then
          return pg_catalog.jsonb_set(p_target,p_path,p_value,p_create_missing);
        end if;
        v_child:=p_target->p_path[1];
        if v_child is null then v_child='{}'::jsonb; end if;
        v_child:=pigcity_private.jsonb_set_path(v_child,p_path[2:cardinality(p_path)],p_value,p_create_missing);
        v_result:=pg_catalog.jsonb_set(p_target,p_path[1:1],v_child,p_create_missing);
        return v_result;
      end $$;
    `);
    const migration = path.join(__dirname, '../supabase/migrations/20261222000000_excel_citizen_population_pool.sql');
    await db.exec('begin;\n' + fs.readFileSync(migration, 'utf8') + '\ncommit;');
    const seed = path.join(__dirname, '../supabase/migrations/20261222001000_excel_citizen_population_seed.sql');
    await db.exec(fs.readFileSync(seed, 'utf8'));
    await db.exec(fs.readFileSync(seed, 'utf8'));
    const activation = path.join(__dirname, '../supabase/migrations/20261222002000_excel_citizen_activation_authority.sql');
    await db.exec('begin;\n' + fs.readFileSync(activation, 'utf8') + '\ncommit;');
    const employment = path.join(__dirname, '../supabase/migrations/20261222003000_excel_citizen_employment_authority.sql');
    await db.exec('begin;\n' + fs.readFileSync(employment, 'utf8') + '\ncommit;');

    const owner = '10000000-0000-4000-8000-000000000001';
    const other = '10000000-0000-4000-8000-000000000002';
    const town = '20000000-0000-4000-8000-000000000001';
    const pig = '30000000-0000-4000-8000-000000000001';
    await db.exec(`insert into auth.users(id) values('${owner}'),('${other}');
      insert into public.towns(id,player_id,state,version)
      values('${town}','${owner}',
        '{"pigs":[],"buildings":[{"type":"hutch","trackingId":"40000000-0000-4000-8000-000000000001","lvl":1}]}',1);`);

    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_pool')).rows[0].n, 1000);
    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_households')).rows[0].n, 400);
    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_jobs')).rows[0].n, 675);
    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_relationships')).rows[0].n, 2996);
    assert.equal((await db.query('select count(*)::integer as n from public.excel_citizen_favorites')).rows[0].n, 1000);
    await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false); set role authenticated`);
    const run = async (sql, params) => (await db.query(sql, params)).rows;
    const operation = '50000000-0000-4000-8000-000000000001';
    const property = '40000000-0000-4000-8000-000000000001';
    const first = (await run(
      'select public.activate_excel_town_citizen($1,1,$2,$3,$4,null) receipt',
      [town, operation, 'C0003', property]
    ))[0].receipt;
    assert.equal(first.citizen_external_id, 'C0003');
    assert.equal(first.result_version, 2);
    assert.equal(first.replayed, false);
    const replay = (await run(
      'select public.activate_excel_town_citizen($1,1,$2,$3,$4,null) receipt',
      [town, operation, 'C0003', property]
    ))[0].receipt;
    assert.equal(replay.replayed, true);
    assert.equal((await run(
      'select count(*)::integer as n from public.town_excel_citizen_activations where town_id=$1',
      [town]
    ))[0].n, 1);
    const activatedPig = (await run(
      'select pig_tracking_id::text as id from public.town_excel_citizen_activations where town_id=$1 and citizen_external_id=$2',
      [town, 'C0003']
    ))[0].id;
    const jobOperation = '51000000-0000-4000-8000-000000000001';
    const jobAssignment = (await run(
      'select public.assign_excel_citizen_job($1,2,$2,$3,$4,$5) receipt',
      [town, jobOperation, 'C0003', 'J0003', property]
    ))[0].receipt;
    assert.equal(jobAssignment.job_external_id, 'J0003');
    assert.equal(jobAssignment.pig_tracking_id, activatedPig);
    assert.equal(jobAssignment.result_version, 3);
    const jobReplay = (await run(
      'select public.assign_excel_citizen_job($1,2,$2,$3,$4,$5) receipt',
      [town, jobOperation, 'C0003', 'J0003', property]
    ))[0].receipt;
    assert.equal(jobReplay.replayed, true);
    const shiftOperation = '52000000-0000-4000-8000-000000000001';
    const shift = (await run(
      'select public.record_excel_citizen_shift($1,3,$2,$3,$4,1,$5) receipt',
      [town, shiftOperation, 'C0003', 'J0003', 'worked']
    ))[0].receipt;
    assert.equal(shift.attendance_status, 'worked');
    assert.equal(shift.wage_coins, 17);
    const shiftReplay = (await run(
      'select public.record_excel_citizen_shift($1,3,$2,$3,$4,1,$5) receipt',
      [town, shiftOperation, 'C0003', 'J0003', 'worked']
    ))[0].receipt;
    assert.equal(shiftReplay.replayed, true);
    await assert.rejects(run(
      'select public.assign_excel_citizen_job($1,3,$2,$3,$4,$5)',
      [town, '53000000-0000-4000-8000-000000000001', 'C0003', 'J0003', property]
    ), /already_employed/i);
    const absentOperation = '54000000-0000-4000-8000-000000000001';
    const absent = (await run(
      'select public.record_excel_citizen_shift($1,3,$2,$3,$4,2,$5) receipt',
      [town, absentOperation, 'C0003', 'J0003', 'absent']
    ))[0].receipt;
    assert.equal(absent.attendance_status, 'absent');
    assert.equal(absent.wage_coins, 0);
    await db.exec('reset role');
    await db.exec(`select set_config('request.jwt.claim.sub','${other}',false); set role authenticated`);
    assert.equal((await run(
      'select count(*)::integer as n from public.town_excel_citizen_activations where town_id=$1',
      [town]
    ))[0].n, 0);
    await db.exec('reset role');


    console.log('PASS Excel citizen PGlite: pool seed, replay-safe activation, checkpoint pig/profile, housing, and owner RLS');
  } finally {
    await db.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

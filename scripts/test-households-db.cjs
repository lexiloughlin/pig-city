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
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
  `);
  await db.exec(`
    create table public.players (id uuid primary key);
    create table public.towns (
      id uuid primary key,
      player_id uuid not null references public.players(id),
      state jsonb not null,
      created_at timestamptz default now(),
      updated_at timestamptz default now()
    );
    grant select on public.towns to authenticated;
    alter table public.towns enable row level security;
    create policy towns_owner_read on public.towns for select to authenticated
      using (player_id = (select auth.uid()));
  `);

  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220060000_town_households.sql'), 'utf8');
  await db.exec('begin;\n' + migration + '\ncommit;');

  const alice = '10000000-0000-4000-8000-000000000001';
  const townId = '20000000-0000-4000-8000-000000000001';
  const pigId = '30000000-0000-4000-8000-000000000001';
  const propertyId = '40000000-0000-4000-8000-000000000001';
  const choreId = '50000000-0000-4000-8000-000000000001';
  const assessmentId = '60000000-0000-4000-8000-000000000001';
  await db.query('insert into public.players (id) values ($1)', [alice]);
  const state = {
    households: {
      assignments: [{ pigTrackingId: pigId, propertyTrackingId: propertyId, role: 'resident' }],
      upkeep: [{ propertyTrackingId: propertyId, cleanliness: 82, maintenance: 91, taxOwedCoins: 3, taxPaidThroughDay: 2 }],
      chores: [{ choreId, pigTrackingId: pigId, propertyTrackingId: propertyId, choreKey: 'sweep', gameDay: 3, completed: true, completedAt: '2026-12-20T00:00:00Z' }],
      taxes: [{ assessmentId, propertyTrackingId: propertyId, gameDay: 3, amountCoins: 3, status: 'owed', paidAt: null }],
    },
  };
  await db.query('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)', [townId, alice, JSON.stringify(state)]);

  await db.exec("select set_config('request.jwt.claim.sub', '" + alice + "', false)");
  await db.exec('set role authenticated');
  const assignmentRows = (await db.query('select * from public.town_household_assignments')).rows;
  const upkeepRows = (await db.query('select * from public.town_household_upkeep')).rows;
  const choreRows = (await db.query('select * from public.town_household_chores')).rows;
  const taxRows = (await db.query('select * from public.town_property_tax_assessments')).rows;
  assert.equal(assignmentRows.length, 1);
  assert.equal(Number(upkeepRows[0].cleanliness), 82);
  assert.equal(choreRows[0].chore_key, 'sweep');
  assert.equal(Number(taxRows[0].amount_coins), 3);

  await db.exec('reset role');
  await db.exec("select set_config('request.jwt.claim.sub', '" + '70000000-0000-4000-8000-000000000001' + "', false)");
  await db.exec('set role authenticated');
  assert.equal((await db.query('select * from public.town_household_assignments')).rows.length, 0);
  console.log('household SQL: projection, grants and owner RLS passed');
  await db.close();
}

main().catch(error => { console.error(error); process.exit(1); });

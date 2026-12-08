// Run against a disposable PostgreSQL engine:
// PIGCITY_PGLITE=/absolute/path/to/@electric-sql/pglite node scripts/test-corporate-towers-db.cjs
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');
const T = require('../assets/js/corporate-towers');

const migrationDir = join(__dirname, '../supabase/migrations');
const migrations = readdirSync(migrationDir).filter(f => f.endsWith('.sql')).sort();
const alice = '10000000-0000-0000-0000-000000000001', bob = '10000000-0000-0000-0000-000000000002';
const aliceTown = '20000000-0000-0000-0000-000000000001', bobTown = '20000000-0000-0000-0000-000000000002', oldTown = '20000000-0000-0000-0000-000000000003';
const id = n => `30000000-0000-0000-0000-${String(n).padStart(12, '0')}`;

async function main() {
  const db = await PGlite.create();
  const rows = async (sql, p) => (await db.query(sql, p)).rows;
  const setRole = async (role, player = '') => {
    await db.exec('reset role');
    await rows("select set_config('request.jwt.claim.sub', $1, false)", [player]);
    await db.exec('set role ' + role);
  };
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      grant usage on schema auth to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant usage, select on sequences to anon, authenticated;
    `);
    for (const file of migrations) await db.exec('begin;\n' + readFileSync(join(migrationDir, file), 'utf8') + '\ncommit;');
    await rows('insert into auth.users (id) values ($1), ($2)', [alice, bob]);

    // the catalogue is seeded exactly from the runtime definitions
    const defs = await rows('select * from public.corporate_tower_definitions order by sort_order');
    assert.equal(defs.length, 30);
    for (const [i, d] of T.defs.entries()) {
      const r = defs[i];
      assert.deepEqual([r.code, r.building_type, r.name, r.sector, r.silhouette, r.floors, r.build_cost, r.job_title, r.job_pay, r.job_every, r.job_slots, r.main_color, r.accent_color, r.interior_wall, r.interior_floor],
        [d.code, d.type, d.name, d.sector, d.silhouette, d.floors, d.cost, d.job.title, d.job.pay, d.job.every, d.job.slots, d.color, d.accent, d.wall, d.floor]);
    }

    // old saves with no towers keep working and show nothing in the view
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)',
      [oldTown, alice, JSON.stringify({ schema: 7, clock: 1, pigs: [], buildings: [{ trackingId: id(9), type: 'hutch', x: 1, y: 1, lvl: 1 }], coins: 5 })]);
    assert.equal((await rows('select count(*)::int as n from public.town_corporate_towers'))[0].n, 0);

    // placed towers are projected and reportable per owner
    const city = a => a.map((t, i) => ({ trackingId: id(a.indexOf(t) + (t === a[0] ? 100 : 200)), type: t, x: i * 3, y: 0, lvl: i + 1 }));
    const aliceCity = [
      { trackingId: id(101), type: 'ct_timothytech', x: 0, y: 0, lvl: 1 },
      { trackingId: id(102), type: 'ct_squeaklaw', x: 3, y: 0, lvl: 3 },
      { trackingId: id(103), type: 'bakery', x: 6, y: 0, lvl: 1 },
    ];
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)',
      [aliceTown, alice, JSON.stringify({ schema: 7, clock: 2, pigs: [], buildings: [], city: aliceCity, coins: 5 })]);
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)',
      [bobTown, bob, JSON.stringify({ schema: 7, clock: 2, pigs: [], buildings: [], city: [{ trackingId: id(201), type: 'ct_pigcitycapital', x: 0, y: 0, lvl: 2 }], coins: 5 })]);

    await setRole('authenticated', alice);
    const mine = await rows('select tower_code, floors, level, job_slots_at_level, sector, silhouette from public.town_corporate_towers order by tower_code');
    assert.deepEqual(mine, [
      { tower_code: 'squeaklaw', floors: 6, level: 3, job_slots_at_level: 4, sector: 'law', silhouette: 'brick' },
      { tower_code: 'timothytech', floors: 20, level: 1, job_slots_at_level: 4, sector: 'tech', silhouette: 'spire' },
    ]);
    assert.equal((await rows('select count(*)::int as n from public.corporate_tower_definitions'))[0].n, 30);

    // the catalogue and view are read-only for players; other owners and anonymous users see nothing
    await assert.rejects(db.exec("update public.corporate_tower_definitions set build_cost = 1"), /permission denied/);
    await assert.rejects(db.exec("delete from public.corporate_tower_definitions"), /permission denied/);
    await assert.rejects(db.exec("insert into public.corporate_tower_definitions (code) values ('hack')"), /permission denied/);
    await setRole('authenticated', bob);
    assert.deepEqual(await rows('select tower_code from public.town_corporate_towers'), [{ tower_code: 'pigcitycapital' }]);
    await setRole('anon');
    await assert.rejects(db.exec('select * from public.corporate_tower_definitions'), /permission denied/);
    await assert.rejects(db.exec('select * from public.town_corporate_towers'), /permission denied/);

    // definition constraints reject bad data even for the owner role
    await db.exec('reset role');
    await assert.rejects(db.exec(`insert into public.corporate_tower_definitions (code, building_type, name, sector, silhouette, floors, build_cost, job_title, job_pay, job_every, job_slots, main_color, accent_color, interior_wall, interior_floor, sort_order)
      values ('badtower', 'ct_other', 'Bad', 'bank', 'glass', 10, 10, 'x', 1, 1, array[1,2,3], '#000000', '#ffffff', 1, 1, 99)`), /check|violates/);
    await assert.rejects(db.exec(`insert into public.corporate_tower_definitions (code, building_type, name, sector, silhouette, floors, build_cost, job_title, job_pay, job_every, job_slots, main_color, accent_color, interior_wall, interior_floor, sort_order)
      values ('badtwo', 'ct_badtwo', 'Bad', 'bank', 'glass', 10, 10, 'x', 1, 1, array[3,2,1], '#000000', '#ffffff', 1, 1, 98)`), /check|violates/);
    console.log('PASS corporate towers database: seed matches runtime, owner-scoped view, old saves intact, read-only catalogue, constraints and anon isolation');
  } finally {
    await db.close();
  }
}
main().catch(e => { console.error(e); process.exit(1); });

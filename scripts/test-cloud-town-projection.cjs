// Run against a disposable PostgreSQL engine:
// PIGCITY_PGLITE=/absolute/path/to/@electric-sql/pglite node scripts/test-cloud-town-projection.cjs
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');

const migrationDir = join(__dirname, '../supabase/migrations');
const projectionMigration = '20261126020013_normalize_town_citizens_and_resources.sql';
const migrations = readdirSync(migrationDir).filter(file => file.endsWith('.sql')).sort();
const alice = '10000000-0000-0000-0000-000000000001';
const bob = '10000000-0000-0000-0000-000000000002';
const town = '20000000-0000-0000-0000-000000000001';
const secondTown = '20000000-0000-0000-0000-000000000002';
const trackingId = '30000000-0000-0000-0000-000000000001';

async function main() {
  const db = await PGlite.create();
  const rows = async (sql, parameters) => (await db.query(sql, parameters)).rows;
  const applyMigrations = async files => {
    for (const file of files) {
      await db.exec('begin;\n' + readFileSync(join(migrationDir, file), 'utf8') + '\ncommit;');
    }
  };

  try {
    // Emulate Supabase identity and public default grants without an external
    // auth service or service-role keys. PostgreSQL itself enforces RLS.
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      grant usage on schema auth to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant usage, select on sequences to anon, authenticated;
    `);

    await applyMigrations(migrations.filter(file => file < projectionMigration));
    await rows('insert into auth.users (id) values ($1), ($2)', [alice, bob]);

    const legacy = {
      schema: 1, clock: 42, buildings: [{ type: 'hutch', x: 1, y: 1 }],
      coins: 8.125, hay: 0, water: 6,
      pigs: [
        { id: 1, name: 'Mochi', trackingId, skin: { base: '#fff' }, age: 999, health: 100, joy: 73.25 },
        { id: 1, name: 'Duplicate ignored' },
        { id: 2, name: 'Toki', loc: 'city', joy: 0, water: 16 },
        { id: -7 }, { id: 3.5 }, { id: '4' }, { id: 9007199254740992 }, null,
        { id: 5, trackingId: 'invalid', health: 105, food: '25', loc: 'unknown' },
      ],
    };
    const accepted = { ...legacy, coins: 12.625, veg: 4, pigs: [{ ...legacy.pigs[0], name: 'Mochi Updated', joy: 80 }] };
    const save = (version, state) => rows('select public.save_town($1, $2, $3::jsonb) as version', [town, version, JSON.stringify(state)]);
    const setRole = async (role, player = '') => {
      await db.exec('reset role');
      await rows("select set_config('request.jwt.claim.sub', $1, false)", [player]);
      await db.exec('set role ' + role);
    };
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)', [town, alice, JSON.stringify(legacy)]);

    await applyMigrations(migrations.filter(file => file >= projectionMigration));

    await setRole('authenticated', alice);
    assert.deepEqual(await rows('select id, updated_at from public.players'), [{ id: alice, updated_at: null }]);
    assert.deepEqual(await rows(
      'update public.players set display_name = $2 where id = $1 returning id, display_name, updated_at is not null as timestamped',
      [alice, 'Alice P.'],
    ), [{ id: alice, display_name: 'Alice P.', timestamped: true }]);
    const pigs = await rows('select citizen_id::int, tracking_id, name, happiness::text, health::text, food::text, map from public.town_citizens order by citizen_id');
    assert.deepEqual(pigs, [
      { citizen_id: 1, tracking_id: trackingId, name: 'Mochi', happiness: '73.25', health: '100', food: null, map: 'home' },
      { citizen_id: 2, tracking_id: null, name: 'Toki', happiness: '0', health: null, food: null, map: 'city' },
      { citizen_id: 5, tracking_id: null, name: null, happiness: null, health: null, food: null, map: null },
    ]);
    assert.deepEqual(await rows('select resource, quantity::text from public.town_resource_balances order by resource'), [
      { resource: 'coins', quantity: '8.125' }, { resource: 'hay', quantity: '0' }, { resource: 'water', quantity: '6' },
    ]);
    assert.deepEqual((await rows('select state from public.towns where id = $1', [town]))[0].state, legacy);
    assert.equal((await rows('select resident_count::int from public.town_population_summary'))[0].resident_count, 3);
    const reports = await db.exec(readFileSync(join(__dirname, '../DATABASE_QUERIES.sql'), 'utf8'));
    assert.deepEqual(reports.slice(-3).map(report => report.rows.length), [1, 3, 3]);

    const share = (await rows(
      'insert into public.city_shares (owner_id, name, state) values ($1, $2, $3::jsonb) returning id',
      [alice, 'Published town', JSON.stringify(legacy)],
    ))[0];
    assert.deepEqual(await rows('select id from public.city_shares'), [share]);

    await assert.rejects(db.exec("update public.town_resource_balances set quantity = 99"), /permission denied/);
    await assert.rejects(db.exec("delete from public.town_citizens"), /permission denied/);
    await assert.rejects(rows('select pigcity_private.project_town_checkpoint($1, $2::jsonb)', [town, '{}']), /permission denied/);

    assert.equal((await save(1, accepted))[0].version, 2);
    assert.deepEqual(await rows('select citizen_id::int, name from public.town_citizens'), [{ citizen_id: 1, name: 'Mochi Updated' }]);
    const updated = await rows('select resource, quantity::text, updated_at::text from public.town_resource_balances order by resource');
    await assert.rejects(save(1, legacy), /conflict/);
    assert.equal((await save(2, accepted))[0].version, 3);
    assert.deepEqual(await rows('select resource, quantity::text, updated_at::text from public.town_resource_balances order by resource'), updated);

    await db.exec('begin');
    assert.equal((await save(3, { ...accepted, pigs: [], coins: 90 }))[0].version, 4);
    assert.deepEqual(await rows('select citizen_id from public.town_citizens'), []);
    await db.exec('rollback');
    assert.equal((await rows('select version from public.towns'))[0].version, 3);
    assert.deepEqual(await rows('select citizen_id::int from public.town_citizens'), [{ citizen_id: 1 }]);

    // The projection can sanitize an old malformed checkpoint for reports,
    // but restoring that checkpoint into the game is unsafe.
    await assert.rejects(rows('select public.restore_town($1, 1)', [town]), /invalid_save/);
    assert.equal((await rows('select public.restore_town($1, 2) as version', [town]))[0].version, 4);
    assert.equal((await rows('select resident_count::int from public.town_population_summary'))[0].resident_count, 1);
    assert.deepEqual(await rows("select quantity::text from public.town_resource_balances where resource = 'coins'"), [{ quantity: '12.625' }]);
    assert.deepEqual((await rows('select state from public.town_versions where town_id = $1 and version = 1', [town]))[0].state, legacy);

    await setRole('authenticated', bob);
    assert.deepEqual(await rows("update public.players set display_name = 'Wrong owner' where id = $1 returning id", [alice]), []);
    assert.deepEqual(await rows('select id, updated_at from public.players'), [{ id: bob, updated_at: null }]);
    assert.deepEqual(await rows('select id from public.city_shares'), []);
    await assert.rejects(rows("insert into public.city_shares (owner_id, name, state) values ($1, 'Wrong owner', '{}')", [alice]), /row-level security/);
    assert.deepEqual(await rows('delete from public.city_shares where id = $1 returning id', [share.id]), []);
    for (const table of ['town_citizens', 'town_resource_balances', 'town_population_summary']) {
      assert.deepEqual(await rows('select * from public.' + table), []);
    }
    await assert.rejects(save(4, accepted), /not_found/);
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)', [secondTown, bob, JSON.stringify(accepted)]);
    assert.deepEqual(await rows('select town_id, citizen_id::int from public.town_citizens'), [{ town_id: secondTown, citizen_id: 1 }]);
    const malformed = { pigs: {}, coins: -1, hay: '7', water: null, veg: 0 };
    await rows('select public.save_town($1, 1, $2::jsonb)', [secondTown, JSON.stringify(malformed)]);
    assert.deepEqual(await rows('select citizen_id from public.town_citizens'), []);
    assert.deepEqual(await rows('select resource, quantity::text from public.town_resource_balances'), [{ resource: 'veg', quantity: '0' }]);
    await rows('delete from public.towns where id = $1', [secondTown]);
    await db.exec('reset role');
    assert.deepEqual(await rows('select town_id from public.town_resource_balances where town_id = $1', [secondTown]), []);

    await setRole('anon');
    for (const table of ['town_citizens', 'town_resource_balances', 'town_population_summary']) {
      await assert.rejects(rows('select * from public.' + table), /permission denied/);
    }
    await assert.rejects(rows('select id from public.city_shares'), /permission denied/);
    const getShare = id => rows('select public.get_shared_city($1) as snapshot', [id]);
    const snapshot = (await getShare(share.id))[0].snapshot;
    assert.equal(snapshot.name, 'Published town');
    assert.deepEqual(snapshot.state, legacy);
    assert.equal((await getShare(town))[0].snapshot, null);

    await setRole('authenticated', alice);
    assert.deepEqual(await rows('delete from public.city_shares where id = $1 returning id', [share.id]), [share]);
    await setRole('anon');
    assert.equal((await getShare(share.id))[0].snapshot, null);
    await db.exec('reset role');
    const engine = (await rows('show server_version'))[0].server_version;
    console.log(`PASS PostgreSQL ${engine}: profile timestamps, legacy backfill, exact balances, first save, conflicts, no-op writes, rollback, restore, cascade, owner RLS, denied client writes, and public-link sharing`);
  } finally {
    await db.close();
  }
}

main().catch(error => {
  console.error(error.message);
  console.error(error.query || '');
  process.exitCode = 1;
});

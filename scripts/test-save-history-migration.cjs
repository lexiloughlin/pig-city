'use strict';
// PIGCITY_PGLITE can point at a PostgreSQL fixture runtime if not installed in this repo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');

const alice = '10000000-0000-0000-0000-000000000001';
const bob = '10000000-0000-0000-0000-000000000002';
const townId = '20000000-0000-0000-0000-000000000001';
const original = {
  townName: 'Original City', pigs: [{ id: 7, name: 'Biscuit' }],
  buildings: [{ type: 'hutch', house: { items: [{ type: 'bed' }] } }],
  city: [{ type: 'bakery' }], coins: 21.25, custom: 'preserved',
};
const newer = { ...original, schema: 7, coins: 97, townName: 'Updated City' };

async function main() {
  const db = await PGlite.create();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as
        $$select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb$$;
      grant usage on schema auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    `);
    const run = async (sql, params) => (await db.query(sql, params)).rows;
    const migrations = path.join(__dirname, '../supabase/migrations');
    const migrationsInOrder = fs.readdirSync(migrations).filter(file => file.endsWith('.sql')).sort();
    const migration = migrationsInOrder.find(file => file.endsWith('_validated_town_restore.sql'));
    const apply = file => db.exec('begin;\n' + fs.readFileSync(path.join(migrations, file), 'utf8') + '\ncommit;');
    for (const file of migrationsInOrder.filter(file => file < migration)) await apply(file);
    await run('insert into auth.users (id) values ($1), ($2)', [alice, bob]);
    await run("insert into public.towns (id, player_id, name, state, device) values ($1, $2, 'Original City', $3, 'web')",
      [townId, alice, JSON.stringify(original)]);
    await apply(migration);
    // Later forward migrations depend on the validated restore function and can
    // replace it. Exercise the final schema in chronological deployment order.
    for (const file of migrationsInOrder.filter(file => file > migration)) await apply(file);
    const role = async (name, player = '') => {
      await db.exec('reset role');
      await run("select set_config('request.jwt.claim.sub', $1, false)", [player]);
      await db.exec('set role ' + name);
    };
    const current = () => run('select version, state, name, pig_count, building_count, coins from public.towns');
    const save = (version, state) => run("select public.save_town($1, $2, $3, 'Updated City', 1, 1, 97)",
      [townId, version, JSON.stringify(state)]);
    const restore = (version, expected) => run('select public.restore_town($1, $2, $3) as version', [townId, version, expected]);
    await role('authenticated', alice);
    await save(1, newer);
    const baseline = await current();
    await assert.rejects(restore(1, 1), /conflict/);
    await assert.rejects(restore(17, 2), /not_found/);
    assert.deepEqual(await current(), baseline);
    await role('authenticated', bob);
    assert.deepEqual(await run('select state from public.town_versions'), []);
    await assert.rejects(restore(1, 2), /not_found/);
    await role('anon');
    await assert.rejects(restore(1, 2), /permission denied/);
    await role('authenticated', alice);
    assert.deepEqual(await restore(1, 2), [{ version: 3 }]);
    assert.deepEqual(await current(), [{ version: 3, state: original, name: 'Original City', pig_count: 1, building_count: 1, coins: 21 }]);
    assert.deepEqual(await run('select version, reason, state from public.town_versions order by version'), [
      { version: 1, reason: 'autosave', state: original },
      { version: 2, reason: 'autosave', state: newer },
      { version: 3, reason: 'restore', state: original },
    ]);
    assert.deepEqual(await run("select quantity::text from public.town_resource_balances where resource = 'coins'"), [{ quantity: '21.25' }]);
    await save(3, { ...newer, pigs: [{ id: 'bad' }] });
    await assert.rejects(restore(4, 4), /invalid_save/);
    await save(4, { ...newer, city: {} });
    await assert.rejects(restore(5, 5), /invalid_save/);
    assert.deepEqual(await restore(2, 5), [{ version: 6 }]);
    assert.deepEqual((await current())[0].state, newer);
    await assert.rejects(restore(2, 4), /conflict/);
    console.log('PASS PostgreSQL save history: existing checkpoint restore and undo, RLS, stale version, corrupt snapshot, projected resource state');
  } finally { await db.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

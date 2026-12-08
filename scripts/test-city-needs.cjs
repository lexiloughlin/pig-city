'use strict';
// City needs: rule evaluation, change detection, and the migration (definitions match the game rules,
// history views are owner-scoped, events go through ingest_gameplay).
// PIGCITY_PGLITE can point at a PostgreSQL fixture runtime if not installed in this repo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Needs = require('../assets/js/city-needs');

const b = (type, lvl) => (lvl ? { type, lvl } : { type });
const byKey = result => Object.fromEntries(result.needs.map(n => [n.key, n]));

// ---- rules ----
{
  const r = Needs.evaluate(0, [], 0);
  assert.equal(r.population, 0);
  assert.deepEqual(r.unmet, []);
  assert.equal(r.penalty, 0);
  assert.equal(byKey(r).hay.status, 'upcoming');
}
{
  // A new town (6 pigs, 1 hay, 1 water) meets its needs; with only one cottage (4 beds) housing is short.
  const r = byKey(Needs.evaluate(6, [b('hutch'), b('hay'), b('water')], 4));
  assert.equal(r.housing.status, 'unmet'); assert.equal(r.housing.required, 6); assert.equal(r.housing.have, 4);
  assert.equal(r.hay.required, 1); assert.equal(r.hay.status, 'met');
  assert.equal(r.water.required, 1); assert.equal(r.water.status, 'met');
  // At 7 pigs a second hay field is needed; water lasts until 9.
  const r7 = byKey(Needs.evaluate(7, [b('hay'), b('water')], 8));
  assert.equal(r7.hay.status, 'unmet'); assert.equal(r7.water.status, 'met');
  assert.equal(byKey(Needs.evaluate(9, [b('hay', 2), b('water')], 12)).water.status, 'unmet');
  assert.equal(r.parks.status, 'upcoming');   // starts at 8, within 3
  assert.equal(r.fire.status, 'inactive');
}
{
  // Level weighting: a level 3 hay field counts 2 and covers 8 pigs.
  const r = byKey(Needs.evaluate(8, [b('hay', 3), b('water', 2), b('water'), b('park')], 8));
  assert.equal(r.hay.have, 2); assert.equal(r.hay.status, 'met');
  assert.equal(r.water.have, 2.5); assert.equal(r.water.status, 'met');
  assert.equal(r.parks.status, 'met');
  assert.equal(r.health.status, 'upcoming');
}
{
  // Invalid levels count as level 1; non-objects are skipped.
  assert.equal(Needs.unitsOf({ type: 'hay', lvl: 9 }), 1);
  const r = byKey(Needs.evaluate(4, [null, 7, { type: 'hay', lvl: 'x' }], 4));
  assert.equal(r.hay.have, 1);
}
{
  // Large town missing every service: penalty is capped.
  const r = Needs.evaluate(40, [], 40);
  assert.deepEqual(new Set(r.unmet), new Set(['hay', 'water', 'parks', 'health', 'school', 'fire', 'police', 'employment', 'business_diversity']));
  assert.equal(r.penalty, Needs.MAX_PENALTY);
  assert.equal(byKey(r).fire.required, 2);
  assert.equal(r.next, null);
  // Vet or hospital both count toward health care.
  assert.equal(byKey(Needs.evaluate(40, [b('vet'), b('hospital')], 40)).health.status, 'met');
}

// ---- change detection ----
{
  const first = Needs.evaluate(16, [b('hay'), b('hay'), b('hay'), b('hay'), b('water'), b('water'), b('water'), b('water')], 16);
  const a = Needs.changes(undefined, first);
  assert.equal(a.baseline, true);
  // Baseline records unmet needs only.
  assert.deepEqual(a.changed.map(c => c.need).sort(), ['business_diversity', 'employment', 'fire', 'health', 'parks', 'school']);
  assert.ok(a.changed.every(c => c.previous_status === null && c.status === 'unmet' && c.definition_version === Needs.VERSION));
  // Same state again: nothing new.
  assert.deepEqual(Needs.changes(a.memory, first).changed, []);
  // Build a fire station: one 'met' change.
  const second = Needs.evaluate(16, [...Array(4)].map(() => b('hay')).concat([...Array(4)].map(() => b('water')), [b('fire')]), 16);
  const c = Needs.changes(a.memory, second);
  assert.equal(c.baseline, false);
  assert.deepEqual(c.changed.map(x => [x.need, x.previous_status, x.status]), [['fire', 'unmet', 'met']]);
  // Memory from another rules version is treated as a fresh baseline.
  assert.equal(Needs.changes({ v: 99, status: {} }, second).baseline, true);
  // Population falling below a threshold turns the need off quietly ('off' is recorded).
  const small = Needs.evaluate(3, [b('hay'), b('water')], 4);
  const d = Needs.changes(c.memory, small);
  assert.ok(d.changed.every(x => x.status === 'off'));
}

// ---- migration ----
async function migration() {
  let PGlite;
  try { ({ PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite')); }
  catch (e) { console.log('city needs: PGlite not installed; skipped the migration checks'); return; }
  const db = await PGlite.create();
  const alice = '10000000-0000-0000-0000-000000000001', bob = '10000000-0000-0000-0000-000000000002';
  const town = '20000000-0000-0000-0000-000000000001';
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
    const dir = path.join(__dirname, '../supabase/migrations');
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort())
      await db.exec('begin;\n' + fs.readFileSync(path.join(dir, file), 'utf8') + '\ncommit;');
    await run('insert into auth.users (id) values ($1), ($2)', [alice, bob]);
    const role = async (name, player = '') => {
      await db.exec('reset role');
      await run("select set_config('request.jwt.claim.sub', $1, false)", [player]);
      await db.exec('set role ' + name);
    };

    // Definitions match the game's rules exactly.
    await role('anon');
    const defs = await run('select * from public.city_need_definitions where definition_version = $1 order by need_key', [Needs.VERSION]);
    assert.equal(defs.length, Needs.NEEDS.length);
    for (const need of Needs.NEEDS) {
      const row = defs.find(d => d.need_key === need.key);
      assert.ok(row, need.key);
      assert.equal(row.name, need.name); assert.equal(row.icon, need.icon); assert.equal(row.build_hint, need.hint);
      assert.deepEqual(row.building_types, need.types); assert.equal(row.measure, need.measure);
      assert.equal(row.starts_at_population, need.from); assert.equal(Number(row.residents_per_unit), need.per);
      assert.equal(Number(row.happiness_penalty), need.penalty);
    }
    await assert.rejects(run("insert into public.city_need_definitions (need_key, definition_version, name, icon, building_types, measure, starts_at_population, residents_per_unit, build_hint) values ('x', 9, 'x', 'x', array['x'], 'buildings', 1, 1, 'x')"));
    await assert.rejects(run('select * from public.gameplay_city_need_history'));

    // Alice records two changes through the normal ingest path.
    await role('authenticated', alice);
    const memory0 = Needs.changes(undefined, Needs.evaluate(16, [], 16));
    const fireMet = Needs.changes(memory0.memory, Needs.evaluate(16, [b('fire')], 16)).changed.find(c => c.need === 'fire');
    const event = (id, data, time) => ({ id, town_id: town, kind: 'city_need_changed', entity_id: null, game_day: 2, game_time: time, occurred_at: new Date(Date.UTC(2026, 11, 4, 0, 0, time)).toISOString(), data });
    const fireUnmet = memory0.changed.find(c => c.need === 'fire');
    const batch = [event('11111111-1111-4111-8111-111111111111', fireUnmet, 10), event('22222222-2222-4222-8222-222222222222', fireMet, 20)];
    await run('select public.ingest_gameplay($1, $2, $3)', [town, JSON.stringify(batch), alice]);
    await run('select public.ingest_gameplay($1, $2, $3)', [town, JSON.stringify(batch), alice]); // retry is idempotent
    const history = await run("select need_key, status, previous_status, have_units, required_units, population from public.gameplay_city_need_history where need_key = 'fire' order by game_time");
    assert.deepEqual(history.map(h => [h.status, h.previous_status, Number(h.have_units), Number(h.required_units), h.population]),
      [['unmet', null, 0, 1, 16], ['met', 'unmet', 1, 1, 16]]);
    const latest = await run("select status, name, icon from public.gameplay_city_need_status where need_key = 'fire'");
    assert.deepEqual(latest, [{ status: 'met', name: 'Fire protection', icon: '🚒' }]);

    // Bob sees none of Alice's history.
    await role('authenticated', bob);
    assert.deepEqual(await run('select * from public.gameplay_city_need_history'), []);
    assert.deepEqual(await run('select * from public.gameplay_city_need_status'), []);
  } finally {
    await db.close();
  }
}

migration().then(() => console.log('city needs: all checks passed')).catch(e => { console.error(e); process.exit(1); });

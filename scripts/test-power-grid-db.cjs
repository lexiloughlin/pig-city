// PIGCITY_PGLITE=/absolute/path/to/@electric-sql/pglite node scripts/test-power-grid-db.cjs
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');
const PG = require('../assets/js/power-grid.js');
const dir = join(__dirname, '../supabase/migrations');
const alice = '10000000-0000-0000-0000-000000000001', bob = '10000000-0000-0000-0000-000000000002', town = '20000000-0000-0000-0000-000000000001';
(async () => {
  const db = await PGlite.create(), rows = async (s, p) => (await db.query(s, p)).rows;
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    grant usage on schema auth to anon, authenticated; create view public.pig_summary as select 1 as x;`);
  for (const f of ['20261113014625_gameplay_events_local_first.sql', '20261208080000_event_types_daily_wheek.sql', '20261208090000_power_grid.sql']) await db.exec(readFileSync(join(dir, f), 'utf8'));
  await db.exec(readFileSync(join(dir, '20261208090000_power_grid.sql'), 'utf8')); // idempotent
  // the seed matches CONFIG exactly
  const seeded = await rows('select * from public.energy_sources order by code');
  assert.equal(seeded.length, Object.keys(PG.CONFIG.sources).length);
  for (const r of seeded) { const c = PG.CONFIG.sources[r.code]; assert.deepEqual([r.building_type, r.build_cost, r.capacity_kw, r.storage_kwh, r.daily_cost, r.pollution, r.pattern], [c.building, c.build_cost, c.capacity_kw, c.storage_kwh, c.daily_cost, c.pollution, c.pattern], r.code); }
  await rows('insert into auth.users (id) values ($1), ($2)', [alice, bob]);
  await rows('insert into public.gameplay_towns (player_id, town_id) values ($1, $3), ($2, $3)', [alice, bob, town]);
  const ev = (p, id, kind, day, data, entity = null) => rows(`insert into public.gameplay_events (player_id,event_id,town_id,kind,entity_id,game_day,game_time,occurred_at,data,payload) values ($1,$2,$3,$4,$5,$6,0,now(),$7::jsonb,'{}')`, [p, id, town, kind, entity, day, JSON.stringify(data)]);
  await ev(alice, 'g1', 'grid_day', 2, { supply_kw_avg: 150, demand_kw_avg: 100, peak_shortfall_kw: 0, reserve_margin: .5, pollution: 2, plant_cost_paid_cents: 1800, plant_cost_owed_cents: 0 });
  await ev(alice, 'u1', 'utility_bill', 2, { workplace_type: 'cafe', kwh: 100, amount_cents: 100, paid_cents: 100, in_grace: false }, 'b0000000-0000-4000-8000-000000000001');
  await ev(alice, 'u2', 'utility_bill', 2, { workplace_type: 'hutch', kwh: 300, amount_cents: 300, paid_cents: 300, in_grace: false }, 'b0000000-0000-4000-8000-000000000002');
  await ev(bob, 'g2', 'grid_day', 2, { supply_kw_avg: 10, demand_kw_avg: 90, peak_shortfall_kw: 40, reserve_margin: -.8, pollution: 0, plant_cost_paid_cents: 0, plant_cost_owed_cents: 0 });
  const as = async (role, user = '') => { await db.exec('reset role'); await rows("select set_config('request.jwt.claim.sub', $1, false)", [user]); await db.exec('set role ' + role); };
  await as('authenticated', alice);
  const sum = await rows('select * from public.v_grid_summary');
  assert.equal(sum.length, 1); assert.equal(+sum[0].reserve_margin, .5); assert.equal(+sum[0].average_bill, 2);
  assert.equal((await rows('select count(*)::int n from public.v_utility_bills'))[0].n, 2);
  await as('authenticated', bob);
  const bobSum = await rows('select * from public.v_grid_summary'); assert.equal(bobSum.length, 1); assert.equal(+bobSum[0].peak_shortfall_kw, 40);
  assert.equal((await rows('select count(*)::int n from public.v_utility_bills'))[0].n, 0, 'bills are per account');
  await assert.rejects(() => rows(`update public.energy_sources set build_cost = 1`), /permission/i);
  await as('anon'); await assert.rejects(() => rows('select * from public.v_grid_daily'), /permission/i);
  await db.close();
  console.log('PASS Power grid database: idempotent migration, seed equals engine config, views, per-account isolation, read-only config, signed-out denied');
})().catch(e => { console.error(e); process.exit(1); });

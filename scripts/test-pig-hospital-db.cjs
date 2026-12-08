// PIGCITY_PGLITE=/absolute/path/to/@electric-sql/pglite node scripts/test-pig-hospital-db.cjs
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');
const H = require('../assets/js/pig-hospital.js');
const dir = join(__dirname, '../supabase/migrations');
const alice = '10000000-0000-0000-0000-000000000001', bob = '10000000-0000-0000-0000-000000000002', town = '20000000-0000-0000-0000-000000000001';
(async () => {
  const db = await PGlite.create(), rows = async (s, p) => (await db.query(s, p)).rows;
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    grant usage on schema auth to anon, authenticated; create view public.pig_summary as select 1 as x;`);
  for (const f of ['20261113014625_gameplay_events_local_first.sql', '20261208080000_event_types_daily_wheek.sql', '20261208100000_pig_hospital.sql']) await db.exec(readFileSync(join(dir, f), 'utf8'));
  await db.exec(readFileSync(join(dir, '20261208100000_pig_hospital.sql'), 'utf8')); // idempotent
  const lv = await rows('select * from public.hospital_levels order by level');
  assert.equal(lv.length, 3);
  for (const r of lv) assert.deepEqual([r.beds, r.coverage_tiles, +r.heal_multiplier], [H.beds(r.level), H.coverage(r.level), H.CONFIG.level_mult[r.level - 1]], 'level ' + r.level);
  await rows('insert into auth.users (id) values ($1), ($2)', [alice, bob]);
  await rows('insert into public.gameplay_towns (player_id, town_id) values ($1, $3), ($2, $3)', [alice, bob, town]);
  const ev = (p, id, kind, day, data, entity) => rows(`insert into public.gameplay_events (player_id,event_id,town_id,kind,entity_id,game_day,game_time,occurred_at,data,payload) values ($1,$2,$3,$4,$5,$6,0,now(),$7::jsonb,'{}')`, [p, id, town, kind, entity, day, JSON.stringify(data)]);
  const pig = 'c0000000-0000-4000-8000-000000000001';
  await ev(alice, 'h1', 'hospital_admitted', 4, { mode: 'ambulance', health_before: 35, workplace_type: 'hospital' }, pig);
  await ev(alice, 'h2', 'hospital_waiting', 4, { health_before: 30 }, pig);
  await ev(alice, 'h3', 'hospital_discharged', 4, { health_before: 35, health_after: 99, stay_seconds: 8, workplace_type: 'hospital' }, pig);
  await ev(bob, 'h4', 'hospital_admitted', 4, { mode: 'walk', health_before: 50 }, pig);
  const as = async (role, user = '') => { await db.exec('reset role'); await rows("select set_config('request.jwt.claim.sub', $1, false)", [user]); await db.exec('set role ' + role); };
  await as('authenticated', alice);
  const s = (await rows('select * from public.v_hospital_summary'))[0];
  assert.deepEqual([s.admissions, s.ambulance_trips, s.waited, s.discharges, +s.avg_stay_seconds, +s.avg_health_gained], [1, 1, 1, 1, 8, 64]);
  await as('authenticated', bob);
  assert.equal((await rows('select * from public.v_hospital_summary'))[0].discharges, 0);
  assert.equal((await rows('select count(*)::int n from public.v_hospital_visits'))[0].n, 1, 'visits are per account');
  await assert.rejects(() => rows('update public.hospital_levels set beds = 99'), /permission/i);
  await as('anon'); await assert.rejects(() => rows('select * from public.v_hospital_visits'), /permission/i);
  await db.close();
  console.log('PASS Pig hospital database: idempotent migration, seed equals engine config, summary view, per-account isolation, read-only config, signed-out denied');
})().catch(e => { console.error(e); process.exit(1); });

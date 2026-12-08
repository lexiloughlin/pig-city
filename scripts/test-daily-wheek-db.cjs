// Run against a disposable PostgreSQL engine:
// PIGCITY_PGLITE=/absolute/path/to/@electric-sql/pglite node scripts/test-daily-wheek-db.cjs
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');
const dir = join(__dirname, '../supabase/migrations');
const wheek = '20261208080000_event_types_daily_wheek.sql';
const alice = '10000000-0000-0000-0000-000000000001', bob = '10000000-0000-0000-0000-000000000002';
const town = '20000000-0000-0000-0000-000000000001';
(async () => {
  const db = await PGlite.create(), rows = async (s, p) => (await db.query(s, p)).rows;
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    grant usage on schema auth to anon, authenticated;`);
  // Only the gameplay log tables are needed. The legacy view the old migration alters is stubbed.
  await db.exec('create view public.pig_summary as select 1 as x;');
  await db.exec(readFileSync(join(dir, '20261113014625_gameplay_events_local_first.sql'), 'utf8'));
  await db.exec(readFileSync(join(dir, wheek), 'utf8'));
  await db.exec(readFileSync(join(dir, wheek), 'utf8')); // idempotent re-run must not fail or duplicate seeds
  await rows('insert into auth.users (id) values ($1), ($2)', [alice, bob]);
  await rows('insert into public.gameplay_towns (player_id, town_id) values ($1, $3), ($2, $3)', [alice, bob, town]);
  const ins = (p, id, kind, day, t) => rows(`insert into public.gameplay_events (player_id,event_id,town_id,kind,game_day,game_time,occurred_at,data,payload) values ($1,$2,$3,$4,$5,$6,now(),'{}','{}')`, [p, id, town, kind, day, t]);
  await ins(alice, 'a1', 'building_built', 4, 1); await ins(alice, 'a2', 'birth', 4, 2); await ins(alice, 'a3', 'wage_paid', 4, 3); await ins(alice, 'a4', 'job_left', 4, 4);
  await ins(bob, 'b1', 'birth', 4, 1);
  const as = async (role, user = '') => { await db.exec('reset role'); await rows("select set_config('request.jwt.claim.sub', $1, false)", [user]); await db.exec('set role ' + role); };
  assert.equal((await rows('select count(*)::int n from public.event_types where code = $1', ['birth']))[0].n, 1);
  await as('authenticated', alice);
  const head = await rows('select event_id, rank::int from public.v_daily_headlines where game_day = 4 order by rank');
  assert.deepEqual(head.map(r => r.event_id), ['a2', 'a1', 'a4'], 'ranked by importance; wages never appear');
  assert.deepEqual(head.map(r => r.rank), [1, 2, 3]);
  await as('authenticated', bob);
  assert.deepEqual((await rows('select event_id from public.v_daily_headlines')).map(r => r.event_id), ['b1'], 'another account sees only its own events');
  await assert.rejects(() => rows(`insert into public.event_types (code,category,importance) values ('x','y',1)`), /permission|policy/i, 'players cannot edit event types');
  await as('anon');
  await assert.rejects(() => rows('select * from public.v_daily_headlines'), /permission/i, 'signed-out users cannot read');
  await db.close();
  console.log('PASS Daily Wheek database: idempotent migration, ranked headlines, no wage noise, per-account isolation, read-only event types, signed-out denied');
})().catch(e => { console.error(e); process.exit(1); });

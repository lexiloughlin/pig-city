'use strict';
// Signed-in cloud flow, end to end, without the network: the real game page and the real assets/cloud.js run
// in headless Chrome, and every database call they make is executed against a throwaway PostgreSQL (PGlite)
// that has every migration in supabase/migrations applied, as the signed-in player's role with RLS on.
// Only the Supabase transport and sign-in are replaced by a small bridge (assets/vendor/supabase-*.js).
//
// Covers: an existing cloud town joining the City Journey (nothing overwritten, original version kept),
// the progression record written after a cloud save, a level claim and its reward record, no double payment
// after a reload, and restoring an earlier cloud version through Cloud history.
//
//   PIGCITY_PLAYWRIGHT=/path/to/playwright PIGCITY_PGLITE=/path/to/@electric-sql/pglite \
//     [PIGCITY_CHROME=/usr/bin/google-chrome] node scripts/test-cloud-progression-chrome.cjs
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { oldTown } = require('./city-journey-page-scripts.cjs');

let chromium, PGlite;
try { ({ chromium } = require(process.env.PIGCITY_PLAYWRIGHT || 'playwright')); ({ PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite')); }
catch (e) { console.log('cloud progression (Chrome): Playwright or PGlite not installed; skipped'); process.exit(0); }

const ROOT = path.join(__dirname, '..');
const ALICE = '10000000-0000-0000-0000-000000000001';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const NAME = /^[a-z_][a-z0-9_]*$/;

// The page-side stand-in for supabase-js: same call shapes the game uses, forwarded to window.__pigDb.
const BRIDGE = `window.supabase = { createClient() {
  const user = { id: '${ALICE}', email: 'alice@example.test' };
  const builder = table => { const q = { op: 'select', table, columns: '*', filters: [], order: null, limit: null, single: false };
    const api = { select(c) { if (q.op === 'insert') q.returning = c || '*'; else q.columns = c || '*'; return api; }, insert(row) { q.op = 'insert'; q.row = row; return api; },
      update(row) { q.op = 'unsupported'; return api; }, upsert(row) { q.op = 'unsupported'; return api; }, delete() { q.op = 'unsupported'; return api; },
      eq(k, v) { q.filters.push([k, '=', v]); return api; }, neq(k, v) { q.filters.push([k, '<>', v]); return api; }, order(k, o) { q.order = [k, !o || o.ascending !== false]; return api; },
      limit(n) { q.limit = n; return api; }, single() { q.single = 'one'; return api; }, maybeSingle() { q.single = 'maybe'; return api; }, then(a, b) { return window.__pigDb(q).then(a, b); } };
    return api; };
  return { auth: { onAuthStateChange(cb) { setTimeout(() => cb('INITIAL_SESSION', { user }), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      getSession: async () => ({ data: { session: { user, access_token: 'test-token' } }, error: null }), getUser: async () => ({ data: { user }, error: null }), signOut: async () => ({ error: null }) },
    from: builder, rpc: (fn, args) => window.__pigDb({ op: 'rpc', fn, args: args || {} }) };
} };`;

(async () => {
  const db = await PGlite.create();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb$$;
    grant usage on schema auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
  const dir = path.join(ROOT, 'supabase/migrations');
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await db.exec('begin;\n' + fs.readFileSync(path.join(dir, file), 'utf8') + '\ncommit;');
  await db.query('insert into auth.users (id, email) values ($1, $2)', [ALICE, 'alice@example.test']);

  // One connection: calls are serialized. Player calls run as `authenticated` with the player's JWT subject.
  let chain = Promise.resolve();
  const serial = fn => { const next = chain.then(fn, fn); chain = next.catch(() => {}); return next; };
  const asPlayer = fn => serial(async () => {
    await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ALICE]); await db.exec('set role authenticated');
    try { return await fn(); } finally { await db.exec('reset role'); }
  });
  const admin = (sql, params) => serial(async () => { await db.exec('reset role'); return (await db.query(sql, params)).rows; });
  const param = v => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
  const calls = [];
  async function handle(q) {
    calls.push(q.op === 'rpc' ? 'rpc:' + q.fn : q.op + ':' + q.table);
    try {
      if (q.op === 'rpc') {
        assert.ok(NAME.test(q.fn)); const keys = Object.keys(q.args); keys.forEach(k => assert.ok(NAME.test(k)));
        const rows = await asPlayer(async () => (await db.query(`select public.${q.fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`, keys.map(k => param(q.args[k])))).rows);
        return { data: rows[0].r, error: null };
      }
      assert.ok(NAME.test(q.table));
      if (q.op === 'insert') {
        const keys = Object.keys(q.row); keys.forEach(k => assert.ok(NAME.test(k)));
        const rows = await asPlayer(async () => (await db.query(`insert into public.${q.table} (${keys.join(', ')}) values (${keys.map((k, i) => '$' + (i + 1)).join(', ')}) returning ${q.returning || '*'}`, keys.map(k => param(q.row[k])))).rows);
        return { data: q.single ? rows[0] : rows, error: null };
      }
      if (q.op !== 'select') return { data: null, error: { message: 'not supported by the test bridge' } };
      assert.ok(/^[a-z0-9_*, ]+$/.test(q.columns)); q.filters.forEach(f => assert.ok(NAME.test(f[0])));
      const sql = `select ${q.columns} from public.${q.table}` + (q.filters.length ? ' where ' + q.filters.map((f, i) => `${f[0]} ${f[1]} $${i + 1}`).join(' and ') : '')
        + (q.order ? ` order by ${q.order[0]} ${q.order[1] ? 'asc' : 'desc'}` : '') + (q.limit ? ' limit ' + Number(q.limit) : '');
      const rows = await asPlayer(async () => (await db.query(sql, q.filters.map(f => param(f[2])))).rows);
      if (q.single === 'one') return rows.length === 1 ? { data: rows[0], error: null } : { data: null, error: { message: 'expected one row, got ' + rows.length } };
      if (q.single === 'maybe') return { data: rows[0] || null, error: null };
      return { data: rows, error: null };
    } catch (e) { return { data: null, error: { message: e.message } }; }
  }

  // The player's existing cloud town, saved before the City Journey existed.
  const original = oldTown(); original.stats.jobPay = 400;
  const [{ id: townId }] = await asPlayer(async () => (await db.query("insert into public.towns (player_id, name, state, pig_count, building_count, coins) values ($1, 'Clover Hill', $2, 9, 12, 900) returning id", [ALICE, JSON.stringify(original)])).rows);

  const server = http.createServer((req, res) => {
    const rel = path.posix.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^\/+/, '') || 'index.html';
    if (/^assets\/vendor\/supabase-.*\.js$/.test(rel)) { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(BRIDGE); return; }
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(404); res.end(); return; }
    fs.readFile(file, (error, data) => { if (error) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(data); });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/index.html?debug&paused`;
  const browser = await chromium.launch({ executablePath: process.env.PIGCITY_CHROME || undefined, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.exposeFunction('__pigDb', handle);
    await page.addInitScript(([save, link]) => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      for (const key of ['pigcity-seen', 'pigcity-seen2', 'pigcity-seen3']) localStorage.setItem(key, '1');
      localStorage.setItem('pigcity-v1', save); localStorage.setItem('pigcity-cloud', link);
    }, [JSON.stringify(original), JSON.stringify({ user: ALICE, town: townId, version: 1 })]);
    const ready = () => page.waitForFunction(() => window.__pc && window.PigCityJourney && window.PigCityJourney.started && document.getElementById('cloudStatus').textContent.length > 0);
    // Ask the page to send its town to the cloud now, the way it does when the tab is hidden.
    const pushNow = () => page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
    const until = async (what, check, ms = 40000) => { const end = Date.now() + ms; let last; while (Date.now() < end) { last = await check(); if (last) return last; await new Promise(r => setTimeout(r, 400)); } throw Error('timed out waiting for ' + what); };
    const town = async () => (await admin('select version, state from public.towns where id = $1', [townId]))[0];
    const progress = async () => (await admin('select * from public.city_progression where town_id = $1', [townId]))[0];
    const completions = () => admin('select level_number, source, verification, claim_id from public.city_level_completions where town_id = $1 order by level_number', [townId]);

    await page.goto(url); await ready();
    await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) if (!d.id.startsWith('journey') && d.id !== 'checkpointDialog') d.close(); const t = document.getElementById('tutorial'); if (t) t.hidden = true; });

    // ---- 1. the existing cloud town joins the City Journey ----
    const first = await page.evaluate(() => ({ mode: __pc.G.progression.mode, level: __pc.G.progression.level, buildings: __pc.G.buildings.length, pigs: __pc.G.pigs.length }));
    assert.deepEqual([first.mode, first.level], ['legacy', 4]);
    await pushNow();
    await until('the first cloud save', async () => (await town()).version === 2);
    let p = await until('the progression record', progress);
    assert.deepEqual([p.mode, p.origin, p.city_level, p.verified_level, p.free_build_used], ['legacy', 'existing', 4, 4, true]);
    assert.ok(p.development_xp > 400 && p.reported_xp === p.development_xp, 'the server computed the same XP as the game');
    assert.deepEqual((await completions()).map(c => [c.level_number, c.source, c.verification, c.claim_id]), [1, 2, 3, 4].map(n => [n, 'assessed', 'server_verified', null]));
    assert.deepEqual(await admin('select count(*)::int n from public.city_reward_claims where town_id = $1', [townId]), [{ n: 0 }], 'no reward for levels reached before the Journey');
    const owned = (await admin("select unlock_key from public.city_unlock_records where town_id = $1 and source = 'owned'", [townId])).map(r => r.unlock_key);
    assert.ok(owned.includes('building:bank') && owned.includes('building:sushi'));
    // Nothing was overwritten: version 1 is still the town exactly as it was, and the new version only adds to it.
    const v1 = (await admin('select state from public.town_versions where town_id = $1 and version = 1', [townId]))[0].state;
    assert.deepEqual(v1, original);
    const v2 = (await town()).state;
    assert.equal(v2.buildings.length, original.buildings.length); assert.equal(v2.city.length, original.city.length);
    assert.ok(v2.pigs.length >= original.pigs.length); assert.equal(v2.progression.mode, 'legacy');
    for (const b of original.buildings) assert.ok(v2.buildings.some(q => q.type === b.type && q.x === b.x && q.y === b.y && (q.lvl || 1) === (b.lvl || 1)), 'building kept: ' + b.type);
    assert.equal(await page.evaluate(() => document.getElementById('cloudHistoryBtn').hidden), false);

    // ---- 2. earning Level 5 for real and claiming it ----
    await page.evaluate(() => {
      const G = __pc.G;
      while (G.pigs.length < 12) G.pigs.push(Object.assign({}, G.pigs[0], { id: 9000 + G.pigs.length, name: 'Guest ' + G.pigs.length, friend: null, job: null, trackingId: undefined }));
      G.pigs.forEach(q => { q.joy = 92; });
      G.buildings.push({ type: 'hutch', x: 20, y: 20, t: 0, room: { wall: 0, floor: 0, items: [] }, v: 0 }, { type: 'vet', x: 24, y: 20, t: 0 });
      while (G.goalsDone.length < 8) G.goalsDone.push('test-' + G.goalsDone.length);
      G.progression.requests.done = 3;
      G.stats.jobPay = 600;
      PigCityJourney.tick();
    });
    assert.equal(await page.evaluate(() => PigCityJourney.status().ready), true, 'Level 5 is ready');
    const coins = await page.evaluate(() => __pc.G.coins);
    await page.evaluate(() => document.getElementById('journeyBtn').click());
    await page.waitForFunction(() => document.getElementById('journeyCelebrate').open);
    assert.equal(await page.evaluate(() => __pc.G.coins), coins + 100);
    const claim = await page.evaluate(() => { document.querySelector('#journeyCelebrate .btn').click(); return __pc.G.progression.done[5].claim; });
    await new Promise(r => setTimeout(r, 15500)); // the game spaces its progression syncs 15 seconds apart
    await pushNow();
    await until('level 5 in the cloud', async () => (await completions()).some(c => c.level_number === 5));
    assert.deepEqual((await completions())[4], { level_number: 5, source: 'earned', verification: 'server_verified', claim_id: claim });
    assert.deepEqual(await admin('select level_number, amount, claim_id from public.city_reward_claims where town_id = $1', [townId]), [{ level_number: 5, amount: 100, claim_id: claim }]);
    p = await progress(); assert.deepEqual([p.city_level, p.verified_level], [5, 5]);
    const afterClaim = await town();

    // ---- 3. reload: nothing is paid or recorded twice ----
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.reload(); await ready();
    assert.deepEqual(await page.evaluate(() => [__pc.G.progression.level, PigCityJourney.claim()]), [5, null]);
    await new Promise(r => setTimeout(r, 1000)); await pushNow(); await new Promise(r => setTimeout(r, 3000));
    assert.deepEqual(await admin('select count(*)::int n from public.city_reward_claims where town_id = $1', [townId]), [{ n: 1 }]);
    assert.equal((await completions()).length, 5);

    // ---- 4. restoring the town as it was before the Journey, through Cloud history ----
    const before = await town();
    await page.evaluate(() => document.getElementById('cloudHistoryBtn').click());
    await page.waitForFunction(() => document.getElementById('checkpointDialog').open);
    const picked = await page.evaluate(() => { const s = document.getElementById('checkpointChoice'); const o = [...s.options].find(x => /^Version 1 /.test(x.textContent)); s.value = o.value; return o.textContent; });
    assert.match(picked, /^Version 1 /);
    await page.evaluate(() => { const d = document.getElementById('checkpointDialog'); d.close('select'); });
    await page.waitForFunction(() => !document.getElementById('askBox').hidden);
    assert.match(await page.evaluate(() => document.getElementById('askTitle').textContent), /Restore .* from cloud version 1/);
    await Promise.all([page.waitForEvent('load'), page.evaluate(() => document.getElementById('askYes').click())]);
    await ready();
    assert.ok(calls.includes('rpc:restore_town'), 'the game called restore_town');
    const restored = await town();
    assert.equal(restored.version, before.version + 1, 'a restore is saved as a new version');
    const history = await admin('select version, reason::text, (state = $2::jsonb) as is_original from public.town_versions where town_id = $1 order by version', [townId, JSON.stringify(original)]);
    assert.ok(history.find(h => h.version === 1).is_original, 'version 1 is still in the history');
    assert.ok(history.find(h => h.version === before.version) && history.some(h => h.reason === 'restore'), 'the version from before the restore is kept, so the restore can be undone');
    assert.deepEqual((await admin('select state from public.town_versions where town_id = $1 and version = $2', [townId, before.version]))[0].state.progression.done['5'].claim, claim);
    // The page reopened with the restored town and placed it on the pathway again, in Legacy mode.
    const back = await page.evaluate(() => ({ mode: __pc.G.progression.mode, level: __pc.G.progression.level, buildings: __pc.G.buildings.length, vet: __pc.G.buildings.some(b => b.type === 'vet') }));
    assert.deepEqual(back, { mode: 'legacy', level: 4, buildings: original.buildings.length, vet: false });
    // The cloud record keeps what was earned: a restore never deletes history, and the reward is not paid again.
    await new Promise(r => setTimeout(r, 15500)); await pushNow(); await new Promise(r => setTimeout(r, 3000));
    assert.equal((await completions()).length, 5);
    assert.deepEqual(await admin('select count(*)::int n from public.city_reward_claims where town_id = $1', [townId]), [{ n: 1 }]);
    assert.ok(afterClaim.version < restored.version);
    assert.ok(calls.filter(c => c === 'rpc:sync_city_progression').length >= 2 && calls.includes('rpc:save_town'));
    assert.deepEqual(errors, [], 'page errors');
    console.log('cloud progression (Chrome): all checks passed');
  } finally { await browser.close(); server.close(); await db.close(); }
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Hay Mill: production conserves hay, needs inputs and staffed stations, levels and furniture change capacity,
// sales and purchases move money both ways, the price follows supply and demand, damaged state is left
// alone, and the migration's reference data matches the game. PIGCITY_PGLITE can point at PGlite.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../assets/js/hay-mill');
const Farms = require('../assets/js/farm-economy');

const hayUnits = (town, b) => town.hay + (b.mill ? b.mill.raw + b.mill.bales * 2 + b.mill.batches.length * 4 : 0);
const mill = (lvl = 1, items = []) => ({ type: 'haymill', lvl, trackingId: 'mill-1', room: { items } });

// ---- creation, damaged and newer state ----
{
  const b = mill();
  assert.equal(M.state(b), null);
  const s = M.state(b, true);
  assert.equal(s.cash, M.START_CASH);
  const bad = { type: 'haymill', mill: { version: 2, cash: 5 } };
  assert.equal(M.state(bad, true), null, 'a newer version is not overwritten');
  assert.equal(bad.mill.version, 2);
  assert.equal(M.state({ type: 'haymill', mill: { ...s, raw: -1 } }), null, 'damaged stock is rejected');
}

// ---- full cycle conserves hay; money moves between town and mill ----
{
  const town = { coins: 100, hay: 120 }, b = mill();
  M.state(b, true);
  const before = hayUnits(town, b), cash0 = town.coins + b.mill.cash;
  const bought = M.buyRaw(town, b, 6);
  assert.ok(bought && bought.quantity === 8 && bought.amount === 16);
  assert.equal(hayUnits(town, b), before, 'buying moves hay, it does not create it');
  assert.deepEqual(M.startBatches(b, 0, 0), [], 'no batch without a worker');
  const started = M.startBatches(b, 0, 2);
  assert.equal(started.length, 1, 'level 1 has one processor');
  assert.equal(b.mill.raw, 4);
  assert.deepEqual(M.finishBatches(b, 5, 2), [], 'not ready yet');
  assert.deepEqual(M.finishBatches(b, 25, 0), [], 'no worker to run the baler');
  assert.equal(M.finishBatches(b, 25, 1).length, 1);
  assert.equal(b.mill.bales, 2);
  assert.equal(hayUnits(town, b), before, 'processing conserves hay (4 raw -> 2 bales of 2)');
  assert.equal(M.sellToHouseholds(town, b, 6), null, 'households do not buy while the pantry is full');
  town.hay = 10;
  const total = hayUnits(town, b);
  const sold = M.sellToHouseholds(town, b, 6);
  assert.ok(sold && sold.quantity === 1 && sold.hay_delivered === 2);
  assert.equal(hayUnits(town, b), total, 'selling moves hay back to the pantry');
  assert.equal(town.coins + b.mill.cash, cash0, 'money is only transferred, never created');
}

// ---- no inputs, no output ----
{
  const town = { coins: 0, hay: 0 }, b = mill();
  M.state(b, true);
  assert.equal(M.buyRaw(town, b, 6), null);
  assert.deepEqual(M.startBatches(b, 0, 2), []);
  b.mill.cash = 0; town.hay = 500;
  assert.equal(M.buyRaw(town, b, 6), null, 'a mill without cash cannot buy');
}

// ---- levels, functional furniture and storage caps ----
{
  assert.deepEqual(M.stations(mill(1)), { processor: 1, baler: 1 });
  assert.deepEqual(M.stations(mill(3)), { processor: 2, baler: 2, scale: 1, packing: 1 });
  const furnished = mill(1, [{ k: 'mill-hay-processor' }, { k: 'mill-hay-processor' }, { k: 'mill-hay-baler' }, { k: 'mill-loose-hay' }]);
  assert.deepEqual(M.stations(furnished), { processor: 3, baler: 1 }, 'up to two machines add stations');
  const town = { coins: 0, hay: 0 };
  M.state(furnished, true); furnished.mill.raw = 20;
  assert.equal(M.startBatches(furnished, 0, 3).length, 3);
  const big = mill(3); M.state(big, true); big.mill.raw = 40;
  assert.equal(M.startBatches(big, 0, 6).length, 2, 'two processors at level 3');
  const full = mill(1); M.state(full, true); full.mill.raw = 8; full.mill.bales = 12;
  assert.deepEqual(M.startBatches(full, 0, 2), [], 'no batch when bale storage is full');
  assert.equal(M.LEVELS[1].baleCap < M.LEVELS[2].baleCap && M.LEVELS[2].baleCap < M.LEVELS[3].baleCap, true);
  void town;
}

// ---- exact cents, station holes and restored checkpoint identities ----
{
  const town = { coins: 50, hay: 100 }, b = mill(2); M.state(b, true);
  b.mill.cash = 17.65;
  assert.ok(M.state(b), 'valid fractional-cent representation remains usable');
  b.mill.raw = 20;
  const checkpoint = JSON.parse(JSON.stringify(b));
  const started = M.startBatches(b, 5, 2);
  const replay = M.startBatches(checkpoint, 5, 2);
  assert.equal(started[0].batch_id, replay[0].batch_id);
  assert.notEqual(started[0].batch_tracking_id, replay[0].batch_tracking_id, 'new work after restore has distinct history identity');
  b.mill.batches[0].readyAt = 10; b.mill.batches[1].readyAt = 100;
  const done = M.finishBatches(b, 20, 1);
  assert.equal(done[0].batch_tracking_id, started[0].batch_tracking_id, 'completion retains its batch identity');
  const next = M.startBatches(b, 21, 2);
  assert.deepEqual(next.map(batch => batch.station), ['processor-1'], 'a newly freed station is reused without colliding with the busy one');
  assert.equal(M.supplyOf(town, [b]), hayUnits(town, b), 'supply includes raw hay held by active processing batches');
}

// ---- farm reserves are used first, atomically ----
{
  const town = { coins: 0, hay: 0 }, field = { type: 'hay', trackingId: 'field-1', lvl: 1 };
  Farms.site(town, field, true).stock = 6;
  const b = mill(); M.state(b, true);
  const r = M.buyRaw(town, b, 6, Farms, [field]);
  assert.equal(r.quantity, 6); assert.equal(r.sources[0].kind, 'farm');
  assert.equal(Farms.site(town, field).stock, 0);
  assert.equal(town.coins, r.amount, 'the town treasury is paid for its farms');
}

// ---- counter, collecting and closing ----
{
  const town = { coins: 50, hay: 0 }, b = mill(); M.state(b, true); b.mill.bales = 3;
  const r = M.sellAtCounter(town, b);
  assert.ok(r && town.hay === 2 && b.mill.bales === 2);
  b.mill.cash = 90;
  const c = M.collect(town, b);
  assert.equal(c.amount, 50); assert.equal(b.mill.cash, M.START_CASH);
  b.mill.raw = 3; b.mill.batches = [{ id: 1, recipe: 'hay_bale', station: 'processor-1', readyAt: 9 }]; b.mill.nextBatch = 2;
  const hay = town.hay, coins = town.coins;
  const closed = M.close(town, b);
  assert.equal(closed.hay_returned, 3 + 4 + 4);
  assert.equal(town.hay, hay + 11); assert.equal(town.coins, coins + 40);
}

// ---- price follows supply and demand, once per day ----
{
  const scarce = { coins: 0, hay: 5 }, plenty = { coins: 0, hay: 5000 };
  const a = M.updatePrice(scarce, 1, 20, [], null), z = M.updatePrice(plenty, 1, 2, [], null);
  assert.ok(a.price > M.BASE_PRICE && z.price < M.BASE_PRICE, 'scarcity raises the price, plenty lowers it');
  assert.equal(M.updatePrice(scarce, 1, 20, [], null), null, 'only once a day');
  for (let d = 2; d < 80; d++) M.updatePrice(scarce, d, 20, [], null);
  assert.ok(scarce.hayMarket.price <= M.MAX_PRICE && scarce.hayMarket.history.length === 60);
  assert.equal(M.balePrice(plenty), Math.round(plenty.hayMarket.price * 2 * 1.25 * 100) / 100);
}

// ---- migration: reference data matches the game, views are owner-scoped ----
async function migration() {
  let PGlite;
  try { ({ PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite')); }
  catch (e) { console.log('hay mill: PGlite not installed; skipped the migration checks'); return; }
  const db = await PGlite.create();
  const alice = '10000000-0000-0000-0000-000000000001', bob = '10000000-0000-0000-0000-000000000002', town = '20000000-0000-0000-0000-000000000001';
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
      create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb$$;
      grant usage on schema auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
    const run = async (sql, p) => (await db.query(sql, p)).rows;
    const dir = path.join(__dirname, '../supabase/migrations');
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await db.exec('begin;\n' + fs.readFileSync(path.join(dir, f), 'utf8') + '\ncommit;');
    await run('insert into auth.users (id) values ($1), ($2)', [alice, bob]);
    const role = async (name, who = '') => { await db.exec('reset role'); await run("select set_config('request.jwt.claim.sub', $1, false)", [who]); await db.exec('set role ' + name); };
    await role('anon');
    const levels = await run("select * from public.building_level_configs where building_type = 'haymill' order by level");
    for (const row of levels) {
      const L = M.LEVELS[row.level];
      assert.equal(row.level_name, L.name); assert.equal(row.worker_slots, L.workers);
      assert.equal(row.raw_capacity, L.rawCap); assert.equal(row.product_capacity, L.baleCap);
      assert.equal(Number(row.batch_seconds), L.duration); assert.equal(row.max_units_per_sale, L.maxSale);
      assert.deepEqual(row.stations, { ...L.stations });
    }
    const [recipe] = await run("select * from public.production_recipes where recipe_key = 'hay_bale'");
    assert.equal(recipe.input_quantity, M.RECIPE.inputQty); assert.equal(recipe.output_quantity, M.RECIPE.outputQty);
    const interactions = await run("select furniture_key, station_kind from public.furniture_interactions where adds_station and furniture_key like 'mill-%'");
    assert.deepEqual(Object.fromEntries(interactions.map(r => [r.furniture_key, r.station_kind])), { ...M.FUNCTIONAL });
    const defs = await run("select d.furniture_key, a.sprite_path from public.furniture_definitions d join public.furniture_artwork a using (furniture_key) where d.building_type = 'haymill' and a.variant_key = 'default' and a.revision = 1");
    assert.equal(defs.length, 12);
    const [legacy] = await run("select furniture_key, display_name, tile_width, price_coins, building_type from public.furniture_definitions where furniture_key = 'couch'");
    assert.deepEqual(legacy, { furniture_key: 'couch', display_name: 'Couch', tile_width: 2, price_coins: 25, building_type: null });
    const postal = await run("select d.furniture_key, a.sprite_path from public.furniture_definitions d join public.furniture_artwork a using (furniture_key) where d.building_type = 'post' and a.variant_key = 'default' and a.revision = 1");
    assert.equal(postal.length, 12);
    for (const d of postal) assert.ok(fs.existsSync(path.join(__dirname, '..', d.sprite_path)), d.sprite_path);
    await assert.rejects(run("update public.furniture_definitions set price_coins = 0 where furniture_key = 'couch'"));
    for (const d of defs) assert.ok(fs.existsSync(path.join(__dirname, '..', d.sprite_path)), d.sprite_path);
    await assert.rejects(run("insert into public.commodity_products values ('x_y', 'X', 'u', 1)"));

    await role('authenticated', alice);
    const ev = (id, kind, data, t) => ({ id, town_id: town, kind, entity_id: null, game_day: 1, game_time: t, occurred_at: new Date(Date.UTC(2026, 11, 4, 0, 0, t)).toISOString(), data: { building_id: 'mill-1', ...data } });
    const batch = [
      ev('11111111-1111-4111-8111-111111111111', 'mill_raw_purchased', { quantity: 8, unit_price: 2, amount: 16 }, 1),
      ev('22222222-2222-4222-8222-222222222222', 'mill_batch_started', { batch_id: 1, station: 'processor-1', raw_used: 4 }, 2),
      ev('33333333-3333-4333-8333-333333333333', 'mill_batch_completed', { batch_id: 1, station: 'processor-1', bales: 2 }, 22),
      ev('44444444-4444-4444-8444-444444444444', 'mill_bales_sold', { buyer: 'households', quantity: 1, unit_price: 5, amount: 5 }, 30),
      ev('55555555-5555-4555-8555-555555555555', 'commodity_price_recorded', { commodity: 'hay', day: 2, price: 2.3, previous: 2, supply: 40, demand: 36 }, 31),
    ];
    await run('select public.ingest_gameplay($1, $2, $3)', [town, JSON.stringify(batch), alice]);
    const [b1] = await run('select raw_used, bales_made, station from public.gameplay_mill_batches');
    assert.deepEqual(b1, { raw_used: 4, bales_made: 2, station: 'processor-1' });
    const tx = await run('select entry_type, amount from public.gameplay_mill_transactions order by game_time');
    assert.deepEqual(tx.map(r => [r.entry_type, Number(r.amount)]), [['expense', 16], ['revenue', 5]]);
    const [pr] = await run('select price, supply, demand from public.gameplay_commodity_price_history');
    assert.deepEqual([Number(pr.price), pr.supply, pr.demand], [2.3, 40, 36]);
    await role('authenticated', bob);
    assert.deepEqual(await run('select * from public.gameplay_mill_transactions'), []);
    assert.deepEqual(await run('select * from public.gameplay_commodity_price_history'), []);
  } finally { await db.close(); }
}
migration().then(() => console.log('hay mill: all checks passed')).catch(e => { console.error(e); process.exit(1); });

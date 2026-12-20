'use strict';
// Pig Post: items move created -> accepted -> sorting -> out_for_delivery -> delivered only with staff, fees and
// gifts are paid up front and never twice, refused posts take nothing, mail to a recipient who is gone is returned
// with its gift refunded, carriers who leave hand their bag back, levels and furniture change capacity, damaged
// or newer state is left alone, and the migration's reference data and history views match the game.
// PIGCITY_PGLITE can point at PGlite.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../assets/js/pig-post');

const PLAYER = { type: 'player', id: 'mayor', name: 'The Mayor' };
const pig = (id, name = 'Pig ' + id) => ({ type: 'pig', id, name });
const office = (lvl = 1, items = []) => ({ type: 'post', lvl, trackingId: 'post-1', room: { items } });
const all = { counter: 1, sorter: 1, carrier: 1 };
const wallet = town => (fee, gift) => {
  const coins = fee + (gift?.item === 'coins' ? gift.qty : 0), goods = gift && gift.item !== 'coins' ? gift : null;
  if (town.coins < coins || (goods && (town[goods.item] || 0) < goods.qty)) return false;
  town.coins -= coins; if (goods) town[goods.item] -= goods.qty; return true;
};

// ---- creating items: validation, fees, gifts, refused posts change nothing ----
{
  const town = { coins: 10, hay: 6 };
  const r = P.create(town, { kind: 'letter', from: PLAYER, to: pig(2), text: 'Hi', day: 1, now: 5, payer: wallet(town) });
  assert.ok(r && r.item.status === 'created' && r.item.fee === 1 && town.coins === 9);
  assert.equal(r.event.previous_status, null);
  assert.equal(r.event.status, 'created');
  assert.equal(P.create(town, { kind: 'letter', from: PLAYER, to: pig(2), text: 'x', gift: { item: 'hay', qty: 1 }, day: 1, now: 5, payer: wallet(town) }), null, 'a letter cannot carry a gift');
  assert.equal(P.create(town, { kind: 'gift', from: PLAYER, to: pig(2), gift: { item: 'hay', qty: 7 }, day: 1, now: 5, payer: wallet(town) }), null, 'cannot send goods you lack');
  assert.equal(P.create(town, { kind: 'spam', from: PLAYER, to: pig(2), day: 1, now: 5 }), null, 'unknown kinds are refused');
  assert.equal(P.create(town, { kind: 'letter', from: { type: 'alien' }, to: pig(2), day: 1, now: 5 }), null, 'unknown senders are refused');
  assert.deepEqual([town.coins, town.hay, town.postV1.items.length], [9, 6, 1], 'refused posts took nothing');
  const g = P.create(town, { kind: 'gift', from: PLAYER, to: pig(2), gift: { item: 'hay', qty: 6 }, day: 1, now: 6, payer: wallet(town) });
  assert.ok(g && town.hay === 0 && town.coins === 6);
  const long = P.create(town, { kind: 'notice', from: { type: 'city', id: 'c', name: 'Town Hall' }, to: PLAYER, text: 'a\u0000'.repeat(400), day: 1, now: 7 });
  assert.equal(long.item.text.length, P.MAX_TEXT);
  assert.ok(!/\u0000/.test(long.item.text), 'control characters are cleaned');
  assert.equal(new Set(town.postV1.items.map(m => m.id)).size, 3, 'ids are unique');
  for (const k of Object.keys(P.KINDS)) assert.ok(P.KINDS[k].fee >= 0);
}

// ---- the full delivery pipeline needs staff at each stage ----
{
  const town = { coins: 20 }, b = office();
  const { item } = P.create(town, { kind: 'letter', from: PLAYER, to: pig(2), day: 1, now: 0, payer: wallet(town) });
  const exists = () => true;
  let r = P.advance(town, [b], 1, 1, exists, () => ({ counter: 0, sorter: 0, carrier: 0 }));
  assert.equal(item.status, 'created', 'no counter clerk, nothing is accepted');
  assert.ok(b.post && b.post.version === 1, 'the office opened its account');
  r = P.advance(town, [b], 2, 1, exists, () => all);
  assert.equal(item.status, 'sorting', 'accepted then picked up by the sorter');
  assert.deepEqual(r.events.map(e => e.status), ['accepted', 'sorting']);
  assert.deepEqual([b.post.cash, b.post.revenue, b.post.accepted], [1, 1, 1], 'postage goes to the office');
  P.advance(town, [b], 3, 1, exists, () => ({ counter: 1, sorter: 0, carrier: 1 }));
  assert.ok(!item.ready, 'no sorter, nothing gets sorted');
  for (let t = 4; t < 30 && !item.ready; t++) P.advance(town, [b], t, 1, exists, () => all);
  assert.ok(item.ready && b.post.sorted === 1);
  assert.equal(P.loadBag(town, { ...b, trackingId: 'other' }, 7, 30), null, 'another office cannot take it');
  const bag = P.loadBag(town, b, 7, 30);
  assert.deepEqual(bag.ids, [item.id]);
  assert.equal(item.status, 'out_for_delivery');
  assert.equal(P.loadBag(town, b, 8, 30), null, 'it cannot be loaded twice');
  // the carrier goes off shift: the bag comes back
  const back = P.unload(town, 7, 31);
  assert.equal(back.length, 1); assert.equal(item.status, 'sorting'); assert.ok(item.ready);
  P.loadBag(town, b, 8, 32);
  const got = [];
  const ev = P.deliver(town, item.id, 40, (to, gift) => got.push([to, gift]));
  assert.equal(ev.status, 'delivered');
  assert.equal(P.deliver(town, item.id, 41, () => assert.fail('delivered twice')), null, 'cannot deliver twice');
  assert.deepEqual(got, [], 'a letter carries no gift');
  assert.deepEqual(P.counts(town).delivered, 1);
  assert.equal(P.mailbox(town, pig(2)).length, 1);
  assert.equal(P.outbox(town, PLAYER).length, 1);
}

// ---- gifts reach the recipient once; returns refund the sender ----
{
  const town = { coins: 30 }, b = office();
  const gift = P.create(town, { kind: 'gift', from: PLAYER, to: pig(3), gift: { item: 'coins', qty: 10 }, day: 1, now: 0, payer: wallet(town) }).item;
  assert.equal(town.coins, 17);
  let here = true;
  P.advance(town, [b], 1, 1, () => here, () => all);
  here = false;
  const r = P.advance(town, [b], 2, 1, q => q.type !== 'pig' || here, () => all);
  assert.equal(gift.status, 'returned');
  assert.deepEqual(r.payments, [{ to: PLAYER, gift: { item: 'coins', qty: 10 }, mail_id: gift.id, refund: true }]);
  assert.equal(b.post.returned, 1);
  const again = P.advance(town, [b], 3, 1, () => false, () => all);
  assert.deepEqual(again.payments, [], 'a return is refunded once');
}

// ---- postage, transition ordering and identity survive office changes and restores ----
{
  const town = { coins: 20 }, b = office(), replacement = { ...office(), trackingId: 'post-2' };
  const checkpoint = JSON.parse(JSON.stringify(town));
  const first = P.create(town, { kind: 'letter', from: PLAYER, to: pig(2), day: 1, now: 1, payer: wallet(town) });
  const replay = P.create(checkpoint, { kind: 'letter', from: PLAYER, to: pig(2), day: 1, now: 1, payer: wallet(checkpoint) });
  assert.equal(first.item.id, replay.item.id);
  assert.notEqual(first.item.trackingId, replay.item.trackingId);
  assert.equal(first.event.transition_index, 0);
  const accepted = P.advance(town, [b], 2, 1, () => true, () => all);
  assert.deepEqual(accepted.events.map(e => e.transition_index), [1, 2]);
  assert.ok(accepted.events.every(e => e.mail_tracking_id === first.item.trackingId));
  const requeued = P.requeueOffice(town, b, 3);
  assert.equal(requeued[0].transition_index, 3);
  const reopened = P.advance(town, [replacement], 4, 1, () => true, () => all);
  assert.equal(reopened.events[0].fee, 0, 'postage collected by a closing office is not credited twice');
  assert.equal(b.post.cash + replacement.post.cash + town.coins, 20);
  replacement.post.cash = 17.65;
  assert.ok(P.office(replacement), 'valid cent amounts do not invalidate the account');
  const legacy = JSON.parse(JSON.stringify(town));
  delete legacy.postV1.items[0].trackingId; delete legacy.postV1.items[0].transitionIndex;
  assert.ok(P.state(legacy), 'the old numeric-only mail shape remains readable');
}

// ---- levels and furniture ----
{
  assert.deepEqual([1, 2, 3].map(l => P.LEVELS[l].workers), [3, 5, 7]);
  for (const l of [1, 2, 3]) {
    const L = P.LEVELS[l];
    assert.equal(L.counters + L.sorters + L.carriers, L.workers, 'one station per worker');
  }
  assert.deepEqual(P.staff(office(1)), { counter: 1, sorter: 1, carrier: 1 });
  assert.deepEqual(P.staff(office(1, [{ k: 'post-sorting-desk' }])), { counter: 1, sorter: 2, carrier: 1 });
  assert.deepEqual(P.staff(office(1, [{ k: 'post-sorting-desk' }, { k: 'post-parcel-cart' }, { k: 'post-service-counter' }])), { counter: 1, sorter: 2, carrier: 2 }, 'at most two extra stations');
  assert.deepEqual(P.staff(office(3, [{ k: 'post-mailbox' }])), { counter: 2, sorter: 2, carrier: 3 }, 'decor adds no station');
  assert.equal(P.levelOf({ type: 'post', lvl: 9 }).level, 1);
  // faster sorting at higher levels
  const speed = lvl => { const town = { coins: 99 }, b = office(lvl); for (let i = 0; i < 30; i++) P.create(town, { kind: 'notice', from: { type: 'city', id: 'c', name: 'Hall' }, to: PLAYER, day: 1, now: 0 }); for (let t = 1; t <= 30; t++) P.advance(town, [b], t, 1, () => true, () => ({ counter: 2, sorter: 2, carrier: 0 })); return b.post.sorted; };
  assert.ok(speed(1) < speed(2) && speed(2) < speed(3), 'bigger offices sort faster');
}

// ---- damaged and newer saves are left alone ----
{
  const newer = { postV1: { version: 2, nextId: 5, items: [] } };
  assert.equal(P.state(newer, true), null);
  assert.equal(newer.postV1.version, 2);
  assert.equal(P.create(newer, { kind: 'notice', from: { type: 'city', id: 'c', name: 'H' }, to: PLAYER, day: 1, now: 0 }), null);
  const damaged = { postV1: { version: 1, nextId: 2, items: [{ id: 1, kind: 'letter', status: 'flying' }] } };
  assert.equal(P.state(damaged), null);
  assert.equal(P.office({ type: 'post', post: { version: 1, cash: -5 } }), null);
  assert.equal(P.office({ type: 'haymill' }, true), null, 'only post offices have a post account');
}

// ---- trimming keeps unread player mail ----
{
  const town = { coins: 0 };
  for (let i = 0; i < 320; i++) { const m = P.create(town, { kind: 'notice', from: { type: 'city', id: 'c', name: 'H' }, to: i === 0 ? PLAYER : pig(2), day: 1, now: i }).item; m.status = 'delivered'; m.statusAt = i; }
  P.advance(town, [office()], 999, 1, () => true, () => ({}));
  assert.equal(town.postV1.items.filter(m => m.status === 'delivered').length <= 301, true);
  assert.ok(town.postV1.items.some(m => m.to.type === 'player'), 'unread player mail is kept');
}

// ---- migration: reference data matches the game, views rebuild mail from history, owner-scoped ----
async function migration() {
  let PGlite;
  try { ({ PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite')); }
  catch (e) { console.log('pig post: PGlite not installed; skipped the migration checks'); return; }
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
    const kinds = await run('select kind_key, is_parcel, fee_coins from public.mail_kinds');
    assert.deepEqual(Object.fromEntries(kinds.map(r => [r.kind_key, [r.is_parcel, Number(r.fee_coins)]])), Object.fromEntries(Object.entries(P.KINDS).map(([k, v]) => [k, [v.parcel, v.fee]])));
    const statuses = await run('select status_key from public.mail_statuses order by sort_order');
    assert.deepEqual(statuses.map(r => r.status_key), [...P.STATUSES]);
    for (const [from, to] of Object.entries(P.NEXT)) assert.equal((await run('select 1 from public.mail_status_transitions where from_status = $1 and to_status = $2', [from, to])).length, 1);
    const levels = await run("select * from public.building_level_configs where building_type = 'post' order by level");
    assert.equal(levels.length, 3);
    for (const row of levels) {
      const L = P.LEVELS[row.level];
      assert.equal(row.level_name, L.name); assert.equal(row.worker_slots, L.workers);
      assert.deepEqual(row.stations, { counter: L.counters, sorter: L.sorters, carrier: L.carriers });
      assert.equal(row.sort_per_minute, L.sortPerMinute); assert.equal(row.carry_capacity, L.bag);
    }
    const interactions = await run("select furniture_key, station_kind from public.furniture_interactions where adds_station and furniture_key like 'post-%'");
    assert.deepEqual(Object.fromEntries(interactions.map(r => [r.furniture_key, r.station_kind])), { ...P.FUNCTIONAL });
    const defs = await run("select d.furniture_key, d.display_name, d.tile_width, d.price_coins, d.comfort, a.sprite_path from public.furniture_definitions d join public.furniture_artwork a using (furniture_key) where d.building_type = 'post' and a.variant_key = 'default' and a.revision = 1");
    assert.equal(defs.length, 12);
    const html = require('./lib/game-source.cjs').readGameScript();
    for (const d of defs) {
      const m = html.match(new RegExp(`'${d.furniture_key}': \\{ name: '([^']+)', w: (\\d+), cost: (\\d+), cozy: (\\d+)`));
      assert.ok(m, 'in the game catalog: ' + d.furniture_key);
      assert.deepEqual([d.display_name, d.tile_width, d.price_coins, d.comfort], [m[1], +m[2], +m[3], +m[4]], 'catalog matches the database: ' + d.furniture_key);
    }
    for (const d of defs) assert.ok(fs.existsSync(path.join(__dirname, '..', d.sprite_path)), d.sprite_path);
    await assert.rejects(run("insert into public.mail_kinds values ('x_y', 'X', false, 1)"));

    await role('authenticated', alice);
    const t = (n, kind, data) => ({ id: `${String(n).padStart(8, '0')}-1111-4111-8111-111111111111`, town_id: town, kind, entity_id: null, game_day: 1, game_time: n, occurred_at: new Date(Date.UTC(2026, 11, 4, 0, 0, n)).toISOString(), data: { building_id: 'post-1', ...data } });
    const base = { mail_id: 1, kind: 'gift', from_type: 'player', from_id: 'mayor', to_type: 'pig', to_id: '2', office_id: null };
    await run('select public.ingest_gameplay($1, $2, $3)', [town, JSON.stringify([
      t(1, 'mail_created', { ...base, status: 'created', previous_status: null, gift: { item: 'hay', qty: 5 } }),
      t(2, 'mail_status_changed', { ...base, office_id: 'post-1', status: 'accepted', previous_status: 'created', fee: 3 }),
      t(3, 'mail_status_changed', { ...base, office_id: 'post-1', status: 'sorting', previous_status: 'accepted' }),
      t(4, 'mail_status_changed', { ...base, office_id: 'post-1', status: 'out_for_delivery', previous_status: 'sorting', carrier: 7 }),
      t(5, 'mail_status_changed', { ...base, office_id: 'post-1', status: 'delivered', previous_status: 'out_for_delivery', carrier: 7 }),
      t(6, 'post_profit_collected', { amount: 3 }),
    ]), alice]);
    const [mail] = await run('select mail_kind, latest_status, to_type, to_id, gift_item, gift_quantity from public.gameplay_mail_items');
    assert.deepEqual(mail, { mail_kind: 'gift', latest_status: 'delivered', to_type: 'pig', to_id: '2', gift_item: 'hay', gift_quantity: 5 });
    assert.equal((await run('select * from public.gameplay_mail_events')).length, 5);
    const tx = await run('select entry_type, amount, office_id from public.gameplay_postal_transactions order by game_time');
    assert.deepEqual(tx.map(r => [r.entry_type, Number(r.amount), r.office_id]), [['postage', 3, 'post-1'], ['transfer_to_town', 3, 'post-1']]);
    await role('authenticated', bob);
    assert.deepEqual(await run('select * from public.gameplay_mail_items'), []);
    assert.deepEqual(await run('select * from public.gameplay_postal_transactions'), []);
    await role('anon');
    await assert.rejects(run('select * from public.gameplay_mail_items'));
  } finally { await db.close(); }
}
migration().then(() => console.log('pig post: all checks passed')).catch(e => { console.error(e); process.exit(1); });

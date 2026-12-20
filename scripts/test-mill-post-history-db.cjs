'use strict';

// The production migration registry already contains newer migrations. Reproduce that order in
// a disposable database, then apply only the catalog, Hay Mill and Pig Post migrations.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');

const target = new Set(['20261220052338', '20261220052346', '20261220052356']);
const baselineEnd = '20261208201135';
const otherPending = new Set(['20261208110000']);
const alice = '10000000-0000-0000-0000-000000000001';
const bob = '10000000-0000-0000-0000-000000000002';
const town = '20000000-0000-0000-0000-000000000001';
const otherTown = '20000000-0000-0000-0000-000000000002';
const mill = '30000000-0000-0000-0000-000000000001';
const office = '30000000-0000-0000-0000-000000000002';
const a = '40000000-0000-0000-0000-000000000001';
const b = '40000000-0000-0000-0000-000000000002';
let counter = 0;
function event(kind, data, gameTime = 20, wallTime = 20, townId = town) {
  return {
    id: `${String(++counter).padStart(8, '0')}-1111-4111-8111-111111111111`,
    town_id: townId, kind, entity_id: null, game_day: 1, game_time: gameTime,
    occurred_at: new Date(Date.UTC(2026, 11, 4, 0, 0, 0, wallTime)).toISOString(), data
  };
}
const batch = (kind, data) => event(kind, { building_id: mill, batch_id: 1, station: 'processor-1', ...data });
const money = (kind, data) => event(kind, { building_id: mill, ...data });
const price = data => event('commodity_price_recorded', { commodity: 'hay', day: 1, price: 2, previous: 2, supply: 100, demand: 24, ...data });
function mail(kind, data, gameTime, wallTime, townId = town) {
  return event(kind, {
    mail_id: 1, kind: 'gift', from_type: 'player', from_id: 'mayor', to_type: 'pig', to_id: 1,
    office_id: office, ...data
  }, gameTime, wallTime, townId);
}

async function main() {
  const db = await PGlite.create();
  const run = async (sql, params) => (await db.query(sql, params)).rows;
  const role = async (name, user = '') => {
    await db.exec('reset role');
    await run("select set_config('request.jwt.claim.sub', $1, false)", [user]);
    await db.exec('set role ' + name);
  };
  const ingest = (items, user = alice, townId = town) => run('select public.ingest_gameplay($1, $2, $3)', [townId, JSON.stringify(items), user]);
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
      create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb$$;
      grant usage on schema auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
    const dir = path.join(__dirname, '../supabase/migrations');
    const files = fs.readdirSync(dir).filter(file => file.endsWith('.sql')).sort();
    const apply = file => db.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const file of files) {
      const version = file.slice(0, 14);
      if (version <= baselineEnd && !otherPending.has(version)) await apply(file);
    }
    await run('insert into auth.users (id) values ($1), ($2)', [alice, bob]);
    await role('authenticated', alice);
    const old = event('care', { action: 'pet' });
    await ingest([old]);
    await role('postgres');
    for (const file of files) if (target.has(file.slice(0, 14))) await apply(file);
    assert.deepEqual(await run('select data from public.gameplay_events where event_id = $1', [old.id]), [{ data: old.data }]);

    // Reference rows are read-only to clients and use finite quantities/configurations.
    await assert.rejects(run("update public.commodity_products set hay_units = 'NaN' where product_key = 'hay'"));
    await assert.rejects(run("update public.building_level_configs set batch_seconds = 'NaN' where building_type = 'haymill'"));
    await assert.rejects(run("update public.mail_kinds set fee_coins = 'NaN' where kind_key = 'letter'"));
    for (const stations of [{ processor: 'one' }, { processor: -1 }, { processor: 1.5 }, { processor: 21 }, { processor: [1] }, { processor: { a: 1 } }, { 'bad-key': 1 }]) {
      await assert.rejects(run("update public.building_level_configs set stations = $1 where building_type = 'haymill'", [JSON.stringify(stations)]));
    }
    const catalog = ['commodity_products', 'production_recipes', 'building_level_configs', 'furniture_interactions', 'furniture_definitions', 'furniture_artwork', 'mail_kinds', 'mail_statuses', 'mail_status_transitions'];
    for (const name of ['anon', 'authenticated']) {
      await role(name, name === 'authenticated' ? alice : '');
      for (const table of catalog) {
        assert.ok((await run(`select count(*)::integer as count from public.${table}`))[0].count > 0);
        const [privileges] = await run(`select has_table_privilege(current_user, 'public.${table}', 'INSERT') as insert,
          has_table_privilege(current_user, 'public.${table}', 'UPDATE') as update,
          has_table_privilege(current_user, 'public.${table}', 'DELETE') as delete`);
        assert.deepEqual(privileges, { insert: false, update: false, delete: false });
      }
    }

    const observations = [
      batch('mill_batch_started', { batch_tracking_id: a, raw_used: 4 }),
      batch('mill_batch_completed', { batch_tracking_id: a, bales: 2 }),
      batch('mill_batch_started', { batch_tracking_id: b, raw_used: 4 }),
      batch('mill_batch_started', { batch_id: 2, raw_used: 4 }),
      batch('mill_batch_completed', { batch_id: 2, bales: 2 }),
      batch('mill_batch_started', { batch_id: 'not-an-integer', raw_used: 4 }),
      batch('mill_batch_started', { batch_id: 9007199254740992, raw_used: 4 }),
      batch('mill_batch_started', { batch_id: 4.5, raw_used: 4 }),
      batch('mill_batch_started', { batch_id: 5, batch_tracking_id: 'garbage', raw_used: 4 }),
      batch('mill_batch_started', { batch_id: 6, raw_used: { invalid: 4 } }),
      batch('mill_batch_started', { batch_id: 7, station: 'bad', raw_used: 4 }),
      money('mill_raw_purchased', { quantity: 8, unit_price: 2, amount: 16 }),
      money('mill_bales_sold', { quantity: 1, unit_price: 5, amount: 5 }),
      money('mill_closed', { cash_returned: 40, hay_returned: 11 }),
      money('mill_bales_sold', { quantity: 'bad', unit_price: 'NaN', amount: 'NaN' }),
      money('mill_bales_sold', { quantity: 2, unit_price: 2, amount: 99 }),
      money('mill_profit_collected', { amount: -1 }),
      money('mill_profit_collected', { amount: 1e100 }),
      money('mill_profit_collected', { amount: 1.234 }),
      money('mill_profit_collected', { building_id: null, amount: 5 }),
      price({ supply: 3000000000 }),
      price({ price: 'oops' }), price({ supply: 1e100 }), price({ day: -1 }), price({ previous: [] }),
      mail('mail_created', { mail_tracking_id: a, transition_index: 0, status: 'created', office_id: null, gift: { item: 'hay', qty: 3 } }, 1, 1),
      mail('mail_status_changed', { mail_tracking_id: a, transition_index: 1, status: 'accepted', previous_status: 'created', fee: 3 }, 20, 20),
      mail('mail_status_changed', { mail_tracking_id: a, transition_index: 2, status: 'sorting', previous_status: 'accepted' }, 20, 20),
      mail('mail_status_changed', { mail_tracking_id: a, transition_index: 3, status: 'out_for_delivery', previous_status: 'sorting' }, 30, 30),
      // After restoring an older checkpoint, a later wall-clock observation can have earlier simulation time and index.
      mail('mail_status_changed', { mail_tracking_id: a, transition_index: 1, status: 'accepted', previous_status: 'created', fee: 0 }, 2, 40),
      mail('mail_created', { mail_tracking_id: b, transition_index: 0, status: 'created', office_id: null, gift: { item: 'hay', qty: 7 } }, 1, 41),
      mail('mail_created', { mail_id: 2, status: 'created', office_id: null }, 1, 1),
      mail('mail_status_changed', { mail_id: 2, status: 'accepted', previous_status: 'created', fee: 3 }, 5, 5),
      mail('mail_status_changed', { mail_id: 2, status: 'sorting', previous_status: 'accepted' }, 5, 5),
      mail('mail_status_changed', { mail_id: 3, status: 'accepted', previous_status: 'created', fee: 'bad' }, 5, 5),
      mail('mail_created', { mail_id: 'NaN', status: 'created' }, 1, 1),
      mail('mail_created', { mail_id: 1e100, status: 'created' }, 1, 1),
      mail('mail_created', { mail_id: 4, status: 'created', gift: { item: 'hay', qty: {} } }, 1, 1),
      mail('mail_created', { mail_id: 5, status: 'not-a-status' }, 1, 1),
      mail('mail_created', { mail_id: 6, mail_tracking_id: 'garbage', status: 'created' }, 1, 1),
      mail('mail_status_changed', { mail_id: 7, status: 'delivered', previous_status: 'created' }, 1, 1),
      mail('mail_status_changed', { mail_id: 8, status: 'accepted', previous_status: 'created', transition_index: 'bad' }, 1, 1),
      event('post_profit_collected', { building_id: office, amount: 6 }),
      event('post_profit_collected', { building_id: office, amount: 'bad' }),
      event('post_profit_collected', { building_id: office, amount: -1 }),
    ];
    await ingest(observations);
    await ingest(observations); // Event identity deduplicates retries.
    await ingest([mail('mail_created', { mail_tracking_id: a, transition_index: 0, status: 'created', office_id: null }, 1, 1, otherTown)], alice, otherTown);
    const [count] = await run('select count(*)::integer as count from public.gameplay_events where town_id = $1', [town]);
    assert.equal(count.count, observations.length + 1, 'unrecognized facts remain in the append-only log');
    const batches = await run('select batch_id, batch_tracking_id, raw_used, bales_made from public.gameplay_mill_batches order by batch_id, batch_tracking_id');
    assert.deepEqual(batches.map(row => [Number(row.batch_id), row.batch_tracking_id, row.raw_used, row.bales_made]), [[1, a, 4, 2], [1, b, 4, null], [2, null, 4, 2]]);
    const transactions = await run('select entry_type, amount, hay_returned from public.gameplay_mill_transactions order by entry_type');
    assert.deepEqual(transactions.map(row => [row.entry_type, Number(row.amount), row.hay_returned === null ? null : Number(row.hay_returned)]), [['closing', 40, 11], ['expense', 16, null], ['revenue', 5, null]]);
    const prices = await run('select price, supply from public.gameplay_commodity_price_history');
    assert.deepEqual(prices.map(row => [Number(row.price), Number(row.supply)]), [[2, 3000000000]]);
    const mailItems = await run('select mail_id, mail_tracking_id, latest_status, gift_quantity, created_game_time from public.gameplay_mail_items where town_id = $1 order by mail_id, mail_tracking_id', [town]);
    assert.deepEqual(mailItems.map(row => [Number(row.mail_id), row.mail_tracking_id, row.latest_status, row.gift_quantity, row.created_game_time]), [[1, a, 'accepted', 3, 1], [1, b, 'created', 7, 1], [2, null, 'sorting', null, 1], [3, null, 'accepted', null, null]]);
    assert.equal((await run('select * from public.gameplay_mail_items where town_id = $1', [otherTown])).length, 1);
    assert.equal((await run('select * from public.gameplay_mail_events where town_id = $1', [town])).length, 10);
    const postal = await run('select entry_type, amount from public.gameplay_postal_transactions order by entry_type, amount');
    assert.deepEqual(postal.map(row => [row.entry_type, Number(row.amount)]), [['postage', 0], ['postage', 3], ['postage', 3], ['transfer_to_town', 6]]);

    const reports = ['gameplay_mill_batches', 'gameplay_mill_transactions', 'gameplay_commodity_price_history', 'gameplay_mail_events', 'gameplay_mail_items', 'gameplay_postal_transactions'];
    await role('authenticated', bob);
    for (const view of reports) assert.deepEqual(await run(`select * from public.${view}`), []);
    // The same telemetry town/IDs under another account cannot join the owner's history.
    await ingest([mail('mail_created', { mail_tracking_id: a, transition_index: 0, status: 'created', gift: { item: 'hay', qty: 9 }, office_id: null }, 1, 1)], bob);
    const [bobMail] = await run('select gift_quantity from public.gameplay_mail_items');
    assert.equal(bobMail.gift_quantity, 9);
    await role('authenticated', alice);
    const [aliceMail] = await run('select gift_quantity from public.gameplay_mail_items where town_id = $1 and mail_tracking_id = $2', [town, a]);
    assert.equal(aliceMail.gift_quantity, 3);
    await role('anon');
    for (const view of reports) await assert.rejects(run(`select * from public.${view}`));
    await role('postgres');
    const liveFixture = await db.exec(fs.readFileSync(path.join(__dirname, 'test-mill-post-history-live.sql'), 'utf8'));
    assert.deepEqual(liveFixture.at(-1).rows.map(row => [row.verification, Number(row.residual_accounts), Number(row.residual_events)]),
      [['PASS rollback-only mill/post history and role checks', 0, 0]]);
    console.log('PASS mill and postal history: production-order migrations, malformed payloads, stable identities, legacy saves, retries, owner isolation and catalog grants');
  } finally {
    await db.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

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
const marketTown = '20000000-0000-0000-0000-000000000003';
const trackingId = '30000000-0000-0000-0000-000000000001';
const buildingTrackingId = '30000000-0000-0000-0000-000000000002';
const cityBuildingTrackingId = '30000000-0000-0000-0000-000000000003';
const rideTrackingId = '30000000-0000-0000-0000-000000000004';
const marketOperationId = '40000000-0000-0000-0000-000000000001';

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
      create role service_role;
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
      schema: 1, clock: 42,
      buildings: [{ trackingId: buildingTrackingId, type: 'hutch', x: 1, y: 1, lvl: 2, rot: 1, did: 7 }],
      city: [
        { trackingId: cityBuildingTrackingId, type: 'bakery', x: -4, y: 3, lvl: 1, did: 12 },
        { type: 'untracked-building', x: 0, y: 0 },
      ],
      park: { rides: [
        { trackingId: rideTrackingId, type: 'carousel', x: 5, y: -2, lvl: 1, rot: 0 },
        { trackingId: cityBuildingTrackingId, type: 'duplicate-id', x: 8, y: 8 },
      ] },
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
    const activityTown = '60000000-0000-0000-0000-000000000001';
    const activityEvent = (sequence, kind, data, pig = trackingId) => ({
      id: `60000000-0000-0000-0001-${String(sequence).padStart(12, '0')}`,
      town_id: activityTown,
      kind,
      entity_id: pig,
      game_day: 2,
      game_time: 240 + sequence,
      occurred_at: '2026-12-08T16:00:00Z',
      data,
    });
    const ingestActivity = (events, owner = alice) => rows(
      'select public.ingest_gameplay($1, $2::jsonb, $3) as result',
      [activityTown, JSON.stringify(events), owner],
    );
    const bakery = {
      source: 'personal_wallet', item: 'berry_bun', quantity: 1, amount: 4,
      building_id: cityBuildingTrackingId, workplace_type: 'mochibakery',
    };
    const firstPurchase = activityEvent(1, 'economy_sale', bakery);
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)', [town, alice, JSON.stringify(legacy)]);
    await db.exec('revoke select on public.towns from authenticated');

    // A pre-migration purchase survives as historical activity even when its
    // tracking town has no corresponding current cloud save.
    await setRole('authenticated', alice);
    await ingestActivity([
      firstPurchase,
      activityEvent(2, 'customer_payment', { amount: 4, building_id: cityBuildingTrackingId }),
      activityEvent(3, 'economy_sale', { ...bakery, source: 'external_guest' }),
      activityEvent(4, 'economy_sale', bakery, null),
      activityEvent(5, 'economy_sale', { ...bakery, quantity: '1', amount: '4' }),
      activityEvent(6, 'economy_sale', { ...bakery, quantity: 1.5 }),
    ]);
    await db.exec('reset role');
    await applyMigrations(migrations.filter(file => file >= projectionMigration));

    await setRole('authenticated', alice);
    assert.deepEqual(await rows('select town_id from public.town_mayor_status'), [], 'Old checkpoints have no fabricated mayor history.');
    await db.exec('reset role');
    const policy = { version: 1, rate: 15, day: 2, taxCents: 45, previousTaxCents: 20,
      sales: 3, declined: 1, decisions: [{ kind: 'tax', day: 2, rate: 15, previous: 0 }] };
    await rows('update public.towns set state = state || $2::jsonb where id = $1', [town, JSON.stringify({ mayorV1: policy })]);
    await setRole('authenticated', alice);
    assert.deepEqual(await rows(`select town_id, visitor_tax_percent, receipt_game_day::int as day,
      tax_coins_for_day::real as tax, visitors_declined_due_to_tax::int as declined, recent_decisions
      from public.town_mayor_status`), [
      { town_id: town, visitor_tax_percent: 15, day: 2, tax: .45, declined: 1, recent_decisions: policy.decisions }
    ]);
    await setRole('authenticated', bob);
    assert.deepEqual(await rows('select * from public.town_mayor_status'), []);
    await setRole('anon');
    await assert.rejects(rows('select * from public.town_mayor_status'), /permission denied/);
    await db.exec('reset role');
    await rows("update public.towns set state = state - 'mayorV1' where id = $1", [town]);
    await setRole('authenticated', alice);
    assert.deepEqual(await rows('select town_id from public.town_mayor_status'), []);
    const activity = () => rows(`
      select player_id, town_id, pig_id, event_id, activity, service, scenario, outcome,
        map, building_id, building_type, building_name, reward_coins::text,
        purchase_source, item, quantity::int, amount::text, game_day, game_time,
        extract(epoch from occurred_at)::bigint::text as occurred_at_epoch
      from public.gameplay_pig_activity where town_id = $1 and pig_id = $2
      order by game_time desc, occurred_at desc, event_id desc
    `, [activityTown, trackingId]);
    const initial = await activity();
    assert.equal(initial.length, 1);
    assert.deepEqual(initial[0], {
      player_id: alice, town_id: activityTown, pig_id: trackingId, event_id: firstPurchase.id,
      activity: 'purchase', service: null, scenario: null, outcome: null, map: null,
      building_id: cityBuildingTrackingId, building_type: 'mochibakery', building_name: null,
      reward_coins: null, purchase_source: 'bakery', item: 'berry_bun', quantity: 1, amount: '4',
      game_day: 2, game_time: 241, occurred_at_epoch: '1796745600',
    });
    const response = {
      service: 'fire', scenario: 'building_fire', outcome: 'resolved', map: 'home',
      building_id: buildingTrackingId, workplace_type: 'hutch', building_name: 'Cavy Cottage', reward_coins: 10,
    };
    const trackedEvents = [
      activityEvent(7, 'emergency_response', response),
      activityEvent(8, 'emergency_response', {
        ...response, service: 'police', scenario: 'carrot_theft', outcome: 'unresolved', reward_coins: 0,
      }),
      activityEvent(9, 'resident_purchase', { source: 'art_gallery', item: 'Sunset', quantity: 1, amount: 15 }),
      activityEvent(10, 'resident_purchase', { source: 'discretionary', item: null, quantity: null, amount: 1.25 }),
      activityEvent(11, 'emergency_response', { ...response, service: 'police' }),
      activityEvent(12, 'emergency_response', { ...response, building_id: 'invalid', reward_coins: '10' }),
      activityEvent(13, 'resident_purchase', { source: 'discretionary', item: {}, quantity: null, amount: 1.25 }),
      activityEvent(14, 'resident_purchase', { source: 'art_gallery', item: 'Sunset', quantity: 1, amount: -1 }),
      activityEvent(15, 'emergency_response', { ...response, outcome: 'unresolved' }),
      activityEvent(16, 'economy_sale', { ...bakery, amount: 1e100 }),
      activityEvent(17, 'economy_sale', { ...bakery, quantity: 1e100 }),
    ];
    const acceptedActivity = await ingestActivity(trackedEvents);
    assert.deepEqual(await ingestActivity(trackedEvents), acceptedActivity);
    await assert.rejects(ingestActivity([{ ...trackedEvents[0], data: { ...response, reward_coins: 12 } }]), /Gameplay event ID collision/);
    assert.deepEqual((await activity()).map(entry => [
      entry.event_id, entry.activity, entry.scenario, entry.outcome, entry.building_name,
      entry.reward_coins, entry.purchase_source, entry.item, entry.quantity, entry.amount,
    ]), [
      [trackedEvents[3].id, 'purchase', null, null, null, null, 'discretionary', null, null, '1.25'],
      [trackedEvents[2].id, 'purchase', null, null, null, null, 'art_gallery', 'Sunset', 1, '15'],
      [trackedEvents[1].id, 'emergency_response', 'carrot_theft', 'unresolved', 'Cavy Cottage', '0', null, null, null, null],
      [trackedEvents[0].id, 'emergency_response', 'building_fire', 'resolved', 'Cavy Cottage', '10', null, null, null, null],
      [firstPurchase.id, 'purchase', null, null, null, null, 'bakery', 'berry_bun', 1, '4'],
    ]);
    assert.deepEqual(await rows("select has_table_privilege('public.gameplay_pig_activity', 'DELETE') as writable"), [{ writable: false }]);
    await assert.rejects(rows('delete from public.gameplay_pig_activity'), /cannot delete from view|permission denied/);
    await setRole('authenticated', bob);
    assert.deepEqual(await activity(), []);
    const bobPurchase = activityEvent(18, 'economy_sale', { ...bakery, amount: 6 });
    await ingestActivity([bobPurchase], bob);
    assert.deepEqual((await activity()).map(entry => [entry.player_id, entry.event_id]), [[bob, bobPurchase.id]]);
    await setRole('authenticated', alice);
    assert.equal((await activity()).length, 5);
    await setRole('anon');
    await assert.rejects(activity(), /permission denied/);
    await db.exec('reset role');

    await db.exec('set role service_role');
    assert.equal((await rows(
      'select public.replace_pigcity_knowledge_chunks($1, $2::jsonb) as count',
      ['docs/PLAYER_GUIDE.md', JSON.stringify([
        {chunk_index: 0, heading: 'Controls', content: 'Use Space to pause or change simulation speed.'},
        {chunk_index: 1, heading: 'Food', content: 'Build Hay Fields and Water Towers to keep resources flowing.'},
      ])],
    ))[0].count, 2);
    assert.equal((await rows(
      'select public.replace_pigcity_knowledge_chunks($1, $2::jsonb) as count',
      ['DATA_DICTIONARY.md', JSON.stringify([
        {chunk_index: 0, heading: 'Database index', content: 'The town_citizens table stores residents. town_resource_balances stores each resource quantity.'},
      ])],
    ))[0].count, 1);
    assert.equal((await rows(
      'select public.replace_pigcity_knowledge_chunks($1, $2::jsonb) as count',
      ['DATABASE_QUERIES.sql', JSON.stringify([
        {chunk_index: 0, heading: 'Reporting SQL', content: 'Owner scoped SQL reporting examples.'},
      ])],
    ))[0].count, 1);
    await assert.rejects(rows(
      'select public.replace_pigcity_knowledge_chunks($1, $2::jsonb)',
      ['docs/../README.md', '[]'],
    ), /invalid_source_path/);
    await db.exec('reset role');
    await setRole('anon');
    const guideMatches = await rows(
      "select source_path, heading from public.search_pigcity_knowledge('pause simulation speed', 5)",
    );
    assert.deepEqual(guideMatches, [{source_path: 'docs/PLAYER_GUIDE.md', heading: 'Controls'}]);
    const databaseMatches = await rows(
      "select source_path, heading from public.search_pigcity_knowledge('town resource balances', 5)",
    );
    assert.deepEqual(databaseMatches[0], {source_path: 'DATA_DICTIONARY.md', heading: 'Database index'});
    assert.deepEqual(await rows("select * from public.search_pigcity_knowledge('the and', 5)"), []);
    const naturalQuestion = await rows(
      "select source_path, heading from public.search_pigcity_knowledge('How do I pause the town?', 5)",
    );
    assert.ok(naturalQuestion.some(match => match.source_path === 'docs/PLAYER_GUIDE.md' && match.heading === 'Controls'),
      'Natural-language questions should retrieve passages matching uncommon terms even when common words differ.');
    await assert.rejects(rows('select * from public.pigcity_knowledge_chunks'), /permission denied/);

    await setRole('authenticated', alice);
    const assistantContext = (await rows('select public.pigcity_assistant_town_context($1) as context', [town]))[0].context;
    assert.equal(assistantContext.town_name, 'Pig City');
    assert.equal(assistantContext.coins, 8.125);
    assert.equal(assistantContext.resident_count, 3);
    assert.equal(assistantContext.residents.length, 3);
    assert.deepEqual(assistantContext.buildings, [
      { type: 'bakery', count: 1 },
      { type: 'carousel', count: 1 },
      { type: 'duplicate-id', count: 1 },
      { type: 'hutch', count: 1 },
      { type: 'untracked-building', count: 1 },
    ]);
    const sqlReport = (report, limit = 25) => rows(
      'select public.pigcity_sql_chat_report($1, $2, $3) as result',
      [town, report, limit],
    );
    const overviewReport = (await sqlReport('overview'))[0].result;
    assert.equal(overviewReport.report, 'overview');
    assert.equal(overviewReport.rows[0].town_name, 'Pig City');
    assert.equal(overviewReport.rows[0].resident_count, 3);
    const residentReport = (await sqlReport('residents'))[0].result;
    assert.equal(residentReport.rows.length, 3);
    assert.equal(residentReport.rows[0].name, 'Mochi');
    const needsReport = (await sqlReport('resident_needs', 2))[0].result;
    assert.equal(needsReport.rows.length, 2, 'SQL Chat must apply its requested row cap.');
    assert.equal(needsReport.rows[0].name, 'Mochi');
    const resourceReport = (await sqlReport('resources'))[0].result;
    assert.deepEqual(resourceReport.rows.map(row => row.resource), ['coins', 'hay', 'water']);
    await assert.rejects(sqlReport('arbitrary_sql'), /invalid_report/);
    await assert.rejects(rows(
      'select public.pigcity_sql_chat_report($1, $2, $3)',
      [town, null, 1],
    ), /invalid_report/);
    await assert.rejects(sqlReport('residents', 26), /invalid_limit/);
    await assert.rejects(rows('select * from public.pigcity_knowledge_chunks'), /permission denied/);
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
    assert.deepEqual(await rows('select resource, quantity::text from public.town_resource_balances where town_id = $1 order by resource', [town]), [
      { resource: 'coins', quantity: '8.125' }, { resource: 'hay', quantity: '0' }, { resource: 'water', quantity: '6' },
    ]);
    assert.deepEqual((await rows('select account_code from public.town_accounts where town_id = $1 order by account_code', [town])).map(row => row.account_code), [
      'checkpoint_restore_adjustment', 'market_supplier', 'property_tax_revenue', 'town_wallet',
    ]);
    assert.deepEqual(await rows(
      'select tracking_id, building_type, map, x::text, y::text, level, rotation, district_id::text from public.town_buildings order by map, tracking_id',
    ), [
      { tracking_id: cityBuildingTrackingId, building_type: 'bakery', map: 'city', x: '-4', y: '3', level: 1, rotation: null, district_id: '12' },
      { tracking_id: buildingTrackingId, building_type: 'hutch', map: 'home', x: '1', y: '1', level: 2, rotation: 1, district_id: '7' },
      { tracking_id: rideTrackingId, building_type: 'carousel', map: 'park', x: '5', y: '-2', level: 1, rotation: 0, district_id: null },
    ]);
    assert.deepEqual((await rows('select state from public.towns where id = $1', [town]))[0].state, legacy);
    assert.equal((await rows('select resident_count::int from public.town_population_summary'))[0].resident_count, 3);
    const reportSql = readFileSync(join(__dirname, '../DATABASE_QUERIES.sql'), 'utf8');
    const assistantReportMarker = '-- After deploying and indexing the RAG assistant';
    const assistantReportAt = reportSql.indexOf(assistantReportMarker);
    const reports = await db.exec(reportSql.slice(0, assistantReportAt));
    assert.deepEqual(reports.slice(-11).map(report => report.rows.length), [0, 0, 0, 0, 0, 0, 108, 0, 0, 0, 1]);
    assert.deepEqual(reports[reports.length - 1].rows, [{pigcity_sql_chat_report: null}]);
    await db.exec('reset role');
    const assistantReports = await db.exec(reportSql.slice(assistantReportAt));
    assert.deepEqual(
      assistantReports[0].rows.map(({source_path, indexed_passages}) => ({source_path, indexed_passages})),
      [
        {source_path: 'DATABASE_QUERIES.sql', indexed_passages: 1},
        {source_path: 'DATA_DICTIONARY.md', indexed_passages: 1},
        {source_path: 'docs/PLAYER_GUIDE.md', indexed_passages: 2},
      ],
    );
    await setRole('authenticated', alice);
    const marketState = {
      schema: 7, clock: 60, time: 60, townName: 'Market Test',
      pigs: [], buildings: [], coins: 15, hay: 2, water: 0, veg: 0,
    };
    await rows(
      'insert into public.towns (id, player_id, name, state, pig_count, building_count, coins) values ($1, $2, $3, $4::jsonb, 0, 0, 15)',
      [marketTown, alice, 'Market Test', JSON.stringify(marketState)],
    );
    assert.deepEqual(await rows(
      'select account_code, owner_kind, owner_key, currency_code from public.town_accounts where town_id = $1 order by account_code',
      [marketTown],
    ), [
      { account_code: 'checkpoint_restore_adjustment', owner_kind: 'system', owner_key: 'checkpoint_restore_adjustment', currency_code: 'coin' },
      { account_code: 'coin_issuance', owner_kind: 'system', owner_key: 'coin_issuance', currency_code: 'coin' },
      { account_code: 'market_supplier', owner_kind: 'system', owner_key: 'market_supplier', currency_code: 'coin' },
      { account_code: 'property_tax_revenue', owner_kind: 'system', owner_key: 'property_tax_revenue', currency_code: 'coin' },
      { account_code: 'town_wallet', owner_kind: 'town', owner_key: marketTown, currency_code: 'coin' },
    ]);
    const marketPurchase = (expectedVersion, operationId, product, simulationTime) => rows(
      'select public.purchase_town_market_supply($1, $2, $3, $4, $5) as receipt',
      [marketTown, expectedVersion, operationId, product, simulationTime],
    );
    const purchaseReceipt = (await marketPurchase(1, marketOperationId, 'hay_bundle', 60))[0].receipt;
    assert.equal(purchaseReceipt.town_id, marketTown);
    assert.equal(purchaseReceipt.operation_id, marketOperationId);
    assert.equal(purchaseReceipt.product_code, 'hay_bundle');
    assert.equal(purchaseReceipt.resource, 'hay');
    assert.equal(purchaseReceipt.quantity, 5);
    assert.equal(purchaseReceipt.amount, 10);
    assert.equal(purchaseReceipt.coins_after, 5);
    assert.equal(purchaseReceipt.resource_quantity_after, 7);
    assert.equal(purchaseReceipt.expected_version, 1);
    assert.equal(purchaseReceipt.result_version, 2);
    assert.equal(purchaseReceipt.ruleset_version, 1);
    assert.equal(purchaseReceipt.replayed, false);
    assert.deepEqual(await rows(
      'select version, state->>\'coins\' as coins, state->>\'hay\' as hay from public.towns where id = $1',
      [marketTown],
    ), [{ version: 2, coins: '5', hay: '7' }]);
    assert.deepEqual(await rows(
      'select resource, quantity::text from public.town_resource_balances where town_id = $1 order by resource',
      [marketTown],
    ), [
      { resource: 'coins', quantity: '5' },
      { resource: 'hay', quantity: '7' },
      { resource: 'veg', quantity: '0' },
      { resource: 'water', quantity: '0' },
    ]);
    const purchaseTransaction = (await rows(
      'select transaction_id from public.town_ledger_transactions where town_id = $1 and operation_id = $2',
      [marketTown, marketOperationId],
    ))[0].transaction_id;
    assert.deepEqual(await rows(
      'select account_code, amount::text from public.town_ledger_entries where town_id = $1 and transaction_id = $2 order by line_number',
      [marketTown, purchaseTransaction],
    ), [
      { account_code: 'town_wallet', amount: '-10' },
      { account_code: 'market_supplier', amount: '10' },
    ]);
    assert.deepEqual(await rows(
      'select resource, quantity::text, source, destination, simulation_time::text from public.town_resource_movements where town_id = $1 and transaction_id = $2',
      [marketTown, purchaseTransaction],
    ), [{
      resource: 'hay', quantity: '5', source: 'market_supply',
      destination: 'town_stock', simulation_time: '60',
    }]);
    const replay = (await marketPurchase(1, marketOperationId, 'hay_bundle', 60))[0].receipt;
    assert.equal(replay.replayed, true);
    assert.equal(replay.transaction_id, purchaseReceipt.transaction_id);
    await assert.rejects(marketPurchase(1, marketOperationId, 'water_bundle', 60), /idempotency_conflict/);
    await assert.rejects(marketPurchase(2, '40000000-0000-0000-0000-000000000002', 'water_bundle', 61), /insufficient_funds/);
    await assert.rejects(marketPurchase(1, '40000000-0000-0000-0000-000000000003', 'hay_bundle', 61), /conflict/);
    await assert.rejects(marketPurchase(2, '40000000-0000-0000-0000-000000000003', 'unknown_bundle', 61), /invalid_product/);
    assert.equal((await rows('select version from public.towns where id = $1', [marketTown]))[0].version, 2);
    assert.equal((await rows('select count(*)::int as count from public.town_ledger_transactions where town_id = $1', [marketTown]))[0].count, 1);

    assert.equal((await rows(
      'select public.restore_town($1, $2, $3) as version',
      [marketTown, 1, 2],
    ))[0].version, 3);
    assert.deepEqual(await rows(
      'select state->>\'coins\' as coins, state->>\'hay\' as hay from public.towns where id = $1',
      [marketTown],
    ), [{ coins: '15', hay: '2' }]);
    const restoreTransaction = (await rows(
      "select transaction_id from public.town_ledger_transactions where town_id = $1 and kind = 'checkpoint_restore_adjustment'",
      [marketTown],
    ))[0].transaction_id;
    assert.deepEqual(await rows(
      'select account_code, amount::text from public.town_ledger_entries where town_id = $1 and transaction_id = $2 order by line_number',
      [marketTown, restoreTransaction],
    ), [
      { account_code: 'town_wallet', amount: '10' },
      { account_code: 'checkpoint_restore_adjustment', amount: '-10' },
    ]);
    assert.deepEqual(await rows(
      'select resource, quantity::text, source, destination from public.town_resource_movements where town_id = $1 and transaction_id = $2',
      [marketTown, restoreTransaction],
    ), [{
      resource: 'hay', quantity: '5', source: 'town_stock',
      destination: 'checkpoint_restore_adjustment',
    }]);
    assert.equal((await marketPurchase(1, marketOperationId, 'hay_bundle', 60))[0].receipt.replayed, true);

    const boundaryState = {
      ...marketState, coins: 15, hay: 9007199254740991,
    };
    assert.equal((await rows(
      'select public.save_town($1, 3, $2::jsonb) as version',
      [marketTown, JSON.stringify(boundaryState)],
    ))[0].version, 4);
    await assert.rejects(
      marketPurchase(4, '40000000-0000-0000-0000-000000000004', 'hay_bundle', 62),
      /invalid_balance/,
    );
    await db.exec('begin');
    await marketPurchase(4, '40000000-0000-0000-0000-000000000005', 'water_bundle', 63);
    await db.exec('rollback');
    assert.equal((await rows('select version from public.towns where id = $1', [marketTown]))[0].version, 4);
    assert.equal((await rows('select count(*)::int as count from public.town_ledger_transactions where town_id = $1', [marketTown]))[0].count, 2);
    await db.exec('reset role');
    await assert.rejects(rows(
      "insert into public.town_accounts (town_id, account_code, owner_kind, owner_key, currency_code) values ($1, 'unknown', 'system', 'unknown', 'coin')",
      [marketTown],
    ), /foreign key/);
    await assert.rejects(rows(
      "delete from public.town_accounts where town_id = $1 and account_code = 'town_wallet'",
      [marketTown],
    ), /foreign key/);
    await setRole('authenticated', alice);

    const share = (await rows(
      'insert into public.city_shares (owner_id, name, state) values ($1, $2, $3::jsonb) returning id',
      [alice, 'Published town', JSON.stringify(legacy)],
    ))[0];
    assert.deepEqual(await rows('select id from public.city_shares'), [share]);

    await assert.rejects(db.exec("update public.town_resource_balances set quantity = 99"), /permission denied/);
    await assert.rejects(db.exec("update public.town_buildings set building_type = 'cheat'"), /permission denied/);
    await assert.rejects(db.exec("delete from public.town_ledger_transactions"), /permission denied/);
    await assert.rejects(db.exec("insert into public.town_ledger_transactions default values"), /permission denied/);
    await assert.rejects(db.exec("delete from public.town_accounts"), /permission denied/);
    await assert.rejects(db.exec("insert into public.town_accounts default values"), /permission denied/);
    await assert.rejects(db.exec("delete from public.town_citizens"), /permission denied/);
    await assert.rejects(db.exec("delete from public.town_buildings"), /permission denied/);
    await assert.rejects(rows('select pigcity_private.project_town_checkpoint($1, $2::jsonb)', [town, '{}']), /permission denied/);

    assert.equal((await save(1, accepted))[0].version, 2);
    assert.deepEqual(await rows('select citizen_id::int, name from public.town_citizens'), [{ citizen_id: 1, name: 'Mochi Updated' }]);
    const updated = await rows('select resource, quantity::text, updated_at::text from public.town_resource_balances order by resource');
    await assert.rejects(save(1, legacy), /conflict/);
    assert.equal((await save(2, accepted))[0].version, 3);
    assert.deepEqual(await rows('select resource, quantity::text, updated_at::text from public.town_resource_balances order by resource'), updated);

    await db.exec('begin');
    assert.equal((await save(3, {
      ...accepted,
      pigs: [],
      coins: 90,
      buildings: [],
      city: [{ ...accepted.city[0], x: 8, y: 9, lvl: 2 }],
    }))[0].version, 4);
    assert.deepEqual(await rows('select citizen_id from public.town_citizens'), []);
    assert.deepEqual(await rows(
      'select tracking_id, building_type, x::text, y::text, level from public.town_buildings order by tracking_id',
    ), [
      { tracking_id: cityBuildingTrackingId, building_type: 'bakery', x: '8', y: '9', level: 2 },
      { tracking_id: rideTrackingId, building_type: 'carousel', x: '5', y: '-2', level: 1 },
    ]);
    await db.exec('rollback');
    assert.equal((await rows('select version from public.towns where id = $1', [town]))[0].version, 3);
    assert.deepEqual(await rows('select citizen_id::int from public.town_citizens'), [{ citizen_id: 1 }]);
    assert.equal((await rows('select count(*)::int as count from public.town_buildings'))[0].count, 3);

    // The projection can sanitize an old malformed checkpoint for reports,
    // but restoring that checkpoint into the game is unsafe.
    await assert.rejects(rows('select public.restore_town($1, 1) as version', [town]), /invalid_save/);
    assert.equal((await rows('select public.restore_town($1, 2) as version', [town]))[0].version, 4);
    assert.equal((await rows('select resident_count::int from public.town_population_summary'))[0].resident_count, 1);
    assert.equal((await rows('select count(*)::int as count from public.town_buildings'))[0].count, 3);
    assert.deepEqual(await rows("select quantity::text from public.town_resource_balances where town_id = $1 and resource = 'coins'", [town]), [{ quantity: '12.625' }]);
    assert.deepEqual((await rows('select state from public.town_versions where town_id = $1 and version = 1', [town]))[0].state, legacy);

    await setRole('authenticated', bob);
    assert.deepEqual(await rows("update public.players set display_name = 'Wrong owner' where id = $1 returning id", [alice]), []);
    assert.deepEqual(await rows('select id, updated_at from public.players'), [{ id: bob, updated_at: null }]);
    assert.deepEqual(await rows('select id from public.city_shares'), []);
    assert.deepEqual(await rows('select public.pigcity_assistant_town_context($1) as context', [town]), [{context: null}]);
    assert.deepEqual(await rows('select town_id, account_code from public.town_accounts'), []);
    assert.deepEqual(await sqlReport('overview'), [{result: null}], 'SQL Chat must not return another owner’s town.');
    await assert.rejects(rows("insert into public.city_shares (owner_id, name, state) values ($1, 'Wrong owner', '{}')", [alice]), /row-level security/);
    assert.deepEqual(await rows('delete from public.city_shares where id = $1 returning id', [share.id]), []);
    for (const table of [
      'town_citizens', 'town_resource_balances', 'town_buildings', 'town_ledger_transactions',
      'town_ledger_entries', 'town_resource_movements', 'town_population_summary',
      'town_locations', 'town_location_buildings', 'town_location_tourism_events', 'town_location_tourism_history',
      'town_accounts',
    ]) {
      assert.deepEqual(await rows('select * from public.' + table), []);
    }
    await assert.rejects(save(4, accepted), /not_found/);
    await assert.rejects(
      rows('select public.purchase_town_market_supply($1, 1, $2, $3, 10)', [marketTown, '40000000-0000-0000-0000-000000000006', 'hay_bundle']),
      /not_found/,
    );
    const coastTracking = '40000000-0000-0000-0000-000000000001';
    const marinaTracking = '40000000-0000-0000-0000-000000000002';
    const bobCoast = {
      ...accepted,
      tracking: { town_id: secondTown },
      islands: { home: [{ id: 9101, trackingId: coastTracking, kind: 'coast', name: 'Clover Coast', x: 42, y: 4, w: 12, h: 12 }] },
      buildings: [
        ...accepted.buildings,
        { type: 'marina', trackingId: marinaTracking, x: 50, y: 5, lvl: 2, rev: 27, cust: 9 },
      ],
    };
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)', [secondTown, bob, JSON.stringify(bobCoast)]);
    assert.deepEqual(await rows('select town_id, citizen_id::int from public.town_citizens'), [{ town_id: secondTown, citizen_id: 1 }]);
    assert.deepEqual(await rows('select location_id::int, tracking_id, definition_code, name from public.town_locations'), [{
      location_id: 9101, tracking_id: coastTracking, definition_code: 'clover_coast', name: 'Clover Coast',
    }]);
    assert.deepEqual(await rows('select building_type, tracking_id, level, revenue_coins::int as revenue, customer_count from public.town_location_buildings'), [{
      building_type: 'marina', tracking_id: marinaTracking, level: 2, revenue: 27, customer_count: 9,
    }]);
    const coastEvent = '50000000-0000-0000-0000-000000000001';
    await rows('select public.ingest_gameplay($1, $2::jsonb, $3)', [
      secondTown,
      JSON.stringify([{
        id: coastEvent, town_id: secondTown, kind: 'customer_payment',
        entity_id: null, game_day: 1, game_time: 10, occurred_at: '2026-12-08T00:00:00Z',
        data: { building_id: marinaTracking, amount: 2 },
      }]),
      bob,
    ]);
    assert.deepEqual(await rows(
      'select event_id, kind, amount_coins::int as amount from public.town_location_tourism_history'
    ), [{ event_id: coastEvent, kind: 'customer_payment', amount: 2 }]);
    // Location events carry the coast's tracking UUID. 20261208065000 matched it
    // against a pattern with one group too many, so these were never projected
    // after the migration's backfill; 20261220080000 corrects the pattern.
    // An older copy of the same town (same tracking ID, no Clover Coast) must not
    // claim location events (20261220081000). Rewriting the real town's row puts
    // its tuple after the stale copy, so an unordered scan meets the copy first.
    const staleCopy = '30000000-0000-0000-0000-0000000000c0';
    await rows('insert into public.towns (id, player_id, state, updated_at) values ($1, $2, $3::jsonb, $4)', [
      staleCopy, bob, JSON.stringify({ tracking: { town_id: secondTown } }), '2026-12-01T00:00:00Z',
    ]);
    await rows('update public.towns set name = name where id = $1', [secondTown]);
    const visitEvent = '50000000-0000-0000-0000-000000000002';
    const builtEvent = '50000000-0000-0000-0000-000000000003';
    await rows('select public.ingest_gameplay($1, $2::jsonb, $3)', [
      secondTown,
      JSON.stringify([
        {
          id: builtEvent, town_id: secondTown, kind: 'location_built',
          entity_id: null, game_day: 1, game_time: 11, occurred_at: '2026-12-08T00:01:00Z',
          data: { location_id: coastTracking },
        },
        {
          id: visitEvent, town_id: secondTown, kind: 'tourism_visit',
          entity_id: null, game_day: 1, game_time: 12, occurred_at: '2026-12-08T00:02:00Z',
          data: { location_id: coastTracking },
        },
      ]),
      bob,
    ]);
    assert.deepEqual(await rows(
      'select event_id, kind, location_tracking_id, location_name from public.town_location_tourism_history order by game_time'
    ), [
      { event_id: coastEvent, kind: 'customer_payment', location_tracking_id: coastTracking, location_name: 'Clover Coast' },
      { event_id: builtEvent, kind: 'location_built', location_tracking_id: coastTracking, location_name: 'Clover Coast' },
      { event_id: visitEvent, kind: 'tourism_visit', location_tracking_id: coastTracking, location_name: 'Clover Coast' },
    ]);
    assert.deepEqual(await rows('select distinct town_id from public.town_location_tourism_events'), [{ town_id: secondTown }]);
    await rows('delete from public.towns where id = $1', [staleCopy]);
    assert.deepEqual(await rows('select town_id, count(*)::int as count from public.town_buildings group by town_id'), [
      { town_id: secondTown, count: 4 },
    ]);
    assert.deepEqual(await rows('select town_id, tracking_id from public.town_buildings order by tracking_id'), [
      { town_id: secondTown, tracking_id: buildingTrackingId },
      { town_id: secondTown, tracking_id: cityBuildingTrackingId },
      { town_id: secondTown, tracking_id: rideTrackingId },
      { town_id: secondTown, tracking_id: marinaTracking },
    ]);
    const malformed = { pigs: {}, coins: -1, hay: '7', water: null, veg: 0 };
    await rows('select public.save_town($1, 1, $2::jsonb)', [secondTown, JSON.stringify(malformed)]);
    assert.deepEqual(await rows('select citizen_id from public.town_citizens'), []);
    assert.deepEqual(await rows('select resource, quantity::text from public.town_resource_balances where town_id = $1', [secondTown]), [{ resource: 'veg', quantity: '0' }]);
    await rows('delete from public.towns where id = $1', [secondTown]);
    await db.exec('reset role');
    // One checkpoint path implementation: the wallet helper delegates to
    // jsonb_set_path, which creates missing parents (including past an array's end).
    for (const [target, path, value] of [
      ['{"pigLife":{"residents":{"7":{"joy":2}}}}', '{pigLife,residents,7,coins}', '5'],
      ['{}', '{pigLife,residents,7,coins}', '5'],
      ['{"list":[{"x":1}]}', '{list,3,y}', '2'],
    ]) {
      const [result] = await rows(
        'select pigcity_private.jsonb_set_path($1::jsonb, $2::text[], $3::jsonb) as a, pigcity_private.resident_wallet_jsonb_set($1::jsonb, $2::text[], $3::jsonb) as b',
        [target, path, value],
      );
      assert.deepEqual(result.a, result.b);
    }
    assert.deepEqual((await rows(`select pigcity_private.jsonb_set_path('{"list":[{"x":1}]}', '{list,3,y}', '2') as v`))[0].v, { list: [{ x: 1 }, { y: 2 }] });
    assert.deepEqual((await rows(`select pigcity_private.jsonb_set_path('{}', '{pigLife,residents,7,coins}', '5') as v`))[0].v, { pigLife: { residents: { 7: { coins: 5 } } } });
    await assert.rejects(rows(`select pigcity_private.resident_wallet_jsonb_set('{"pigLife":3}', '{pigLife,residents}', '1')`), /invalid_save/);
    assert.deepEqual(await rows('select town_id from public.town_resource_balances where town_id = $1', [secondTown]), []);
    assert.deepEqual(await rows('select town_id from public.town_buildings where town_id = $1', [secondTown]), []);
    assert.deepEqual(await rows('select town_id from public.town_locations where town_id = $1', [secondTown]), []);
    assert.deepEqual(await rows('select town_id from public.town_location_tourism_history where town_id = $1', [secondTown]), []);

    await setRole('anon');
    for (const table of [
      'town_citizens', 'town_resource_balances', 'town_buildings', 'town_ledger_transactions',
      'town_ledger_entries', 'town_resource_movements', 'town_population_summary',
      'town_locations', 'town_location_buildings', 'town_location_tourism_events', 'town_location_tourism_history',
      'town_accounts',
    ]) {
      await assert.rejects(rows('select * from public.' + table), /permission denied/);
    }
    for (const table of ['pigcity_knowledge_chunks', 'pigcity_assistant_rate_limits']) {
      await assert.rejects(rows('select * from public.' + table), /permission denied/);
    }
    await assert.rejects(rows('select public.pigcity_assistant_town_context($1)', [town]), /permission denied/);
    await assert.rejects(rows('select public.pigcity_sql_chat_report($1, $2, $3)', [town, 'overview', 1]), /permission denied/);
    await assert.rejects(
      rows('select public.purchase_town_market_supply($1, 1, $2, $3, 10)', [marketTown, '40000000-0000-0000-0000-000000000007', 'hay_bundle']),
      /permission denied/,
    );
    await assert.rejects(rows("select public.consume_pigcity_assistant_quota(repeat('a', 64), 1, 3600)"), /permission denied/);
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

    // Public links redact private mail even when an older or direct API client supplies it.
    // The owner can still read the original accepted checkpoint, history and immutable share.
    const mailbox = {
      ...accepted,
      postV1: { version: 1, nextId: 2, items: [{ id: 1, text: 'Private letter', gift: { item: 'hay', qty: 4 } }] },
      pigs: [{ ...accepted.pigs[0], mailRun: { ids: [1] } }, { id: 7, name: 'Second pig' }],
      buildings: [{ ...accepted.buildings[0], post: { cash: 3 } }],
      city: [{ ...accepted.city[0], post: { cash: 7 } }, accepted.city[1]],
      park: { ...accepted.park, rides: [{ ...accepted.park.rides[0], post: { revenue: 3 } }, accepted.park.rides[1]] },
    };
    const publicMailbox = structuredClone(mailbox);
    delete publicMailbox.postV1;
    delete publicMailbox.pigs[0].mailRun;
    delete publicMailbox.buildings[0].post;
    delete publicMailbox.city[0].post;
    delete publicMailbox.park.rides[0].post;
    const malformedMail = {
      postV1: { text: 'private' }, pigs: { mailRun: { private: true } },
      buildings: [{ type: 'post', post: { cash: 9 } }, [{ post: { private: true } }], null],
      city: 'malformed', park: { rides: { post: { cash: 7 } }, name: 'Keep' }, unrelated: ['keep', 1],
    };
    await setRole('authenticated', alice);
    assert.equal((await save(4, mailbox))[0].version, 5);
    const publish = async (state, name) => (await rows(
      'insert into public.city_shares (owner_id, name, state) values ($1, $2, $3::jsonb) returning id, created_at::text',
      [alice, name, JSON.stringify(state)],
    ))[0];
    const mailShare = await publish(mailbox, 'Mailbox share');
    const malformedShare = await publish(malformedMail, 'Malformed share');
    const emptyShare = await publish({ pigs: [], buildings: [], city: null, park: { rides: [] }, postV1: {} }, 'Empty share');
    const invalidShare = await publish([{ postV1: { text: 'private' } }], 'Invalid share');
    assert.deepEqual((await rows('select state from public.towns where id=$1', [town]))[0].state, mailbox);
    assert.deepEqual((await rows('select state from public.town_versions where town_id=$1 and version=5', [town]))[0].state, mailbox);
    assert.deepEqual((await rows('select state from public.city_shares where id=$1', [mailShare.id]))[0].state, mailbox);
    await setRole('anon');
    const publishedMailbox = (await getShare(mailShare.id))[0].snapshot;
    assert.equal(publishedMailbox.name, 'Mailbox share');
    assert.equal(new Date(publishedMailbox.created_at).getTime(), new Date(mailShare.created_at).getTime());
    assert.deepEqual(publishedMailbox.state, publicMailbox);
    assert.deepEqual((await getShare(malformedShare.id))[0].snapshot.state, {
      pigs: null, buildings: [{ type: 'post' }, null, null], city: null, park: { rides: null, name: 'Keep' }, unrelated: ['keep', 1],
    });
    assert.deepEqual((await getShare(emptyShare.id))[0].snapshot.state, { pigs: [], buildings: [], city: null, park: { rides: [] } });
    assert.equal((await getShare(invalidShare.id))[0].snapshot.state, null);
    await assert.rejects(rows('select state from public.city_shares'), /permission denied/);
    await setRole('authenticated', bob);
    assert.deepEqual(await rows('select state from public.city_shares where id=$1', [mailShare.id]), []);
    assert.deepEqual(await rows('select state from public.towns where id=$1', [town]), []);
    assert.deepEqual((await getShare(mailShare.id))[0].snapshot.state, publicMailbox);
    await setRole('authenticated', alice);
    assert.deepEqual((await rows('select state from public.city_shares where id=$1', [mailShare.id]))[0].state, mailbox);
    assert.deepEqual((await rows('select state from public.towns where id=$1', [town]))[0].state, mailbox);
    assert.deepEqual((await rows('select state from public.town_versions where town_id=$1 and version=5', [town]))[0].state, mailbox);
    assert.deepEqual((await rows('select state from public.city_shares where id=$1', [malformedShare.id]))[0].state, malformedMail);
    await db.exec('reset role');
    await db.exec('set role service_role');
    const quota = async () => (await rows(
      "select public.consume_pigcity_assistant_quota(repeat('a', 64), 1, 3600) as allowed",
    ))[0].allowed;
    assert.equal(await quota(), true);
    assert.equal(await quota(), false);
    await assert.rejects(rows('select * from public.pigcity_assistant_rate_limits'), /permission denied/);
    await db.exec('reset role');
    await rows('delete from public.towns where id = $1', [marketTown]);
    assert.deepEqual(await rows('select town_id from public.town_accounts where town_id = $1', [marketTown]), []);
    assert.deepEqual(await rows('select town_id from public.town_ledger_entries where town_id = $1', [marketTown]), []);
    const publicFixture = await db.exec(readFileSync(join(__dirname, 'test-public-city-mail-live.sql'), 'utf8'));
    assert.deepEqual(publicFixture.at(-1).rows.map(row => [row.verification, Number(row.residual_shares), Number(row.residual_accounts)]),
      [['PASS rollback-only public city mail redaction', 0, 0]]);
    const engine = (await rows('show server_version'))[0].server_version;
    console.log(`PASS PostgreSQL ${engine}: documentation search, owner-only SQL Chat reports and town context, citizen/resource/building projections, observed resident activity, account identity registry, idempotent market purchase, balanced ledger and inventory movement, restore adjustments, range checks, owner isolation, retries, rollback and sharing`);
  } finally {
    await db.close();
  }
}

main().catch(error => {
  console.error(error.message);
  console.error(error.query || '');
  process.exitCode = 1;
});

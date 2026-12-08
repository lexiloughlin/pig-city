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
const trackingId = '30000000-0000-0000-0000-000000000001';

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
      schema: 1, clock: 42, buildings: [{ type: 'hutch', x: 1, y: 1 }],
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
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)', [town, alice, JSON.stringify(legacy)]);
    await db.exec('revoke select on public.towns from authenticated');

    await applyMigrations(migrations.filter(file => file >= projectionMigration));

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
    assert.deepEqual(assistantContext.buildings, [{type: 'hutch', count: 1}]);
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
    assert.deepEqual(await rows('select resource, quantity::text from public.town_resource_balances order by resource'), [
      { resource: 'coins', quantity: '8.125' }, { resource: 'hay', quantity: '0' }, { resource: 'water', quantity: '6' },
    ]);
    assert.deepEqual((await rows('select state from public.towns where id = $1', [town]))[0].state, legacy);
    assert.equal((await rows('select resident_count::int from public.town_population_summary'))[0].resident_count, 3);
    const reportSql = readFileSync(join(__dirname, '../DATABASE_QUERIES.sql'), 'utf8');
    const assistantReportMarker = '-- After deploying and indexing the RAG assistant';
    const assistantReportAt = reportSql.indexOf(assistantReportMarker);
    const reports = await db.exec(reportSql.slice(0, assistantReportAt));
    assert.deepEqual(reports.slice(-4).map(report => report.rows.length), [3, 0, 0, 1]);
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

    const share = (await rows(
      'insert into public.city_shares (owner_id, name, state) values ($1, $2, $3::jsonb) returning id',
      [alice, 'Published town', JSON.stringify(legacy)],
    ))[0];
    assert.deepEqual(await rows('select id from public.city_shares'), [share]);

    await assert.rejects(db.exec("update public.town_resource_balances set quantity = 99"), /permission denied/);
    await assert.rejects(db.exec("delete from public.town_citizens"), /permission denied/);
    await assert.rejects(rows('select pigcity_private.project_town_checkpoint($1, $2::jsonb)', [town, '{}']), /permission denied/);

    assert.equal((await save(1, accepted))[0].version, 2);
    assert.deepEqual(await rows('select citizen_id::int, name from public.town_citizens'), [{ citizen_id: 1, name: 'Mochi Updated' }]);
    const updated = await rows('select resource, quantity::text, updated_at::text from public.town_resource_balances order by resource');
    await assert.rejects(save(1, legacy), /conflict/);
    assert.equal((await save(2, accepted))[0].version, 3);
    assert.deepEqual(await rows('select resource, quantity::text, updated_at::text from public.town_resource_balances order by resource'), updated);

    await db.exec('begin');
    assert.equal((await save(3, { ...accepted, pigs: [], coins: 90 }))[0].version, 4);
    assert.deepEqual(await rows('select citizen_id from public.town_citizens'), []);
    await db.exec('rollback');
    assert.equal((await rows('select version from public.towns'))[0].version, 3);
    assert.deepEqual(await rows('select citizen_id::int from public.town_citizens'), [{ citizen_id: 1 }]);

    // The projection can sanitize an old malformed checkpoint for reports,
    // but restoring that checkpoint into the game is unsafe.
    await assert.rejects(rows('select public.restore_town($1, 1) as version', [town]), /invalid_save/);
    assert.equal((await rows('select public.restore_town($1, 2) as version', [town]))[0].version, 4);
    assert.equal((await rows('select resident_count::int from public.town_population_summary'))[0].resident_count, 1);
    assert.deepEqual(await rows("select quantity::text from public.town_resource_balances where resource = 'coins'"), [{ quantity: '12.625' }]);
    assert.deepEqual((await rows('select state from public.town_versions where town_id = $1 and version = 1', [town]))[0].state, legacy);

    await setRole('authenticated', bob);
    assert.deepEqual(await rows("update public.players set display_name = 'Wrong owner' where id = $1 returning id", [alice]), []);
    assert.deepEqual(await rows('select id, updated_at from public.players'), [{ id: bob, updated_at: null }]);
    assert.deepEqual(await rows('select id from public.city_shares'), []);
    assert.deepEqual(await rows('select public.pigcity_assistant_town_context($1) as context', [town]), [{context: null}]);
    assert.deepEqual(await sqlReport('overview'), [{result: null}], 'SQL Chat must not return another owner’s town.');
    await assert.rejects(rows("insert into public.city_shares (owner_id, name, state) values ($1, 'Wrong owner', '{}')", [alice]), /row-level security/);
    assert.deepEqual(await rows('delete from public.city_shares where id = $1 returning id', [share.id]), []);
    for (const table of ['town_citizens', 'town_resource_balances', 'town_population_summary', 'town_locations', 'town_location_buildings', 'town_location_tourism_events', 'town_location_tourism_history']) {
      assert.deepEqual(await rows('select * from public.' + table), []);
    }
    await assert.rejects(save(4, accepted), /not_found/);
    const coastTracking = '40000000-0000-0000-0000-000000000001';
    const marinaTracking = '40000000-0000-0000-0000-000000000002';
    const bobCoast = {
      ...accepted,
      tracking: { town_id: secondTown },
      islands: { home: [{ id: 9101, trackingId: coastTracking, kind: 'coast', name: 'Clover Coast', x: 42, y: 4, w: 12, h: 12 }] },
      buildings: [
        { type: 'marina', trackingId: marinaTracking, x: 50, y: 5, lvl: 2, rev: 27, cust: 9 },
        { type: 'hutch', x: 1, y: 1 },
      ],
    };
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
    await rows('insert into public.towns (id, player_id, state) values ($1, $2, $3::jsonb)', [secondTown, bob, JSON.stringify(bobCoast)]);
    await db.exec('reset role');
    const replayed = await rows('select pigcity_private.replay_coast_tourism_events($1) as n', [secondTown]);
    if (!replayed[0].n) console.error('replay inputs', await rows(`select e.event_id, e.player_id, e.town_id, e.data, b.building_key, b.tracking_id as building_tracking, l.tracking_id as location_tracking, l.definition_code, t.player_id as town_player, t.state->'tracking' as tracking from public.gameplay_events e left join public.towns t on t.id=$1 left join public.town_location_buildings b on b.town_id=t.id and b.tracking_id::text=e.data->>'building_id' left join public.town_locations l on l.town_id=b.town_id and l.map=b.map and l.location_id=b.location_id`, [secondTown]));
    assert.equal(replayed[0].n, 0, 'A second replay must be idempotent after the insert trigger.');
    await setRole('authenticated', bob);
    assert.deepEqual(await rows('select town_id, citizen_id::int from public.town_citizens'), [{ town_id: secondTown, citizen_id: 1 }]);
    assert.deepEqual(await rows('select location_id::int, tracking_id, definition_code, name from public.town_locations'), [{
      location_id: 9101, tracking_id: coastTracking, definition_code: 'clover_coast', name: 'Clover Coast',
    }]);
    assert.deepEqual(await rows('select building_type, tracking_id, level, revenue_coins::int as revenue, customer_count from public.town_location_buildings'), [{
      building_type: 'marina', tracking_id: marinaTracking, level: 2, revenue: 27, customer_count: 9,
    }]);
    const tourismHistory = await rows(
      'select event_id, kind, amount_coins::int as amount from public.town_location_tourism_history'
    );
    if (!tourismHistory.length) console.error('replay diagnostic', await rows('select * from public.town_location_tourism_events'));
    assert.deepEqual(tourismHistory, [{ event_id: coastEvent, kind: 'customer_payment', amount: 2 }]);
    const malformed = { pigs: {}, coins: -1, hay: '7', water: null, veg: 0 };
    await rows('select public.save_town($1, 1, $2::jsonb)', [secondTown, JSON.stringify(malformed)]);
    assert.deepEqual(await rows('select citizen_id from public.town_citizens'), []);
    assert.deepEqual(await rows('select resource, quantity::text from public.town_resource_balances'), [{ resource: 'veg', quantity: '0' }]);
    await rows('delete from public.towns where id = $1', [secondTown]);
    await db.exec('reset role');
    assert.deepEqual(await rows('select town_id from public.town_resource_balances where town_id = $1', [secondTown]), []);

    await setRole('anon');
    for (const table of ['town_citizens', 'town_resource_balances', 'town_population_summary', 'town_locations', 'town_location_buildings', 'town_location_tourism_events', 'town_location_tourism_history']) {
      await assert.rejects(rows('select * from public.' + table), /permission denied/);
    }
    for (const table of ['pigcity_knowledge_chunks', 'pigcity_assistant_rate_limits']) {
      await assert.rejects(rows('select * from public.' + table), /permission denied/);
    }
    await assert.rejects(rows('select public.pigcity_assistant_town_context($1)', [town]), /permission denied/);
    await assert.rejects(rows('select public.pigcity_sql_chat_report($1, $2, $3)', [town, 'overview', 1]), /permission denied/);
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
    await db.exec('reset role');
    await db.exec('set role service_role');
    const quota = async () => (await rows(
      "select public.consume_pigcity_assistant_quota(repeat('a', 64), 1, 3600) as allowed",
    ))[0].allowed;
    assert.equal(await quota(), true);
    assert.equal(await quota(), false);
    await assert.rejects(rows('select * from public.pigcity_assistant_rate_limits'), /permission denied/);
    await db.exec('reset role');
    const engine = (await rows('show server_version'))[0].server_version;
    console.log(`PASS PostgreSQL ${engine}: documentation search, owner-only SQL Chat reports and town context, server-only quota, profile timestamps, legacy backfill, exact balances, save conflicts, rollback, restore, cascade, RLS and sharing`);
  } finally {
    await db.close();
  }
}

main().catch(error => {
  console.error(error.message);
  console.error(error.query || '');
  process.exitCode = 1;
});

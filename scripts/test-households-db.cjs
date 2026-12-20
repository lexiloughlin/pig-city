const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');

async function main() {
  const db = await PGlite.create();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create schema pigcity_private;
    create type public.save_reason as enum ('autosave', 'restore', 'import', 'upload');
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
  `);
  await db.exec(`
    create table public.players (id uuid primary key);
    create table public.towns (
      id uuid primary key,
      player_id uuid not null references public.players(id),
      name text not null default 'Pig City',
      state jsonb not null,
      version integer not null default 1,
      pig_count integer not null default 0,
      building_count integer not null default 0,
      coins integer not null default 0,
      device text,
      created_at timestamptz default now(),
      updated_at timestamptz default now()
    );
    create table public.city_shares (id uuid primary key, name text not null, state jsonb not null, created_at timestamptz default now());
    create table public.town_resource_balances (
      town_id uuid not null references public.towns(id),
      resource text not null,
      quantity numeric not null,
      primary key (town_id, resource)
    );
    grant select on public.town_resource_balances to authenticated;
    create table public.town_accounts (
      town_id uuid not null,
      account_code text not null,
      owner_kind text not null,
      owner_key text not null,
      currency_code text not null,
      primary key (town_id, account_code)
    );
    -- Same unnamed checks as 20261208063000_market_purchase_ledger.sql, so
    -- PostgreSQL assigns the same constraint names production has
    -- (town_ledger_transactions_check for the version order, _check1 for the shape).
    create table public.town_ledger_transactions (
      town_id uuid not null,
      transaction_id uuid not null default gen_random_uuid(),
      operation_id uuid not null,
      actor_id uuid,
      kind text not null check (kind in ('market_purchase', 'checkpoint_restore_adjustment')),
      product_code text,
      resource text check (resource in ('hay', 'water', 'veg')),
      quantity numeric check (quantity > 0 and quantity < 'Infinity'::numeric),
      amount numeric check (amount > 0 and amount < 'Infinity'::numeric),
      ruleset_version integer not null check (ruleset_version > 0),
      expected_version integer not null check (expected_version > 0),
      result_version integer not null check (result_version > expected_version),
      simulation_time numeric check (simulation_time >= 0 and simulation_time < 1000000000000000),
      occurred_at timestamptz not null default clock_timestamp(),
      recorded_at timestamptz not null default clock_timestamp(),
      receipt jsonb not null check (jsonb_typeof(receipt) = 'object'),
      primary key (town_id, transaction_id),
      unique (town_id, operation_id),
      check (
        (kind = 'market_purchase' and product_code is not null and resource is not null
          and quantity is not null and amount is not null and actor_id is not null)
        or
        (kind = 'checkpoint_restore_adjustment' and product_code is null
          and resource is null and quantity is null and amount is null)
      )
    );
    create table public.town_ledger_entries (
      town_id uuid not null,
      transaction_id uuid not null,
      line_number smallint not null check (line_number > 0),
      account_code text not null check (account_code in ('town_wallet', 'market_supplier', 'checkpoint_restore_adjustment')),
      amount numeric not null check (amount <> 0 and amount > '-Infinity'::numeric and amount < 'Infinity'::numeric),
      created_at timestamptz default clock_timestamp(),
      primary key (town_id, transaction_id, line_number),
      foreign key (town_id, transaction_id)
        references public.town_ledger_transactions(town_id, transaction_id) on delete cascade
    );
    create table pigcity_private.economy_account_definitions (
      account_code text primary key,
      owner_kind text not null,
      currency_code text not null,
      active boolean not null,
      description text not null
    );
    create function public.save_town(
      p_town_id uuid, p_expected_version integer, p_state jsonb,
      p_name text, p_pig_count integer, p_building_count integer,
      p_coins integer, p_device text, p_reason public.save_reason
    ) returns integer language plpgsql as $$
    begin
      update public.towns set state=p_state, version=version+1,
        pig_count=p_pig_count, building_count=p_building_count,
        coins=p_coins, device=p_device, updated_at=clock_timestamp()
      where id=p_town_id and version=p_expected_version;
      if not found then raise exception 'conflict'; end if;
      update public.town_resource_balances set quantity=p_coins
      where town_id=p_town_id and resource='coins';
      return (select version from public.towns where id=p_town_id);
    end $$;
    grant select on public.towns to authenticated;
    alter table public.towns enable row level security;
    create policy towns_owner_read on public.towns for select to authenticated
      using (player_id = (select auth.uid()));
  `);

  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220060000_town_households.sql'), 'utf8');
  await db.exec('begin;\n' + migration + '\ncommit;');
  const authority = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220061400_household_authority.sql'), 'utf8');
  await db.exec('begin;\n' + authority + '\ncommit;');
  const constraintNames = async () => (await db.query(
    "select conname from pg_constraint where conrelid='public.town_ledger_transactions'::regclass and contype='c' order by 1",
  )).rows.map(r => r.conname);
  // Reproduces the production drift: the household migration removed the
  // version-order check and left the auto-named shape check in place.
  assert.ok((await constraintNames()).includes('town_ledger_transactions_check1'));
  assert.ok(!(await constraintNames()).includes('town_ledger_transactions_check'));
  const store = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220062000_store_inventory.sql'), 'utf8');
  await db.exec('begin;\n' + store + '\ncommit;');
  const repairs = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220070000_household_store_write_repairs.sql'), 'utf8');
  await db.exec('begin;\n' + repairs + '\ncommit;');
  const consistency = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261220081200_household_assessment_consistency.sql'), 'utf8');
  await db.exec('begin;\n' + consistency + '\ncommit;');
  const repairedNames = await constraintNames();
  assert.ok(!repairedNames.includes('town_ledger_transactions_check1'));
  assert.ok(!repairedNames.includes('town_ledger_transactions_household_check'));
  assert.ok(repairedNames.includes('town_ledger_transactions_shape_check'));
  assert.ok(repairedNames.includes('town_ledger_transactions_version_order_check'));
  assert.deepEqual(
    (await db.query(`select pigcity_private.jsonb_set_path('{"a":{"keep":1}}'::jsonb, '{a,b,c}', '5'::jsonb) as v`)).rows[0].v,
    { a: { keep: 1, b: { c: 5 } } },
  );
  assert.deepEqual(
    (await db.query(`select pigcity_private.jsonb_set_path('{"list":[{"x":1}]}'::jsonb, '{list,0,y}', '2'::jsonb) as v`)).rows[0].v,
    { list: [{ x: 1, y: 2 }] },
  );
  await assert.rejects(
    db.query(`select pigcity_private.jsonb_set_path('{"a":3}'::jsonb, '{a,b}', '1'::jsonb)`),
    /invalid_save/,
  );

  const alice = '10000000-0000-4000-8000-000000000001';
  const townId = '20000000-0000-4000-8000-000000000001';
  const pigId = '30000000-0000-4000-8000-000000000001';
  const propertyId = '40000000-0000-4000-8000-000000000001';
  const choreId = '50000000-0000-4000-8000-000000000001';
  const assessmentId = '60000000-0000-4000-8000-000000000001';
  const secondAssessment = '60000000-0000-4000-8000-000000000002';
  await db.query('insert into public.players (id) values ($1)', [alice]);
  await db.query('insert into auth.users (id) values ($1)', [alice]);
  const state = {
    coins: 20,
    pigs: [{ id: 1, trackingId: pigId, name: 'Mochi', joy: 70 }],
    buildings: [{ trackingId: propertyId, type: 'hutch', x: 1, y: 1, lvl: 1 }],
    households: {
      assignments: [{ pigTrackingId: pigId, propertyTrackingId: propertyId, role: 'resident' }],
      upkeep: [{ propertyTrackingId: propertyId, cleanliness: 82, maintenance: 91, taxOwedCoins: 11, taxPaidThroughDay: 2 }],
      chores: [{ choreId, pigTrackingId: pigId, propertyTrackingId: propertyId, choreKey: 'sweep', gameDay: 3, completed: false, completedAt: null }],
      taxes: [{ assessmentId, propertyTrackingId: propertyId, gameDay: 3, amountCoins: 3, status: 'owed', paidAt: null },
        { assessmentId: secondAssessment, propertyTrackingId: propertyId, gameDay: 4, amountCoins: 5, status: 'owed', paidAt: null }],
    },
  };
  await db.query('insert into public.towns (id, player_id, state, coins) values ($1, $2, $3::jsonb, 20)', [townId, alice, JSON.stringify(state)]);
  await db.query("insert into public.town_resource_balances (town_id, resource, quantity) values ($1, 'coins', 20)", [townId]);
  await db.query("insert into public.town_accounts (town_id, account_code, owner_kind, owner_key, currency_code) values ($1::uuid, 'town_wallet', 'town', $1::text, 'coin'), ($1::uuid, 'property_tax_revenue', 'system', 'property_tax_revenue', 'coin')", [townId]);

  await db.exec("select set_config('request.jwt.claim.sub', '" + alice + "', false)");
  await db.exec('set role authenticated');
  const assignmentRows = (await db.query('select * from public.town_household_assignments')).rows;
  const upkeepRows = (await db.query('select * from public.town_household_upkeep')).rows;
  const choreRows = (await db.query('select * from public.town_household_chores')).rows;
  const taxRows = (await db.query('select * from public.town_property_tax_assessments')).rows;
  assert.equal(assignmentRows.length, 1);
  assert.equal(Number(upkeepRows[0].cleanliness), 82);
  assert.equal(choreRows[0].chore_key, 'sweep');
  assert.equal(taxRows.length, 2);
  assert.equal(Number(taxRows.find(t => t.assessment_id === assessmentId).amount_coins), 3);

  const assignmentOperation = '70000000-0000-4000-8000-000000000001';
  const assignmentReceipt = (await db.query(
    'select public.assign_town_household($1,$2,$3,$4,$5,$6) as receipt',
    [townId, 1, assignmentOperation, pigId, propertyId, 'owner'],
  )).rows[0].receipt;
  assert.equal(assignmentReceipt.replayed, false);
  assert.equal(assignmentReceipt.home_id, propertyId);
  assert.equal(assignmentReceipt.assignment.role, 'owner');
  assert.equal(assignmentReceipt.household_upkeep.propertyTrackingId, propertyId);
  assert.equal((await db.query('select state from public.towns where id=$1', [townId])).rows[0].state.pigs[0].homeId, propertyId);
  const assignmentReplay = (await db.query(
    'select public.assign_town_household($1,$2,$3,$4,$5,$6) as receipt',
    [townId, 1, assignmentOperation, pigId, propertyId, 'owner'],
  )).rows[0].receipt;
  assert.equal(assignmentReplay.replayed, true);
  await assert.rejects(db.query('select public.assign_town_household($1,$2,$3,$4,$5,$6)', [townId, 1, assignmentOperation, pigId, propertyId, 'resident']), /idempotency_conflict/);
  assert.equal((await db.query("select count(*)::int as count from public.town_household_operations where town_id=$1",[townId])).rows[0].count, 1);

  const choreOperation = '71000000-0000-4000-8000-000000000001';
  const choreReceipt = (await db.query(
    'select public.complete_town_household_chore($1,$2,$3,$4,$5,$6,$7,$8,$9) as receipt',
    [townId, 2, choreOperation, choreId, pigId, propertyId, 'sweep', 3, '2026-12-20T00:00:00Z'],
  )).rows[0].receipt;
  assert.equal(choreReceipt.replayed, false);
  assert.equal(choreReceipt.chore.completed, true);
  assert.equal(choreReceipt.household_upkeep.cleanliness, 100);
  assert.equal(choreReceipt.pig_joy_after, 76);
  assert.equal((await db.query('select state from public.towns where id=$1', [townId])).rows[0].state.pigs[0].joy, 76);
  const choreReplay = (await db.query(
    'select public.complete_town_household_chore($1,$2,$3,$4,$5,$6,$7,$8,$9) as receipt',
    [townId, 2, choreOperation, choreId, pigId, propertyId, 'sweep', 3, '2026-12-20T00:00:00Z'],
  )).rows[0].receipt;
  assert.equal(choreReplay.replayed, true);
  await assert.rejects(db.query('select public.complete_town_household_chore($1,$2,$3,$4,$5,$6,$7,$8,$9)', [townId, 2, choreOperation, choreId, pigId, propertyId, 'make-bed', 3, '2026-12-20T00:00:00Z']), /idempotency_conflict/);
  await assert.rejects(db.query('select public.complete_town_household_chore($1,$2,$3,$4,$5,$6,$7,$8,$9)', [townId, 3, '71000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000003', pigId, propertyId, 'sweep', 3, '2026-12-20T00:00:00Z']), /already exists/);
  const completed = (await db.query("select completed from public.town_household_chores where town_id=$1 and chore_id=$2",[townId,choreId])).rows[0].completed;
  assert.equal(completed, true);

  const taxOperation = '72000000-0000-4000-8000-000000000001';
  const taxReceipt = (await db.query(
    'select public.pay_town_property_tax($1,$2,$3,$4,$5,$6,$7) as receipt',
    [townId, 3, taxOperation, assessmentId, propertyId, 3, 240],
  )).rows[0].receipt;
  assert.equal(taxReceipt.replayed, false);
  const taxReplay = (await db.query(
    'select public.pay_town_property_tax($1,$2,$3,$4,$5,$6,$7) as receipt',
    [townId, 3, taxOperation, assessmentId, propertyId, 3, 240],
  )).rows[0].receipt;
  assert.equal(taxReplay.replayed, true);
  assert.equal(Number(taxReceipt.amount), 3);
  assert.equal(taxReceipt.coins_after, 17);
  assert.equal(taxReceipt.assessment.status, 'paid');
  assert.equal(taxReceipt.household_upkeep.taxOwedCoins, 5);
  await assert.rejects(db.query('select public.pay_town_property_tax($1,$2,$3,$4,$5,$6,$7)', [townId, 3, taxOperation, secondAssessment, propertyId, 4, 240]), /idempotency_conflict/);
  const savedTaxState = (await db.query('select state from public.towns where id=$1', [townId])).rows[0].state;
  assert.equal(savedTaxState.households.taxes.find(t => t.assessmentId === secondAssessment).status, 'owed');
  assert.equal(savedTaxState.households.upkeep[0].taxOwedCoins, 5);
  assert.equal((await db.query("select status from public.town_property_tax_assessments where town_id=$1 and assessment_id=$2",[townId,assessmentId])).rows[0].status, 'paid');
  assert.equal(Number((await db.query("select quantity from public.town_resource_balances where town_id=$1 and resource='coins'",[townId])).rows[0].quantity), 17);
  await db.exec('reset role');
  const taxLines = (await db.query(
    "select account_code, amount from public.town_ledger_entries where town_id=$1 order by line_number", [townId],
  )).rows.map(r => [r.account_code, Number(r.amount)]);
  assert.deepEqual(taxLines, [['town_wallet', -3], ['property_tax_revenue', 3]]);
  await db.exec('set role authenticated');
  const secondReceipt = (await db.query('select public.pay_town_property_tax($1,$2,$3,$4,$5,$6,$7) receipt', [townId, 4, '72000000-0000-4000-8000-000000000002', secondAssessment, propertyId, 4, 480])).rows[0].receipt;
  assert.equal(secondReceipt.coins_after, 12);
  assert.equal(secondReceipt.household_upkeep.taxOwedCoins, 0);

  // A checkpoint saved before the household and store releases: no
  // "households" or "storeV1" objects. Writes must land in the checkpoint so
  // the next projection keeps them.
  await db.exec('reset role');
  const legacyTown = '20000000-0000-4000-8000-000000000002';
  const legacyPig = '30000000-0000-4000-8000-000000000002';
  const legacyHome = '40000000-0000-4000-8000-000000000002';
  const legacyBakery = '40000000-0000-4000-8000-000000000003';
  const legacyState = {
    coins: 50,
    pigs: [{ id: 7, trackingId: legacyPig, name: 'Biscuit' }],
    buildings: [
      { trackingId: legacyHome, type: 'hutch', x: 2, y: 2, lvl: 1 },
      { trackingId: legacyBakery, type: 'mochibakery', x: 4, y: 2 },
    ],
    pigLife: { residents: { 7: { coins: 10 } } },
  };
  await db.query('insert into public.towns (id, player_id, state, coins) values ($1, $2, $3::jsonb, 50)', [legacyTown, alice, JSON.stringify(legacyState)]);
  await db.query("insert into public.town_resource_balances (town_id, resource, quantity) values ($1, 'coins', 50)", [legacyTown]);
  await db.query("insert into public.town_accounts (town_id, account_code, owner_kind, owner_key, currency_code) values ($1::uuid, 'town_wallet', 'town', $1::text, 'coin'), ($1::uuid, 'property_tax_revenue', 'system', 'property_tax_revenue', 'coin')", [legacyTown]);
  await db.exec('set role authenticated');

  const legacyAssign = (await db.query(
    'select public.assign_town_household($1,$2,$3,$4,$5,$6) as receipt',
    [legacyTown, 1, '73000000-0000-4000-8000-000000000001', legacyPig, legacyHome, 'resident'],
  )).rows[0].receipt;
  assert.equal(legacyAssign.result_version, 2);
  const legacySaved = (await db.query('select state from public.towns where id=$1', [legacyTown])).rows[0].state;
  assert.deepEqual(legacySaved.households.assignments, [{ pigTrackingId: legacyPig, propertyTrackingId: legacyHome, role: 'resident' }]);
  assert.equal(legacySaved.pigLife.residents['7'].coins, 10, 'unrelated checkpoint data is preserved');

  // The next ordinary client save sends the checkpoint back unchanged; the
  // projection must keep the assignment instead of deleting it. (The fixture
  // save_town has no towns grant for authenticated, so run it as the owner role.)
  await db.exec('reset role');
  await db.query(
    'select public.save_town($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9)',
    [legacyTown, 2, JSON.stringify(legacySaved), 'Pig City', 1, 2, 50, 'desktop', 'autosave'],
  );
  await db.exec('set role authenticated');
  assert.equal((await db.query('select count(*)::int as n from public.town_household_assignments where town_id=$1', [legacyTown])).rows[0].n, 1);

  const legacyChore = '50000000-0000-4000-8000-000000000002';
  const legacyChoreReceipt = (await db.query(
    'select public.complete_town_household_chore($1,$2,$3,$4,$5,$6,$7,$8,$9) as receipt',
    [legacyTown, 3, '73000000-0000-4000-8000-000000000002', legacyChore, legacyPig, legacyHome, 'dust', 1, '2026-12-20T00:00:00Z'],
  )).rows[0].receipt;
  assert.equal(legacyChoreReceipt.replayed, false);
  const afterChore = (await db.query('select state from public.towns where id=$1', [legacyTown])).rows[0].state;
  assert.equal(afterChore.households.chores.length, 1);
  assert.equal(afterChore.households.assignments.length, 1);

  // Store purchase on a town with no storeV1 object: stock, bag and the
  // resident wallet must all reach the checkpoint, and the ledger must accept it.
  const storeOperation = '74000000-0000-4000-8000-000000000001';
  const storeReceipt = (await db.query(
    'select public.purchase_town_store_product($1,$2,$3,$4,$5,$6,$7) as receipt',
    [legacyTown, 4, storeOperation, legacyPig, legacyBakery, 'berry_bun', 50],
  )).rows[0].receipt;
  assert.equal(storeReceipt.replayed, false);
  assert.equal(storeReceipt.shop_stock_after, 5);
  const afterStore = (await db.query('select state from public.towns where id=$1', [legacyTown])).rows[0].state;
  assert.equal(afterStore.storeV1.shops[legacyBakery].berry_bun, 5);
  assert.equal(afterStore.storeV1.pigs[legacyPig].berry_bun, 1);
  assert.equal(afterStore.pigLife.residents['7'].coins, 6);
  assert.equal(afterStore.households.assignments.length, 1);
  const storeReplay = (await db.query(
    'select public.purchase_town_store_product($1,$2,$3,$4,$5,$6,$7) as receipt',
    [legacyTown, 4, storeOperation, legacyPig, legacyBakery, 'berry_bun', 50],
  )).rows[0].receipt;
  assert.equal(storeReplay.replayed, true);
  await db.exec('reset role');
  const storeLedger = (await db.query(
    "select count(*)::int as n, sum(e.amount)::numeric as total from public.town_ledger_transactions t join public.town_ledger_entries e using (town_id, transaction_id) where t.town_id=$1 and t.kind='store_purchase'",
    [legacyTown],
  )).rows[0];
  assert.equal(storeLedger.n, 2);
  assert.equal(Number(storeLedger.total), 0);

  await assert.rejects(
    db.query(
      "insert into public.town_ledger_transactions (town_id, operation_id, actor_id, kind, amount, ruleset_version, expected_version, result_version, receipt) values ($1, gen_random_uuid(), $2, 'property_tax_payment', 1, 1, 5, 5, '{}')",
      [legacyTown, alice],
    ),
    /version_order_check/,
  );
  await assert.rejects(
    db.query(
      "insert into public.town_ledger_transactions (town_id, operation_id, actor_id, kind, amount, ruleset_version, expected_version, result_version, receipt) values ($1, gen_random_uuid(), $2, 'store_purchase', null, 1, 5, 6, '{}')",
      [legacyTown, alice],
    ),
    /shape_check/,
  );
  const shareId = '80000000-0000-4000-8000-000000000001';
  const shareState = { pigLife: { residents: { 1: { coins: 9 } }, wallets: { private: { operations: [{ amount: 9 }] } } }, storeV1: { private: true } };
  await db.query('insert into public.city_shares(id,name,state) values($1,$2,$3)', [shareId, 'Old Share', JSON.stringify(shareState)]);
  await db.exec('set role anon');
  assert.deepEqual((await db.query('select public.get_shared_city($1) snapshot', [shareId])).rows[0].snapshot.state, { pigLife: { residents: { 1: { coins: 9 } } } });
  await db.exec('reset role');
  assert.deepEqual((await db.query('select state from public.city_shares where id=$1', [shareId])).rows[0].state, shareState);
  await db.exec("select set_config('request.jwt.claim.sub', '" + '70000000-0000-4000-8000-000000000001' + "', false)");
  await db.exec('set role authenticated');
  assert.equal((await db.query('select * from public.town_household_assignments')).rows.length, 0);
  console.log('household SQL: projection, grants and owner RLS passed');
  await db.close();
}

main().catch(error => { console.error(error); process.exit(1); });

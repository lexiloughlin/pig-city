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
    create table public.town_ledger_transactions (
      town_id uuid not null,
      transaction_id uuid not null,
      operation_id uuid not null,
      actor_id uuid,
      kind text not null,
      product_code text,
      resource text,
      quantity numeric,
      amount numeric,
      ruleset_version integer not null,
      expected_version integer not null,
      result_version integer not null,
      simulation_time numeric,
      occurred_at timestamptz,
      recorded_at timestamptz,
      receipt jsonb,
      primary key (town_id, transaction_id),
      unique (town_id, operation_id)
    );
    create table public.town_ledger_entries (
      town_id uuid not null,
      transaction_id uuid not null,
      line_number smallint not null,
      account_code text not null,
      amount numeric not null,
      created_at timestamptz default clock_timestamp(),
      primary key (town_id, transaction_id, line_number)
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

  const alice = '10000000-0000-4000-8000-000000000001';
  const townId = '20000000-0000-4000-8000-000000000001';
  const pigId = '30000000-0000-4000-8000-000000000001';
  const propertyId = '40000000-0000-4000-8000-000000000001';
  const choreId = '50000000-0000-4000-8000-000000000001';
  const assessmentId = '60000000-0000-4000-8000-000000000001';
  await db.query('insert into public.players (id) values ($1)', [alice]);
  await db.query('insert into auth.users (id) values ($1)', [alice]);
  const state = {
    coins: 20,
    pigs: [{ id: 1, trackingId: pigId, name: 'Mochi' }],
    buildings: [{ trackingId: propertyId, type: 'hutch', x: 1, y: 1, lvl: 1 }],
    households: {
      assignments: [{ pigTrackingId: pigId, propertyTrackingId: propertyId, role: 'resident' }],
      upkeep: [{ propertyTrackingId: propertyId, cleanliness: 82, maintenance: 91, taxOwedCoins: 3, taxPaidThroughDay: 2 }],
      chores: [{ choreId, pigTrackingId: pigId, propertyTrackingId: propertyId, choreKey: 'sweep', gameDay: 3, completed: false, completedAt: null }],
      taxes: [{ assessmentId, propertyTrackingId: propertyId, gameDay: 3, amountCoins: 3, status: 'owed', paidAt: null }],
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
  assert.equal(Number(taxRows[0].amount_coins), 3);

  const assignmentOperation = '70000000-0000-4000-8000-000000000001';
  const assignmentReceipt = (await db.query(
    'select public.assign_town_household($1,$2,$3,$4,$5,$6) as receipt',
    [townId, 1, assignmentOperation, pigId, propertyId, 'owner'],
  )).rows[0].receipt;
  assert.equal(assignmentReceipt.replayed, false);
  const assignmentReplay = (await db.query(
    'select public.assign_town_household($1,$2,$3,$4,$5,$6) as receipt',
    [townId, 1, assignmentOperation, pigId, propertyId, 'owner'],
  )).rows[0].receipt;
  assert.equal(assignmentReplay.replayed, true);
  assert.equal((await db.query("select count(*)::int as count from public.town_household_operations where town_id=$1",[townId])).rows[0].count, 1);

  const choreOperation = '71000000-0000-4000-8000-000000000001';
  const choreReceipt = (await db.query(
    'select public.complete_town_household_chore($1,$2,$3,$4,$5,$6,$7,$8,$9) as receipt',
    [townId, 2, choreOperation, choreId, pigId, propertyId, 'sweep', 3, '2026-12-20T00:00:00Z'],
  )).rows[0].receipt;
  assert.equal(choreReceipt.replayed, false);
  const choreReplay = (await db.query(
    'select public.complete_town_household_chore($1,$2,$3,$4,$5,$6,$7,$8,$9) as receipt',
    [townId, 2, choreOperation, choreId, pigId, propertyId, 'sweep', 3, '2026-12-20T00:00:00Z'],
  )).rows[0].receipt;
  assert.equal(choreReplay.replayed, true);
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
  assert.equal((await db.query("select status from public.town_property_tax_assessments where town_id=$1 and assessment_id=$2",[townId,assessmentId])).rows[0].status, 'paid');
  assert.equal(Number((await db.query("select quantity from public.town_resource_balances where town_id=$1 and resource='coins'",[townId])).rows[0].quantity), 17);

  await db.exec('reset role');
  await db.exec("select set_config('request.jwt.claim.sub', '" + '70000000-0000-4000-8000-000000000001' + "', false)");
  await db.exec('set role authenticated');
  assert.equal((await db.query('select * from public.town_household_assignments')).rows.length, 0);
  console.log('household SQL: projection, grants and owner RLS passed');
  await db.close();
}

main().catch(error => { console.error(error); process.exit(1); });

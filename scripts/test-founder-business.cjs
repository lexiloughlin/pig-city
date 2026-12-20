'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const F = require('../assets/js/founder-business');
const Mill = require('../assets/js/hay-mill');
const Bakery = require('../assets/js/business-economy');
const Post = require('../assets/js/pig-post');
const Supply = require('../assets/js/supply-logistics');

const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const townId = '20000000-0000-4000-8000-000000000001';
const pigId = '30000000-0000-4000-8000-000000000001';
const buildingId = '40000000-0000-4000-8000-000000000001';
const assignmentId = '50000000-0000-4000-8000-000000000001';
function fixture() {
  const pig = { id: 7, name: 'Lexi', mainPig: 'device-founder', preset_code: F.PRESET, trackingId: pigId, age: 100, food: 80, water: 80, joy: 90, health: 100 };
  const building = { type: 'hay', x: 4, y: 4, trackingId: buildingId, lvl: 1 };
  return { schema: 8, pigs: [pig], buildings: [building], city: [], park: { rides: [] }, coins: 50, hay: 10, water: 10, veg: 10, clock: 0, time: 0 };
}
function assign(town) {
  return F.assign(town, town.buildings[0], town.pigs[0], 1, 4, () => assignmentId, () => '2026-12-20T05:00:00.000Z');
}
async function main() {
  const town = fixture(), building = town.buildings[0], pig = town.pigs[0];
  assert.equal(F.rate(town, building), 1);
  assert.equal(F.assign(town, { ...building }, pig, 1, 0), null, 'building must belong to this town');
  assert.ok(assign(town));
  assert.equal(F.rate(town, building), 1.1);
  assert.equal(assign(town), null, 'cannot stack management');
  assert.equal(F.metadata(town, building).founder_assignment_id, assignmentId);
  const restored = JSON.parse(JSON.stringify(town));
  assert.deepEqual(restored.buildings[0].founderManager, building.founderManager);
  assert.equal(F.rate(restored, restored.buildings[0]), 1.1);
  restored.pigs[0].preset_code = null;
  assert.equal(F.rate(restored, restored.buildings[0]), 1, 'name alone cannot grant business genius');
  assert.ok(F.release(restored, restored.buildings[0]));
  assert.equal(F.rate(restored, restored.buildings[0]), 1);
  assert.equal(F.release(restored, restored.buildings[0]), null);
  assert.equal(F.metadata(town, building, 2).founder_units, 2);
  assert.equal(town.coins, 50);
  assert.equal(town.hay, 10);

  const mill = { type: 'haymill' }, millState = Mill.state(mill, true);
  millState.raw = 4;
  const batch = Mill.startBatches(mill, 0, 1, F.RATE)[0];
  assert.equal(batch.ready_at, Mill.LEVELS[1].duration / F.RATE);
  assert.equal(millState.raw, 0);
  assert.equal(Mill.finishBatches(mill, batch.ready_at - .01, 1).length, 0);
  assert.equal(Mill.finishBatches(mill, batch.ready_at, 1)[0].bales, 2);
  const bakery = { type: 'mochibakery' }, bakeryState = Bakery.state(bakery, true);
  Object.assign(bakeryState.stock, Bakery.recipe.inputs);
  const baking = Bakery.start(bakery, 0, F.RATE);
  assert.equal(baking.readyAt, Bakery.recipe.duration / F.RATE);
  assert.equal(Bakery.complete(bakery, baking.readyAt).quantity, 3);
  assert.equal(bakeryState.stock.hay, 0);
  const mailTown = { coins: 10 }, office = { type: 'post', trackingId: buildingId };
  Post.state(mailTown, true); Post.office(office, true);
  Post.advance(mailTown, [office], 10, 10, () => true, () => ({ sorter: 1 }), () => F.RATE);
  assert.ok(Math.abs(office.post.sortBudget - 1.1) < 1e-9);
  const supplier = { type: 'hay', x: 1, y: 1, trackingId: buildingId }, destination = { type: 'mochibakery', x: 3, y: 1, trackingId: assignmentId };
  const shipmentTown = { hay: 10 };
  const shipment = Supply.dispatch(shipmentTown, supplier, destination, 'hay', 2, [['home',1,0],['home',2,0]], 0, 0, 10, null, null, F.RATE);
  assert.equal(shipment.readyAt, 4 / F.RATE);
  assert.equal(shipmentTown.hay, 8);

  const db = await PGlite.create();
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      grant usage on schema auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
      alter default privileges in schema public grant usage,select on sequences to anon,authenticated,service_role;
      alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;`);
    const dir = path.join(__dirname, '../supabase/migrations');
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
      if (file.endsWith('_lexi_founder_home.sql')) break;
      await db.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
    }
    const types = await rows("select building_type,productivity_mode from public.founder_business_eligible_types where preset_code='lexi_founder_v1' order by building_type");
    assert.deepEqual(Object.fromEntries(types.map(r => [r.building_type,r.productivity_mode])), F.rules);
    await rows('insert into auth.users(id,email) values($1,$2),($3,$4)', [owner,'founder@example.invalid',other,'other@example.invalid']);
    await rows('insert into public.towns(id,player_id,name,state,version,pig_count,building_count,coins) values($1,$2,$3,$4,1,1,1,50)', [townId,owner,'Founder probe',JSON.stringify(town)]);
    const checkpointCount = (await rows('select count(*) as n from public.town_versions'))[0].n;
    await rows("select set_config('request.jwt.claim.sub',$1,false)", [owner]);
    await db.exec('set role authenticated');
    const report = await rows('select building_tracking_id,manager_tracking_id,assignment_id,bonus_basis_points,identity_verification from public.town_founder_managed_businesses');
    assert.deepEqual(report,[{building_tracking_id:buildingId,manager_tracking_id:pigId,assignment_id:assignmentId,bonus_basis_points:1000,identity_verification:'checkpoint_reported'}]);
    const meta = F.metadata(town,building,1);
    const event = {id:'60000000-0000-4000-8000-000000000001',town_id:'20000000-0000-4000-8000-000000000003',kind:'founder_productivity',entity_id:pigId,game_day:1,game_time:5,occurred_at:'2026-12-20T05:00:10.000Z',data:{...meta,building_id:buildingId,product:'hay'}};
    await rows('select public.ingest_gameplay($1,$2,$3)',[event.town_id,JSON.stringify([event]),owner]);
    await rows('select public.ingest_gameplay($1,$2,$3)',[event.town_id,JSON.stringify([event]),owner]);
    const history = await rows('select assignment_id,bonus_basis_points,observed_units from public.gameplay_founder_management_history');
    assert.equal(history.length,1); assert.equal(history[0].assignment_id,assignmentId); assert.equal(Number(history[0].observed_units),1);
    const malformed = { ...event, id: '60000000-0000-4000-8000-000000000002',data:{...event.data,founder_units:'invalid'} };
    await rows('select public.ingest_gameplay($1,$2,$3)',[event.town_id,JSON.stringify([malformed]),owner]);
    assert.equal((await rows('select observed_units from public.gameplay_founder_management_history where event_id=$1',[malformed.id]))[0].observed_units,null);
    await assert.rejects(rows("insert into public.founder_business_eligible_types(preset_code,building_type,productivity_mode) values('lexi_founder_v1','fake','work')"));
    await db.exec('reset role'); await rows("select set_config('request.jwt.claim.sub',$1,false)",[other]); await db.exec('set role authenticated');
    assert.deepEqual(await rows('select * from public.town_founder_managed_businesses'),[]);
    assert.deepEqual(await rows('select * from public.gameplay_founder_management_history'),[]);
    await db.exec('reset role; set role anon');
    await assert.rejects(rows('select * from public.town_founder_managed_businesses'));
    await assert.rejects(rows('select * from public.gameplay_founder_management_history'));
    await db.exec('reset role');
    assert.equal((await rows('select count(*) as n from public.town_versions'))[0].n,checkpointCount);
    console.log('PASS Founder Business Genius: rate, stable assignment, preservation, owner views, retries, no unrelated account access');
  } finally { await db.close(); }
}
main().catch(e => { console.error(e); process.exitCode=1; });

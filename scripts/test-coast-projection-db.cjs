'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');

async function main() {
  const db = await PGlite.create();
  const run = async (sql, params) => (await db.query(sql, params)).rows;
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      grant usage on schema auth to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
      alter default privileges in schema public grant usage,select on sequences to anon,authenticated,service_role;
      alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;`);
    const dir = path.join(__dirname,'../supabase/migrations');
    const files = fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort();
    const migration = files.find(f=>f.endsWith('_coast_projection_consistency.sql'));
    assert.ok(migration);
    const apply=f=>db.exec('begin;\n'+fs.readFileSync(path.join(dir,f),'utf8')+'\ncommit;');
    for (const file of files.filter(f=>f<migration)) await apply(file);
    const owner='10000000-0000-4000-8000-000000000001',town='20000000-0000-4000-8000-000000000001';
    const tracked='30000000-0000-4000-8000-000000000001',legacyMarina='40000000-0000-4000-8000-000000000001';
    const telemetry='50000000-0000-4000-8000-000000000001',eventId='60000000-0000-4000-8000-000000000001';
    const state={schema:8,coins:20,pigs:[],buildings:[{type:'marina',trackingId:legacyMarina,x:1,y:1}],city:[],tracking:{town_id:telemetry},
      islands:{home:[{id:1,kind:'coast',x:0,y:0,w:12,h:12,name:'Legacy Coast'},
        {id:2,kind:'coast',x:20,y:0,w:12,h:12,trackingId:tracked,name:'Tracked Coast'}],city:[]}};
    await run('insert into auth.users(id,email) values($1,$2)',[owner,'old-coast@example.invalid']);
    await run('insert into public.towns(id,player_id,state,coins,building_count) values($1,$2,$3,20,1)',[town,owner,JSON.stringify(state)]);
    await run("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
    await db.exec('set role authenticated');
    const payment={id:eventId,town_id:telemetry,kind:'customer_payment',game_day:1,game_time:1,occurred_at:'2026-12-20T05:00:00Z',data:{building_id:legacyMarina,amount:4}};
    await assert.rejects(run('select public.ingest_gameplay($1,$2,$3)',[telemetry,JSON.stringify([payment]),owner]),/null value.*location_tracking_id/i);
    const malformed=structuredClone(state);malformed.islands.home.push({kind:'coast',id:3,x:1e100,y:0,w:12,h:12});
    await assert.rejects(run('select public.save_town($1,1,$2::jsonb)',[town,JSON.stringify(malformed)]),/out of range/i);
    const observation={...payment,id:'60000000-0000-4000-8000-000000000002',kind:'tourism_visit',data:{location_id:tracked,amount:4}};
    await run('select public.ingest_gameplay($1,$2,$3)',[telemetry,JSON.stringify([observation]),owner]);
    await db.exec('reset role');
    const before={town:await run('select * from public.towns where id=$1',[town]),versions:await run('select * from public.town_versions where town_id=$1',[town]),
      history:await run('select * from public.town_location_tourism_events where town_id=$1',[town]),locations:await run('select * from public.town_locations where town_id=$1',[town])};
    assert.equal(before.history.length,1);
    await apply(migration);
    assert.deepEqual(await run('select * from public.towns where id=$1',[town]),before.town);
    assert.deepEqual(await run('select * from public.town_versions where town_id=$1',[town]),before.versions);
    assert.deepEqual(await run('select * from public.town_location_tourism_events where town_id=$1',[town]),before.history);
    assert.deepEqual(await run('select * from public.town_locations where town_id=$1',[town]),before.locations);
    await db.exec('set role authenticated');
    await run('select public.ingest_gameplay($1,$2,$3)',[telemetry,JSON.stringify([payment]),owner]);
    assert.equal((await run('select count(*)::int n from public.gameplay_events where town_id=$1',[telemetry]))[0].n,2);
    assert.equal((await run('select count(*)::int n from public.town_location_tourism_history where tracking_town_id=$1',[telemetry]))[0].n,1);
    await db.exec('reset role');
    const fixture=await db.exec(fs.readFileSync(path.join(__dirname,'test-coast-projection-live.sql'),'utf8'));
    assert.deepEqual(fixture.at(-1).rows.map(r=>[r.verification,Number(r.residual_accounts),Number(r.residual_towns),Number(r.residual_events)]),
      [['PASS rollback-only coast projection and telemetry',0,0,0]]);
    const household=await db.exec(fs.readFileSync(path.join(__dirname,'test-household-consistency-live.sql'),'utf8'));
    assert.deepEqual(household.at(-1).rows.map(r=>[r.verification,Number(r.residual_accounts),Number(r.residual_towns),Number(r.residual_ledger)]),
      [['PASS rollback-only household move, chores and individual assessments',0,0,0]]);
    console.log('PASS coast PostgreSQL: reproduced legacy null-payment and malformed coordinate failures; preserved history, stable duplicate projections, deterministic attribution, pre-save fallback, restore and owner isolation');
  } finally { await db.close(); }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });

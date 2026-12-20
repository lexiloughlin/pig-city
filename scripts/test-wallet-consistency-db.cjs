'use strict';
// Exercise actual registered schema constraints, not a simplified wallet/ledger mock.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');
const G = require('../assets/js/grocery-catalog');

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
    const migration = files.find(f=>f.endsWith('_wallet_and_grocery_consistency.sql'));
    assert.ok(migration);
    const apply = f => db.exec('begin;\n'+fs.readFileSync(path.join(dir,f),'utf8')+'\ncommit;');
    for (const file of files.filter(f=>f<migration)) await apply(file);

    const owner='10000000-0000-4000-8000-000000000001', other='10000000-0000-4000-8000-000000000002';
    const town='20000000-0000-4000-8000-000000000001';
    const pig='30000000-0000-4000-8000-000000000001', secondPig='30000000-0000-4000-8000-000000000002';
    const shop='40000000-0000-4000-8000-000000000001';
    const id = n => `50000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
    const sku='grocery_gala_apples_96c0625f8dd7f180', apple=G.catalog[sku];
    const original={schema:8,coins:100,hay:2,veg:3,water:4,clock:240,time:30,
      pigs:[{id:1,trackingId:pig,name:'Mochi'},{id:2,trackingId:secondPig,name:'Poki'}],buildings:[],
      city:[{type:'misomarket',trackingId:shop,x:1,y:1}],
      pigLife:{residents:{1:{coins:12,meals:25,joy:40,water:25,pendingWalletAward:{id:id(1)}},2:{coins:20}}},
      storeV1:{version:1,shops:{[shop]:{[sku]:apple.stock-1}},pigs:{},moves:[]}};
    const role = async (name, user='') => {await db.exec('reset role'); await run("select set_config('request.jwt.claim.sub',$1,false)",[user]); await db.exec('set role '+name);};
    const get = async () => (await run('select version,state,coins from public.towns where id=$1',[town]))[0];
    const grant = async (version,op,amount,kind='wage',time=30,pigId=pig) => (await run(
      'select public.grant_town_resident_wallet($1,$2,$3,$4,$5,$6,$7) receipt',[town,version,id(op),pigId,amount,kind,time]))[0].receipt;
    const spend = async (version,op,pigId=secondPig,recipient='store_revenue') => (await run(
      'select public.spend_town_resident_wallet($1,$2,$3,$4,$5,$6,$7,$8,$9) receipt',[town,version,id(op),pigId,recipient,'future_merchant_item',2,6,30]))[0].receipt;
    const restock = async (version,op) => (await run('select public.restock_town_grocery_product($1,$2,$3,$4,$5,$6) receipt',
      [town,version,id(op),shop,sku,30]))[0].receipt;
    await run('insert into auth.users(id,email) values($1,$2),($3,$4)',[owner,'wallet-a@example.invalid',other,'wallet-b@example.invalid']);
    await run("insert into pigcity_private.economy_account_definitions(account_code,owner_kind,currency_code,active,description) values('store_revenue','system','coin',true,'Store revenue') on conflict do nothing");
    await run('insert into public.towns(id,player_id,state,coins,pig_count,building_count) values($1,$2,$3,100,2,1)',[town,owner,JSON.stringify(original)]);
    await role('authenticated',owner);
    // Registered historical migrations reproduce the real failures without mutating the town.
    await assert.rejects(grant(1,1,16),/foreign key constraint/i);
    await assert.rejects(spend(1,2),/foreign key constraint/i);
    await assert.rejects(restock(1,3),/town_ledger_transactions_(kind|shape)_check/i);
    assert.deepEqual(await get(),{version:1,state:original,coins:100});
    assert.equal((await run('select count(*)::int n from public.town_ledger_transactions'))[0].n,0);
    await db.exec('reset role');
    await apply(migration);
    await role('authenticated',owner);

    const wage=await grant(1,1,16);
    assert.equal(wage.profile_coins_after,28); assert.equal(wage.town_coins_after,84);
    assert.equal(wage.pay_day,2); assert.equal(wage.today_pay_after,16);
    assert.deepEqual(await grant(1,1,16),{...wage,replayed:true});
    await assert.rejects(grant(1,1,16,'wage',31),/idempotency_conflict/);
    const afterWage=await get();
    assert.equal(afterWage.state.coins,84);
    assert.equal(afterWage.state.pigLife.residents[1].coins,28);
    assert.equal(afterWage.state.pigLife.residents[1].pendingWalletAward,undefined);
    assert.deepEqual(afterWage.state.pigLife.wallets[pig],{openingBalance:12,balance:28,
      operations:[{id:id(1),kind:'wage',amount:16,walletAfter:28}]});
    assert.equal((await run("select quantity::int n from public.town_resource_balances where town_id=$1 and resource='coins'",[town]))[0].n,84);
    await assert.rejects(grant(2,4,75,'reward'),/daily_pay_limit/);
    const reward=await grant(2,5,5,'reward');
    assert.equal(reward.balance_after,33); assert.equal(reward.town_coins_after,84); assert.equal(reward.today_pay_after,21);
    const spent=await spend(3,2);
    assert.equal(spent.balance_after,14);
    assert.deepEqual(await spend(3,2),{...spent,replayed:true});
    await assert.rejects(spend(4,6,secondPig,'coin_issuance'),/invalid_recipient/);
    const stocked=await restock(4,3);
    assert.equal(stocked.town_coins_after,84-apple.unitCost);
    const [kinds]=await run('select array_agg(kind order by result_version) as kinds from public.town_ledger_transactions where town_id=$1',[town]);
    assert.deepEqual(kinds.kinds,['resident_wage','resident_reward','resident_purchase','grocery_restock']);
    assert.deepEqual(await run('select transaction_id from public.town_ledger_entries where town_id=$1 group by transaction_id having sum(amount)<>0 or count(*)<>2',[town]),[]);

    const current=await get();
    const altered=structuredClone(current.state); altered.pigLife.residents[1].coins=34;
    await run('select public.save_town($1,$2,$3::jsonb)',[town,current.version,JSON.stringify(altered)]);
    await assert.rejects(grant(current.version+1,7,1,'reward'),/wallet_conflict/);
    await assert.rejects(spend(current.version+1,8,pig),/wallet_conflict/);
    const restored=(await run('select public.restore_town($1,1,$2) version',[town,current.version+1]))[0].version;
    const restoredState=(await get()).state;
    assert.equal(restoredState.pigLife.residents[1].coins,12); assert.equal(restoredState.pigLife.wallets[pig].balance,12);
    assert.equal(restoredState.pigLife.residents[1].pendingWalletAward,undefined);
    assert.deepEqual(await run('select pig_tracking_id,balance_coins::int balance from public.town_resident_wallets where town_id=$1 order by pig_tracking_id',[town]),[
      {pig_tracking_id:pig,balance:12},{pig_tracking_id:secondPig,balance:20}]);
    const deltas=await run("select receipt->>'pig_tracking_id' pig,(receipt->>'balance_delta')::int delta from public.town_ledger_transactions where town_id=$1 and receipt->>'domain'='resident_wallet' order by pig",[town]);
    assert.deepEqual(deltas,[{pig,delta:-21},{pig:secondPig,delta:6}]);
    assert.deepEqual((await run('select state from public.town_versions where town_id=$1 and version=1',[town]))[0].state,original);
    assert.equal((await get()).version,restored);
    assert.deepEqual(await run('select transaction_id from public.town_ledger_entries where town_id=$1 group by transaction_id having sum(amount)<>0',[town]),[]);
    await run('select public.save_town($1,$2,$3::jsonb,p_coins=>0)',[town,restored,JSON.stringify({...restoredState,coins:0})]);
    await assert.rejects(grant(restored+1,12,1),/insufficient_funds/);
    await role('authenticated',other);
    await assert.rejects(grant(restored,10,1,'reward'),/not_found/);
    await assert.rejects(spend(restored,11),/not_found/);
    await assert.rejects(run('select public.restore_town($1,1,$2)',[town,restored]),/not_found/);
    assert.deepEqual(await run('select * from public.town_resident_wallets'),[]);
    await role('anon');
    await assert.rejects(run('select public.restore_town($1,1,$2)',[town,restored]),/permission denied/);
    await db.exec('reset role');
    const live=await db.exec(fs.readFileSync(path.join(__dirname,'test-wallet-consistency-live.sql'),'utf8'));
    assert.deepEqual(live.at(-1).rows.map(r=>[r.verification,Number(r.residual_accounts),Number(r.residual_towns),Number(r.residual_ledger)]),
      [['PASS rollback-only resident wallet, ledger and restore',0,0,0]]);
    console.log('PASS effective wallet and grocery schema: reproduced prior ledger/FK defects, wage/reward/spend/restock, exact profile mirrors and daily cap, retries, wallet conflicts, explicit restore adjustments and owner isolation');
  } finally { await db.close(); }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });

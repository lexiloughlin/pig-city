'use strict';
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
    const migration = files.find(f=>f.endsWith('_grocery_product_catalog.sql'));
    const consistencyMigration = files.find(f=>f.endsWith('_wallet_and_grocery_consistency.sql'));
    assert.ok(migration);
    assert.ok(consistencyMigration);
    const apply = f => db.exec('begin;\n'+fs.readFileSync(path.join(dir,f),'utf8')+'\ncommit;');
    for (const file of files.filter(f=>f<migration)) await apply(file);

    const owner='10000000-0000-4000-8000-000000000001', town='20000000-0000-4000-8000-000000000001';
    const pig='30000000-0000-4000-8000-000000000001', shop='40000000-0000-4000-8000-000000000001';
    const operation='50000000-0000-4000-8000-000000000001', share='60000000-0000-4000-8000-000000000001';
    const old={schema:8,coins:20,hay:2,veg:3,water:4,pigs:[{id:1,trackingId:pig,name:'Mochi'}],
      buildings:[{type:'mochibakery',trackingId:shop,x:1,y:1}],city:[],pigLife:{residents:{1:{coins:20,meals:25,joy:40,water:25}}}};
    await run('insert into auth.users(id,email) values($1,$2)',[owner,'old-store@example.invalid']);
    await run('insert into public.towns(id,player_id,state,coins,pig_count,building_count) values($1,$2,$3,20,1,1)',[town,owner,JSON.stringify(old)]);
    await run("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
    await db.exec('set role authenticated');
    const previousPurchase=(await run('select public.purchase_town_store_product($1,1,$2,$3,$4,$5,10) receipt',[town,operation,pig,shop,'berry_bun']))[0].receipt;
    assert.equal(previousPurchase.bag_quantity_after,1);
    await db.exec('reset role');
    const legacyTables=['towns','town_versions','town_store_inventory','town_resident_inventory','town_store_operations','town_ledger_transactions','town_ledger_entries'];
    const snapshots={};
    for (const table of legacyTables) snapshots[table]=await run(`select * from public.${table} where ${table==='towns'?'id':'town_id'}=$1`,[town]);
    const storedShare={...old,postV1:{mail:['private']},storeV1:{pigs:{[pig]:{berry_bun:1}},shops:{[shop]:{berry_bun:5}},moves:[{id:operation}]}};
    await run('insert into public.city_shares(id,owner_id,name,state) values($1,$2,$3,$4)',[share,owner,'Private inventory old share',JSON.stringify(storedShare)]);

    await apply(migration);
    // Verify the effective schema, including migrations written after the grocery catalog.
    for (const file of files.filter(f=>f>migration && f<=consistencyMigration)) await apply(file);
    for (const table of legacyTables) assert.deepEqual(await run(`select * from public.${table} where ${table==='towns'?'id':'town_id'}=$1`,[town]),snapshots[table],`${table} pre-existing rows`);
    assert.deepEqual((await run('select state from public.city_shares where id=$1',[share]))[0].state,storedShare);
    const catalog=(await run(`select d.sku,d.definition_version,d.display_name,d.department,d.category,d.unit,d.source_workbook,d.source_sheet,d.source_row,d.icon,d.shop_types,
      d.price_coins,d.unit_cost_coins,d.initial_stock,d.reorder_at,d.meal_boost,d.joy_boost,d.water_boost,
      (c.display_name=d.display_name and c.shop_types=d.shop_types and c.price_coins=d.price_coins and c.initial_stock=d.initial_stock
      and c.meal_boost=d.meal_boost and c.joy_boost=d.joy_boost and c.active) as mirror_matches
      from public.grocery_product_definitions d join pigcity_private.store_product_catalog c using(sku) order by source_row`));
    assert.deepEqual(catalog,Object.entries(G.catalog).sort((a,b)=>a[1].sourceRow-b[1].sourceRow).map(([sku,p])=>({
      sku,definition_version:G.version,display_name:p.name,department:p.department,category:p.category,unit:p.unit,
      source_workbook:G.source.workbook,source_sheet:G.source.sheet,source_row:p.sourceRow,icon:p.ic,shop_types:p.shops,
      price_coins:p.price,unit_cost_coins:p.unitCost,initial_stock:p.stock,reorder_at:p.reorderAt,meal_boost:p.meals,joy_boost:p.joy,water_boost:p.water,mirror_matches:true
    })), 'every workbook row and gameplay rule must match server definitions');
    assert.equal((await run('select count(*)::integer as n from pigcity_private.store_product_catalog'))[0].n,1515);
    await db.exec('set role anon');
    assert.equal((await run('select count(*)::integer as n from public.grocery_product_definitions'))[0].n,1510);
    assert.deepEqual((await run('select public.get_shared_city($1) snapshot',[share]))[0].snapshot.state,old);
    await assert.rejects(run('select * from public.town_store_consumptions'),/permission denied/i);
    await assert.rejects(run('select * from public.town_grocery_restock_operations'),/permission denied/i);
    await assert.rejects(run('delete from public.grocery_product_definitions'),/permission denied/i);
    await db.exec('reset role');
    await db.exec('set role authenticated');
    assert.deepEqual((await run('select public.purchase_town_store_product($1,1,$2,$3,$4,$5,10) receipt',[town,operation,pig,shop,'berry_bun']))[0].receipt,
      {...previousPurchase,replayed:true},'stored legacy receipts remain replayable');
    await db.exec('reset role');
    const fixture=await db.exec(fs.readFileSync(path.join(__dirname,'test-grocery-live.sql'),'utf8'));
    assert.deepEqual(fixture.at(-1).rows.map(r=>[r.verification,Number(r.residual_accounts),Number(r.residual_towns),Number(r.residual_ledger)]),
      [['PASS rollback-only grocery catalog, purchase, consumption and replenishment',0,0,0]]);
    console.log('PASS grocery PostgreSQL: all 1,510 metadata/rules and private mirror, old checkpoints/receipts, private share redaction, city purchase/wallet, consumption, restock ledger, restore, retries and owner isolation');
  } finally { await db.close(); }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite');
const layouts = require('../assets/js/city-layouts.js');

async function main() {
  const db = await PGlite.create();
  const run = async (sql, params) => (await db.query(sql, params)).rows;
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as
        $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      grant usage on schema auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
    const dir = path.join(__dirname, '../supabase/migrations');
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
    const migration = files.find(f => f.endsWith('_city_layout_catalog.sql'));
    assert.ok(migration);
    const apply = file => db.exec('begin;\n' + fs.readFileSync(path.join(dir, file), 'utf8') + '\ncommit;');
    for (const f of files.filter(f => f < migration)) await apply(f);

    const owner = '10000000-0000-4000-8000-000000000001';
    const town = '20000000-0000-4000-8000-000000000001';
    const building = '30000000-0000-4000-8000-000000000001';
    const old = {
      schema: 8, coins: 100, hay: 12, water: 10, veg: 8, pigs: [],
      buildings: [{ type: 'hutch', x: 1, y: 1, trackingId: building }], city: [],
      islands: { home: [{ id: 11, kind: 'town', name: 'Legacy Island', x: -15, y: 0, w: 14, h: 14 }], city: [] },
      hoods: { home: [{ id: 12, island: 11, name: 'Legacy Island' }], city: [] }
    };
    await run('insert into auth.users(id,email) values($1,$2)', [owner,'previous-layout-owner@example.invalid']);
    await run('insert into public.towns(id,player_id,state,coins,building_count) values($1,$2,$3,100,1)', [town,owner,JSON.stringify(old)]);
    const before = {
      towns: await run('select * from public.towns where id=$1', [town]),
      versions: await run('select * from public.town_versions where town_id=$1', [town]),
      buildings: await run('select * from public.town_buildings where town_id=$1', [town])
    };
    await apply(migration);
    assert.deepEqual(await run('select * from public.towns where id=$1',[town]), before.towns);
    assert.deepEqual(await run('select * from public.town_versions where town_id=$1',[town]), before.versions);
    assert.deepEqual(await run('select * from public.town_buildings where town_id=$1',[town]), before.buildings);
    assert.deepEqual(await run('select * from public.town_city_layouts where town_id=$1',[town]), []);

    await db.exec('set role anon');
    const catalog = await run(`select design_code,design_version,display_name,summary,theme,layout_character,zone,icon,width,height,map,blueprint
      from public.city_layout_definitions order by design_code`);
    assert.deepEqual(catalog, Object.values(layouts.catalog).sort((a,b)=>a.code.localeCompare(b.code)).map(d => ({
      design_code: d.code, design_version: d.version, display_name: d.name, summary: d.summary, theme: d.theme,
      layout_character: d.character, zone: d.zone, icon: d.ic, width: d.w, height: d.h, map: d.map,
      blueprint: { roads: d.roads, paths: d.paths, xwalks: d.xwalks, items: d.items, spots: d.spots, conns: d.conns }
    })), 'SQL and browser blueprint revisions must match exactly');
    await assert.rejects(run('delete from public.city_layout_definitions'), /permission denied/i);
    await assert.rejects(run('select * from public.town_city_layouts'), /permission denied/i);
    await assert.rejects(run('select * from public.gameplay_city_layout_history'), /permission denied/i);
    await db.exec('reset role');
    await assert.rejects(run("update public.city_layout_definitions set blueprint = '{}'::jsonb where design_code='rosewood_gardens'"), /check constraint/i);
    assert.deepEqual(await run('select state from public.towns where id=$1',[town]), [{state:old}]);

    const live = await db.exec(fs.readFileSync(path.join(__dirname,'test-city-layouts-live.sql'),'utf8'));
    assert.deepEqual(live.at(-1).rows.map(row=>[row.verification,Number(row.residual_accounts),Number(row.residual_towns),Number(row.residual_events)]),
      [['PASS rollback-only distinct city layout checks',0,0,0]]);
    console.log('PASS city layout PostgreSQL: complete blueprint parity, unchanged prior checkpoint and identity, current layout projection, retry-safe observations, restore, owner isolation and public catalog grants');
  } finally {
    await db.close();
  }
}
main().catch(error => { console.error(error); process.exitCode=1; });

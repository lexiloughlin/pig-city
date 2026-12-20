'use strict';
// The Lexi preset uses the existing owner-scoped Main Pig RPC, stable citizen membership, and wardrobe ownership.
// Replay the deployed migrations through the Lexi preset on an isolated PostgreSQL, then exercise both old and
// current editor payloads. This test never reaches a hosted database or uses a player save.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const M = require('../assets/js/main-pig.js');
const { LEXI_PRESET_CODE: code, LEXI_PRESET: preset } = M;

async function main() {
  const db = await PGlite.create();
  const alice = '10000000-0000-4000-8000-000000000001', bob = '10000000-0000-4000-8000-000000000002';
  const town = '20000000-0000-4000-8000-000000000001', other = '20000000-0000-4000-8000-000000000002';
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb$$;
      grant usage on schema auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
    const run = async (sql, p) => (await db.query(sql, p)).rows;
    const dir = path.join(__dirname, '../supabase/migrations');
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
    const migration = files.find(f => f.endsWith('_lexi_founder_preset.sql'));
    assert.ok(migration, 'The versioned preset migration exists');
    for (const f of files.filter(f => f <= migration)) await db.exec('begin;\n' + fs.readFileSync(path.join(dir, f), 'utf8') + '\ncommit;');
    await run('insert into auth.users(id,email) values ($1,$2),($3,$4)', [alice, 'a@example.test', bob, 'b@example.test']);
    async function role(name, uid = '') {
      await db.exec('reset role');
      await run("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
      await db.exec('set role ' + name);
    }
    const save = async config => (await run('select public.save_main_pig($1::jsonb) as id', [JSON.stringify(config)]))[0].id;
    const history = () => run('select changed_by,previous_preset_code,preset_code from public.character_preset_history order by changed_at,change_id');
    const lexi = M.toPayload(M.lexiPreset(), 'active', 'Lexi');
    const ordinary = M.toPayload({ name: 'Biscuit' }, 'active', 'Biscuit');
    delete ordinary.preset_code; // exact legacy payload shape

    await role('anon');
    const [definition] = await run('select * from public.character_presets where code=$1', [code]);
    for (const [key, value] of Object.entries(preset)) assert.deepEqual(definition[key], value, key);
    assert.deepEqual(definition.default_config, M.lexiPreset());
    const wardrobe = await run('select slot,item_code from public.character_preset_wardrobe where preset_code=$1', [code]);
    assert.deepEqual(Object.fromEntries(wardrobe.map(row => [row.slot, row.item_code])), lexi.equipment);
    await assert.rejects(run('select * from public.character_preset_history'), /permission denied/i);
    await assert.rejects(save(lexi), /permission denied/i);
    await assert.rejects(run("delete from public.character_presets where code=$1", [code]), /permission denied/i);

    await role('authenticated', alice);
    const id = await save(ordinary);
    assert.equal((await run('select preset_code from public.player_characters'))[0].preset_code, null);
    assert.equal((await run('select count(*)::int n from public.character_items'))[0].n, 17);
    assert.equal(await save(lexi), id, 'selecting the preset retains the existing account character UUID');
    assert.equal(await save(lexi), id, 'retry keeps the same character');
    assert.deepEqual(await history(), [{ changed_by: alice, previous_preset_code: null, preset_code: code }]);
    assert.equal((await run('select count(*)::int n from public.character_items'))[0].n, 21, 'free wardrobe grant made once');
    const [ch] = await run('select * from public.player_characters');
    const [ap] = await run('select * from public.character_appearance');
    const ints = await run('select interest_code from public.character_interests');
    const eq = await run('select slot,item_code from public.character_equipment');
    assert.equal(ch.preset_code, code);
    const restored = M.fromRows(ch, ap, ints, eq);
    assert.deepEqual(new Set(restored.interests), new Set(M.lexiPreset().interests));
    restored.interests = M.lexiPreset().interests;
    assert.deepEqual(restored, M.lexiPreset(), 'profile recovers exactly from account rows');
    await assert.rejects(save({ ...lexi, preset_code: 'unknown_preset' }), /invalid_character_preset/);
    await assert.rejects(run("update public.player_characters set preset_code=null"), /permission denied/i);
    await assert.rejects(run('delete from public.character_preset_history'), /permission denied/i);

    // A legacy editor does not know the new selection field or special wardrobe choices.
    const oldEdit = { ...ordinary, name: 'Lexi Loughlin', equipment: { face: 'glasses' } };
    assert.equal(await save(oldEdit), id);
    assert.equal((await run('select preset_code from public.player_characters'))[0].preset_code, code);
    const retained = Object.fromEntries((await run('select slot,item_code from public.character_equipment')).map(row => [row.slot, row.item_code]));
    assert.deepEqual(retained, { ...lexi.equipment, face: 'glasses' }, 'legacy editor preserves unrecognized preset outfit slots');
    assert.equal((await history()).length, 1);
    await save({ ...ordinary, preset_code: null });
    assert.equal((await run('select preset_code from public.player_characters'))[0].preset_code, null);
    assert.equal((await run('select count(*)::int n from public.character_items'))[0].n, 21, 'clearing a preset does not delete earned wardrobe items');
    assert.equal((await history()).length, 2);
    assert.equal(await save(lexi), id);
    assert.equal((await history()).length, 3);

    // The accepted checkpoint is the only source of town membership. A fake coordinate/other-account
    // marker cannot be linked, and repeating a valid operation does not change its original timestamp.
    await db.exec('reset role');
    const checkpoint = { schema: 8, coins: 80, hay: 12, water: 12, veg: 6, buildings: [], city: [], poops: [],
      pigs: [{ id: 21, name: 'Lexi Loughlin', mainPig: id, preset_code: code }, { id: 22, name: 'Other' }] };
    await run('insert into public.towns(id,player_id,name,state) values ($1,$2,$3,$4::jsonb),($5,$6,$7,$8::jsonb)',
      [town, alice, 'A town', JSON.stringify(checkpoint), other, bob, 'B town', JSON.stringify(checkpoint)]);
    await role('authenticated', alice);
    await assert.rejects(run('select public.link_main_pig_to_town($1,22)', [town]), /citizen_not_linked_to_character/);
    await assert.rejects(run('select public.link_main_pig_to_town($1,21)', [other]), /not_your_town/);
    await run('select public.link_main_pig_to_town($1,21)', [town]);
    const membership = await run('select * from public.character_city_memberships');
    await run('select public.link_main_pig_to_town($1,21)', [town]);
    assert.deepEqual(await run('select * from public.character_city_memberships'), membership);
    assert.deepEqual(JSON.parse(JSON.stringify((await run('select state from public.towns where id=$1', [town]))[0].state)), checkpoint);

    await role('authenticated', bob);
    assert.deepEqual(await history(), [], 'another account cannot read preset selections');
    assert.deepEqual(await run('select * from public.character_city_memberships'), []);
    await assert.rejects(run('select public.link_main_pig_to_town($1,21)', [town]), /not_your_town/);
    await assert.rejects(save({ ...ordinary, equipment: lexi.equipment }), /foreign key/i);
    assert.deepEqual(await run('select * from public.player_characters'), [], 'failed unauthorized wardrobe grant rolls back');
    const otherCharacter = await save(lexi);
    assert.notEqual(otherCharacter, id, 'the preset never reuses another account character');
    assert.deepEqual(await history(), [{ changed_by: bob, previous_preset_code: null, preset_code: code }]);
    await assert.rejects(run('select public.link_main_pig_to_town($1,21)', [other]), /citizen_not_linked_to_character/);
    console.log('PASS Lexi founder PostgreSQL: catalog parity, legacy edits, stable account and resident identity, retry-safe wardrobe/history, owner isolation');
  } finally { await db.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

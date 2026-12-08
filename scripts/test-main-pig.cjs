// Rules for the player's Main Pig: validation, the skin the town draws, and safe placement in a town.
const assert = require('assert');
const M = require('../assets/js/main-pig.js');
const L = require('../assets/js/pig-looks.js');

// validation: unknown values fall back, text is trimmed and capped, lists are de-duplicated and capped
const messy = M.normalize({ name: '  Biscuit  ', breed: 'dragon', personality: 'evil', secondary_traits: ['cozy', 'cozy', 'shy', 'social'],
  favorite_color: 'red', birthday_month: 2, appearance: { primary_color: '#ABCDEF', coat_pattern: 'plaid', markings: ['blaze', 'wings', 'blaze'] },
  interests: ['painting', 'hacking', ...M.INTERESTS], equipment: { head: 'glasses', face: 'glasses', tail: 'bow' }, extra: 1 });
assert.strictEqual(messy.name, 'Biscuit');
assert.strictEqual(messy.breed, 'american');
assert.strictEqual(messy.personality, 'friendly');
assert.deepStrictEqual(messy.secondary_traits, ['cozy', 'shy']);
assert.strictEqual(messy.favorite_color, '#f4a7c0');
assert.strictEqual(messy.birthday_month, null, 'a month without a day is not a birthday');
assert.strictEqual(messy.appearance.primary_color, '#abcdef');
assert.strictEqual(messy.appearance.coat_pattern, 'two_tone');
assert.deepStrictEqual(messy.appearance.markings, ['blaze']);
assert.strictEqual(messy.interests.length, 6);
assert.deepStrictEqual(messy.equipment, { face: 'glasses' }, 'items only go in their own slot');
assert.ok(!('extra' in messy));
assert.deepStrictEqual(M.normalize(messy), messy, 'normalize is stable');
assert.deepStrictEqual(M.problems({}), ['Give your guinea pig a name.']);

// every catalog value is accepted and produces a drawable skin
const calls = [];
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => { calls.push(k); }, set: (t, k, v) => { t[k] = v; return true; } });
for (const breed of M.BREEDS) for (const pattern of M.PATTERNS) {
  const cfg = M.defaults(); cfg.name = 'T'; cfg.breed = breed.code; cfg.appearance.coat_pattern = pattern.code;
  cfg.appearance.markings = M.MARKINGS.map(m => m.code); cfg.appearance.hair_tuft = 'spiky'; cfg.appearance.ear_shape = 'droopy';
  const skin = M.toSkin(cfg);
  assert.ok(/^#[0-9a-f]{6}$/.test(skin.base) && skin.look.breed === breed.code && skin.look.pattern === pattern.code);
  for (const item of [{ code: '' }, ...M.ITEMS]) {
    if (item.code) { cfg.equipment = { [item.slot]: item.code }; }
    const dressed = M.toSkin(cfg);
    L.begin(ctx, dressed); L.back(ctx, dressed); L.coat(ctx, dressed); L.clothes(ctx, dressed); L.ear(ctx, dressed); L.front(ctx, dressed, {}); L.end(ctx, dressed);
  }
}
assert.strictEqual(calls.filter(k => k === 'save').length, calls.filter(k => k === 'restore').length, 'canvas state is balanced');
// pigs without a look are left alone
calls.length = 0;
const founder = { base: '#c96d2c', ear: '#e0a08a' };
L.begin(ctx, founder); L.back(ctx, founder); L.coat(ctx, founder); L.clothes(ctx, founder); L.front(ctx, founder, {}); L.end(ctx, founder);
assert.strictEqual(L.ear(ctx, founder), false);
assert.strictEqual(L.furry(founder), false);
assert.strictEqual(calls.length, 0, 'existing pigs draw exactly as before');
// existing renderer flags are reused
const dressed = M.toSkin({ name: 'T', equipment: { face: 'glasses', head: 'beret' } });
assert.ok(dressed.glasses && dressed.beret);
assert.ok(M.toSkin({ name: 'T', appearance: { primary_color: '#1e1b20' } }).dark);
assert.notStrictEqual(M.toSkin({ name: 'T', breed: 'skinny' }).base, M.toSkin({ name: 'T' }).base, 'hairless pigs show skin tone');

// placement: adds one citizen, never removes or replaces, repeat calls update the same pig
let nextId = 10;
const town = { pigs: [{ id: 1, name: 'Toki', skin: founder }, { id: 2, name: 'Mochi', skin: founder }], buildings: [{ type: 'hutch' }], coins: 80 };
const before = JSON.stringify(town.pigs);
const make = (name, skin) => ({ id: nextId++, name, skin, trait: 'foodie' });
const localId = 'local:account-a';
const first = M.place(town, { name: 'Biscuit', personality: 'cozy', birthday_month: 3, birthday_day: 9 }, { localId }, make);
assert.ok(first.created && town.pigs.length === 3 && first.pig.mainPig === localId && first.pig.trait === 'sleepy');
assert.strictEqual(JSON.stringify(town.pigs.slice(0, 2)), before, 'existing residents untouched');
const again = M.place(town, { name: 'Biscuit II', breed: 'texel', personality: 'creative' }, { id: 'uuid-1', localId }, make);
assert.ok(!again.created && again.pig === first.pig && town.pigs.length === 3 && again.pig.id === 10, 'same pig, same id');
assert.ok(again.pig.name === 'Biscuit II' && again.pig.skin.look.breed === 'texel' && again.pig.mainPig === 'uuid-1');
assert.strictEqual(again.pig.trait, 'sleepy', 'a personality with no matching town trait keeps the current trait');
assert.strictEqual(again.pig.mainBirthday, undefined, 'removing a birthday removes its saved metadata');
const other = M.place(town, { name: 'Clover' }, { id: 'uuid-2' }, make);
assert.ok(other.created && town.pigs.length === 4);
assert.equal(M.find(town, { id: 'uuid-1' }).name, 'Biscuit II', 'a second account cannot replace the first account citizen');
assert.equal(M.find(town, { id: 'uuid-2' }), other.pig);
assert.equal(M.find(town, { id: 'uuid-unknown' }), null);
assert.throws(() => M.place({ pigs: [] }, { name: ' ' }, { localId }, make), /name/);
assert.strictEqual(town.coins, 80);

const original = { name: 'Thistle', breed: 'abyssinian', equipment: { head: 'flower_crown' } };
const originalSkin = M.toSkin(original);
const reorderedSkin = Object.fromEntries(Object.entries(originalSkin).reverse());
const legacyTown = { pigs: [{ id: 3, name: original.name, mainPig: 'local', skin: reorderedSkin }] };
assert.equal(M.find(legacyTown, { id: 'uuid-1', localId }), null, 'an unowned offline marker is never adopted by itself');
assert.equal(M.find(legacyTown, { id: 'uuid-1', localId, legacy: { name: 'Different', skin: originalSkin } }), null);
const adopted = M.place(legacyTown, { name: 'Renamed Thistle' }, { id: 'uuid-1', localId, legacy: { name: original.name, skin: originalSkin } }, make);
assert.ok(!adopted.created && adopted.pig.id === 3 && adopted.pig.mainPig === 'uuid-1', 'a matching legacy offline citizen keeps its ID after account sync');

// database round trip shape
const cfg = M.normalize({ name: 'Biscuit', breed: 'rex', interests: ['painting'], equipment: { head: 'crown' }, birthday_month: 3, birthday_day: 9 });
const payload = M.toPayload(cfg, 'active', '  Lexi Loughlin ');
assert.strictEqual(payload.status, 'active'); assert.strictEqual(payload.display_name, 'Lexi Loughlin');
const back = M.fromRows(Object.assign({}, payload, { breed_code: payload.breed, id: 'x', player_id: 'y' }), payload.appearance,
  [{ interest_code: 'painting' }], [{ slot: 'head', item_code: 'crown' }]);
assert.deepStrictEqual(back, cfg);
assert.strictEqual(M.firstName('Lexi Loughlin', 'a@b.c'), 'Lexi');
assert.strictEqual(M.firstName('', 'piglover@example.com'), 'piglover');
// random pigs are always valid
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 200; i++) { const r = M.random(rnd); assert.deepStrictEqual(M.normalize(r), r); }
// a rename made in the town survives the next sign-in; a changed account name still wins
{
  const town = { pigs: [] };
  const mk = (name, skin) => ({ name, skin });
  const cfg = M.normalize({ name: 'Biscuit' });
  const id = { id: 'char-1' };
  const first = M.place(town, cfg, id, mk);
  assert.strictEqual(first.created, true);
  first.pig.name = 'Pip';                       // renamed from the pig panel
  M.place(town, cfg, id, mk);                    // sign in again, account name unchanged
  assert.strictEqual(town.pigs[0].name, 'Pip', 'a local rename is kept');
  M.place(town, M.normalize({ name: 'Waffles' }), id, mk); // the account name changed
  assert.strictEqual(town.pigs[0].name, 'Waffles', 'a changed account name still applies');
  assert.strictEqual(town.pigs.length, 1, 'still one pig');
}
console.log('PASS Main Pig: customization and database round trip, isolated account citizens, stable offline and legacy identity');

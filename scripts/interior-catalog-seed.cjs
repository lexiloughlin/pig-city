// Run with --check to verify the v1 SQL seed matches the bundled catalog.
// Run with --write while preparing this migration. A later release needs a new migration.
const assert = require('node:assert/strict');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const layouts = require('../assets/js/interior-layouts.js');
const artwork = require('../assets/sprites/furniture-art.js');

const root = path.resolve(__dirname, '..');
const migration = path.join(root, 'supabase/migrations/20261202030606_interior_furniture_catalog.sql');
const revision = 1;
assert.equal(layouts.version, revision, 'Catalog revision changed; create a new migration for the next release');
const begin = '-- Begin catalog release 1 seed. Generated from the bundled game data by scripts/interior-catalog-seed.cjs.\n';
const end = '-- End catalog release 1 seed.';

function furnitureFromGame() {
  // Evaluate just the checked-in definition literal and illustration registration blocks.
  // The rest of index.html boots the game and requires a browser.
  const html = readFileSync(path.join(root, 'index.html'), 'utf8');
  const start = html.indexOf('  const F = {');
  const stop = html.indexOf('  const FOOD_CAT = ', start);
  assert.ok(start >= 0 && stop > start, 'Furniture definition section is missing');
  const sleep = /^  const SLEEP_FURNITURE = new Set\(\[[^\n]*\]\);$/m.exec(html)?.[0];
  const seat = /^  const SEAT_FURNITURE = new Set\(\[[^\n]*\]\);$/m.exec(html)?.[0];
  assert.ok(sleep && seat, 'Furniture interaction definitions are missing');
  return vm.runInNewContext(`${html.slice(start, stop)}\n${sleep}\n${seat}\n({ items: F, sleep: SLEEP_FURNITURE, seat: SEAT_FURNITURE });`,
    {}, { timeout: 500 });
}

function sqlLiteral(value) {
  if (value == null) return 'null';
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), 'Catalog numbers must be finite');
    return String(value);
  }
  if (typeof value === 'object') return `${sqlLiteral(JSON.stringify(value))}::jsonb`;
  return "'" + value.replaceAll("'", "''") + "'";
}

function insertRows(table, columns, rows) {
  assert.ok(rows.length > 0, `Expected ${table} seed rows`);
  assert.ok(rows.every(row => row.length === columns.length), `Invalid ${table} row width`);
  return `insert into public.${table} (${columns.join(', ')}) values\n` +
    rows.map(row => `  (${row.map(sqlLiteral).join(', ')})`).join(',\n') + ';\n\n';
}

const furniture = new Map();
const artRows = [];
const roomRows = [];
const approvedRows = [];
const slotRows = [];

function addArt(key, variant, art) {
  assert.ok(art && existsSync(path.join(root, art.src)), `Artwork missing for ${key}/${variant}`);
  artRows.push([key, variant, revision, art.src, art.width, art.height, art.anchorX ?? .5, art.anchorY]);
}

function addFixture(key) {
  if (furniture.has(key)) return;
  assert.ok(key.startsWith('prop-'), `Unexpected furniture key ${key}`);
  const name = key.slice(5).replaceAll(/[-_]/g, ' ');
  furniture.set(key, [key, name[0].toUpperCase() + name.slice(1), 'fixture', null, null, null, null, null, null, null]);
}

const { items, sleep, seat } = furnitureFromGame();
for (const [key, item] of Object.entries(items)) {
  if (item.cat === 'tool') continue;
  const layer = item.cat === 'wall' ? 'wall' : item.under ? 'under' : 'floor';
  const interaction = sleep.has(key) ? 'sleep' : seat.has(key) ? 'seat' : null;
  furniture.set(key, [key, item.name, item.hcat || item.cat, layer, item.w || 1, item.d || 1,
    item.cost, item.cozy, interaction, item.prize]);
  const art = item.sprite ? {
    ...item.sprite,
    src: `assets/sprites/${item.sprite.dir || 'pastel-furniture'}/${key}.png`
  } : artwork.home[key];
  if (art) addArt(key, 'default', art);
}

for (const [artKey, art] of Object.entries(artwork.props)) {
  const [kind, variant = 'default'] = artKey.split(':');
  const key = 'prop-' + kind;
  addFixture(key);
  addArt(key, variant, art);
}

for (const template of layouts.catalogTemplates()) {
  const { building, level, room, gridWidth, gridHeight, unit, navigation, slots } = template;
  const templateKey = [building, level, room, revision];
  roomRows.push([...templateKey, unit, gridWidth, gridHeight, navigation || {}]);
  const approved = new Set(template.approved);
  for (const key of approved) {
    if (!furniture.has(key)) addFixture(key);
    approvedRows.push([...templateKey, key]);
  }
  for (const [index, slot] of slots.entries()) {
    assert.ok(approved.has(slot.k), `${templateKey.join('/')}: ${slot.k} is outside the approved set`);
    assert.ok(slot.x >= 0 && slot.x < gridWidth && slot.y >= 0 && slot.y < gridHeight,
      `${templateKey.join('/')}: ${slot.id} is outside the room`);
    slotRows.push([...templateKey, slot.id, slot.k, slot.x, slot.y, slot.rotation ?? 0, slot.scale ?? 1,
      slot.layer || 'floor', index, slot.options || {}]);
  }
}

const templateColumns = ['building_key', 'building_level', 'room_key', 'revision'];
const seed = insertRows('furniture_definitions', ['furniture_key', 'display_name', 'category', 'placement_layer',
  'tile_width', 'tile_depth', 'price_coins', 'comfort', 'interaction_kind', 'prize_key'], [...furniture.values()]) +
  insertRows('furniture_artwork', ['furniture_key', 'variant_key', 'revision', 'sprite_path', 'render_width',
    'max_height', 'anchor_x', 'anchor_y'], artRows) +
  insertRows('interior_templates', [...templateColumns, 'coordinate_unit', 'grid_width', 'grid_height', 'navigation'], roomRows) +
  insertRows('interior_template_furniture', [...templateColumns, 'furniture_key'], approvedRows) +
  insertRows('interior_template_slots', [...templateColumns, 'slot_key', 'furniture_key', 'position_x', 'position_y',
    'rotation', 'scale', 'layer', 'sort_order', 'render_options'], slotRows);

const migrationText = readFileSync(migration, 'utf8');
const start = migrationText.indexOf(begin) + begin.length;
const stop = migrationText.indexOf(end, start);
assert.ok(start >= begin.length && stop >= start, 'Catalog seed markers are missing');
const expected = migrationText.slice(0, start) + seed + migrationText.slice(stop);
const mode = process.argv[2] || '--check';
if (mode === '--write') writeFileSync(migration, expected);
else {
  assert.equal(mode, '--check', 'Expected --check or --write');
  assert.ok(migrationText === expected, 'SQL seed differs from the bundled catalog');
}
console.log(`Interior catalog ${mode.slice(2)} passed: ${furniture.size} definitions, ${artRows.length} artwork mappings, ${roomRows.length} rooms and ${slotRows.length} slots`);

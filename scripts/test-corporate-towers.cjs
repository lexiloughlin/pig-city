'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../assets/js/corporate-towers');

assert.equal(T.defs.length, 30, 'thirty towers');
assert.equal(new Set(T.types).size, 30, 'unique building types');
assert.equal(new Set(T.defs.map(d => d.name)).size, 30, 'unique names');
assert(T.types.every(t => /^ct_[a-z]+$/.test(t) && t.length <= 40), 'type keys are safe and stable');

const silhouettes = new Set(T.defs.map(d => d.silhouette));
for (const s of ['glass', 'setback', 'twin', 'slant', 'spire', 'brick', 'round', 'stepped', 'dome']) assert(silhouettes.has(s), `silhouette ${s} used`);

// every interior is its own room, inside the 400x275 floor, with enough work stations for the top level
const seen = new Set();
for (const d of T.defs) {
  const r = T.rooms[d.type];
  assert(r && r.props.length >= 12, `${d.code} has a furnished room`);
  assert(r.props.some(p => p[0] === 'counter') && r.props.some(p => p[0] === 'schoolDesk'), `${d.code} has a lobby desk and office desks`);
  for (const p of r.props) { assert(p[1] >= 0 && p[1] <= 400 && p[2] >= 0 && p[2] <= 275, `${d.code} ${p[0]} inside room`); }
  for (const [x, y] of r.stations) assert(x > 0 && x < 400 && y > 60 && y < 275, `${d.code} station inside room`);
  assert(r.stations.length >= 6 && r.stations.length >= d.job.slots[2] - 0, `${d.code} stations cover top-level jobs`);
  const key = JSON.stringify(r);
  assert(!seen.has(key), `${d.code} interior is unique`);
  seen.add(key);
  assert(T.fixtures[d.type] && T.fixtures[d.type].length >= 4, `${d.code} has a reception fixture`);
  assert(T.heightOf(d, 3) > T.heightOf(d, 1), `${d.code} grows with upgrades`);
}
const layoutKeys = new Set(T.defs.map(d => JSON.stringify(T.rooms[d.type].props.map(p => [p[0], p[1], p[2]]))));
assert(layoutKeys.size >= 26, `floor plans differ (got ${layoutKeys.size})`);

// the registry is complete and does not collide with existing building keys
const reg = T.registry();
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
for (const d of T.defs) {
  assert(reg.B[d.type] && reg.JOBS[d.type] && reg.PROFILE[d.type] && reg.WORKPLACES[d.type] && reg.LV[d.type], `${d.code} registered`);
  assert(!new RegExp(`\\b${d.type}\\s*:`).test(html), `${d.type} must not be hand-defined in index.html`);
}

// database seed must match these definitions
const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
const mig = fs.readdirSync(migDir).find(f => f.endsWith('_corporate_towers.sql'));
assert(mig, 'corporate towers migration exists');
const sql = fs.readFileSync(path.join(migDir, mig), 'utf8');
for (const d of T.defs) {
  assert(sql.includes(`'${d.type}'`), `${d.type} seeded`);
  assert(sql.includes(`'${d.name.replace(/'/g, "''")}'`), `${d.name} name seeded`);
}
console.log('PASS corporate towers: 30 unique towers, 9 silhouettes, 30 distinct furnished interiors, registry and database seed aligned');

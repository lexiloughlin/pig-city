'use strict';
const assert = require('node:assert/strict');
const { preset, types, candidates } = require('../assets/js/beach-resort');

const sizes = { beachhotel: 2, beachclub: 2, beachpool: 2, showstage: 2 };
const occupied = new Set();
for (const [type, x, y] of preset.items) {
  assert(types.includes(type) || ['cafe', 'palm', 'bench', 'fountain', 'coffeecart', 'lantern', 'showstage'].includes(type));
  const size = sizes[type] || 1;
  for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) {
    const key = `${x + dx},${y + dy}`;
    assert(x >= 0 && y >= 0 && x + dx < 14 && y + dy < 14);
    assert(!occupied.has(key), `Blueprint overlap ${key}`);
    occupied.add(key);
  }
}

const world = { x0: -16, y0: -16, x1: 56, y1: 46 };
const sites = candidates(40, 30, world, (x, y) => [5, 6].includes(y) || [16, 17].includes(x));
assert.equal(new Set(sites.map(site => site.rot)).size, 4);
for (const site of sites) {
  assert.equal(site.w, 14);
  assert.equal(site.h, 14);
  assert.equal(site.bridge.length, 2);
  assert.equal(Math.abs(site.bridge[0][0] - site.bridge[1][0]) + Math.abs(site.bridge[0][1] - site.bridge[1][1]), 1);
}
assert.equal(candidates(40, 30, world, () => false).length, 0);
assert(types.every(type => preset.items.some(item => item[0] === type)));
for (const activity of ['stay', 'swim', 'sunbathe', 'shop', 'dance', 'music']) {
  assert(preset.spots.some(spot => spot[0] === activity), `Missing ${activity} activity`);
}
console.log('PASS beach resort blueprint: hotel, club, pool, beach activities, no overlap and four valid orientations');

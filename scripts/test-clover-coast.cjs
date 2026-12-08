'use strict';
const assert = require('node:assert/strict');
const { preset, types, candidates } = require('../assets/js/clover-coast');

const sizes = { beachhome: 2, marina: 2 };
const occupied = new Set();
for (const [type, x, y] of preset.items) {
  const size = sizes[type] || 1;
  assert(types.includes(type) || ['cafe', 'palm', 'bench', 'table', 'fountain', 'flowers', 'lantern', 'coffeecart'].includes(type));
  for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) {
    const key = `${x + dx},${y + dy}`;
    assert(x + dx >= 0 && x + dx < 12 && y + dy >= 0 && y + dy < 12);
    assert(!occupied.has(key), `Blueprint overlap ${key}`);
    occupied.add(key);
  }
}

const world = { x0: -14, y0: -14, x1: 54, y1: 44 };
const sites = candidates(40, 30, world, (x, y) => [5, 6].includes(y) || [16, 17].includes(x));
assert.equal(new Set(sites.map(site => site.rot)).size, 4);
for (const site of sites) {
  assert.equal(site.w, 12);
  assert.equal(site.h, 12);
  assert.equal(site.bridge.length, 2);
  assert.equal(Math.abs(site.bridge[0][0] - site.bridge[1][0]) + Math.abs(site.bridge[0][1] - site.bridge[1][1]), 1);
  assert(site.x >= world.x0 && site.y >= world.y0 && site.x + site.w <= world.x1 && site.y + site.h <= world.y1);
}
assert.equal(candidates(40, 30, world, () => false).length, 0);
assert(types.every(type => preset.items.some(item => item[0] === type)));
assert(preset.spots.some(spot => spot[0] === 'ferry'));
assert(preset.spots.some(spot => spot[0] === 'sail'));
assert(preset.spots.some(spot => spot[0] === 'stay'));
console.log('PASS Clover Coast blueprint: required venues, no overlap, four orientations, valid bridge and tourism spots');

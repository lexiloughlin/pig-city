'use strict';
// Performance invariants: caching must skip unchanged work without hiding moved buildings.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);

const chunks = html.slice(html.indexOf('  const cityChunks ='), html.indexOf('  function camHome(v)'));
assert(chunks.includes('sameChunkLayout'), 'Building geometry validation is required');
const c = vm.createContext({
  T: 40, HW: 32, HH: 16, cityChunkRevision: 0, roadVer: 0, view: 'city',
  sz: b => b.type === 'big' ? 4 : 1,
  htOf: b => b.height || 100,
  iso: (x, y) => ({ x: (x - y) * .8, y: (x + y) * .4 }),
  viewRect: () => ({ x0: -200, x1: 200, y0: -200, y1: 200 }),
});
vm.runInContext(chunks, c);
vm.runInContext(`
const list = Array.from({length: 10000}, (_, i) => ({x: i % 100 - 50, y: Math.floor(i / 100) - 50, type: i % 7 ? 'small' : 'big', height: i % 13 ? 100 : 800}));
const R = {x0: -200, x1: 200, y0: -200, y1: 200};
chunkBuildings(list, R);
const original = cityChunks.get(list);
cityChunkRevision++;
chunkBuildings(list, R);
if (cityChunks.get(list) !== original) throw Error('Autosave rebuilt identical chunk geometry');
list[0].x = 0;
cityChunkRevision++;
chunkBuildings(list, R);
if (cityChunks.get(list) === original) throw Error('Moving a building kept stale chunks');
const moved = cityChunks.get(list);
list.push({x: 0, y: 0, type: 'small'});
chunkBuildings(list, R);
if (cityChunks.get(list) === moved) throw Error('Adding a building kept stale chunks');
`, c);

const route = html.slice(html.indexOf('  const routeOccupancyCache ='), html.indexOf('  function roadRoute(m, from, to)'));
assert(route.includes('function routeBlocked'), 'Missing shared navigation obstacles');
const r = vm.createContext({ sz: t => t === 'house' ? 2 : 1 });
vm.runInContext(route, r);
vm.runInContext(`
const list = [{type:'house', x:1, y:2}];
const a=routeBlocked('home',list), b=routeBlocked('home',list);
if(a!==b)throw Error('Obstacle map was not reused');
list[0].x=4;
const next=routeBlocked('home',list);
if(next===b||next.has('1,2')||!next.has('4,2'))throw Error('Moved building did not invalidate obstacle map');
`, r);
assert(html.includes('graphicsPixelRatio()'));
assert(html.includes('detailUiT = .8'));
assert(html.includes('renderFps = ()'));
assert(html.includes('waterBackdrops'));
assert(html.includes('prefers-reduced-motion: reduce'));
assert(html.includes('weatherLimit(wk)'));
assert(html.includes('fireflyLimit()'));
console.log('PASS: layout-aware chunks, save reuse, move/add invalidation, shared commute obstacles, adaptive quality, reduced motion and cached water');

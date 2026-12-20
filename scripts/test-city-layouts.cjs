'use strict';
const assert = require('node:assert/strict');
const { catalog, codes } = require('../assets/js/city-layouts');
const { themes } = require('../assets/js/district-identity');
const VacationIsland = require('../assets/js/vacation-island');
const { readGameScript } = require('./lib/game-source.cjs');
const source = readGameScript();
const between = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
const CorporateTowers = { registry: () => ({ B: {}, SIZE: {} }) };
const PigArts = { names: { artstudio: 'Art Studio', artgallery: 'Art Gallery' } };
const B = new Function('PigArts', 'CorporateTowers', between('  const B = {', '  const CATS =')+'\nreturn B;')(PigArts, CorporateTowers);
const SIZE = new Function('CorporateTowers', between('  const SIZE = {','  const PER_CASTLE =')+'\nreturn SIZE;')(CorporateTowers);
const size = type => SIZE[type] || 1;
const rotation = new Function('DISTRICTS', 'sz', between('  const DROT = {','  // catch typos in hand-made presets')+'\nreturn presetLayout;')(catalog,size);
const key = ([x,y]) => `${x},${y}`;
const flat = rects => rects.flatMap(([x,y,w=1,h=1])=>Array.from({length:w*h},(_,n)=>[x+n%w,y+Math.floor(n/w)]));
const neighbors = ([x,y]) => [[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
const bounds = ([x,y]) => Number.isInteger(x) && Number.isInteger(y) && x>=0 && x<14 && y>=0 && y<14;
const five = ['rosewood_gardens','maple_market','riverside_quays','sunset_creatives','capital_square'];
assert.deepEqual(codes,five);
assert.ok(Object.isFrozen(catalog) && Object.isFrozen(codes));
const roadGraphs = new Set();
const required = ['hutch','hay','water','garden','hospital','school','police','fire','townhall','cafe','park','bank','post'];
for (const code of five) {
  const preset = catalog[code];
  assert.equal(preset.code,code);
  assert.equal(preset.version,1);
  assert.equal(preset.w,14); assert.equal(preset.h,14); assert.equal(preset.map,'home');
  assert.equal(preset.islandOnly,true);
  assert.ok(themes[preset.character] && preset.theme && preset.summary && preset.blurb === preset.summary);
  for (const value of [preset, preset.items, ...preset.items, preset.paths, ...preset.paths, preset.roads, ...preset.roads, preset.spots, ...preset.spots, preset.conns, ...preset.conns, preset.xwalks, ...preset.xwalks]) assert.ok(Object.isFrozen(value), `${code} definition must be immutable`);
  const rawRoads=flat(preset.roads), rawPaths=flat(preset.paths), roads=new Set(rawRoads.map(key)), paths=new Set(rawPaths.map(key));
  assert.equal(roads.size,rawRoads.length,`${code} duplicate road cells`);
  assert.equal(paths.size,rawPaths.length,`${code} duplicate paths`);
  assert.ok(!rawRoads.some(tile=>paths.has(key(tile))),`${code} path/road overlaps`);
  for (const rect of [...rawRoads,...rawPaths,...flat(preset.xwalks)]) assert.ok(bounds(rect), `${code} road or path out of bounds`);
  const roadSignature = [...roads].sort().join(';'); assert.ok(!roadGraphs.has(roadSignature),`${code} road graph is distinct`); roadGraphs.add(roadSignature);
  const counts = {};
  for (const [type] of preset.items) { assert.ok(B[type] && (!B[type].city||B[type].both),`${code}/${type} must be a supported Home Town building`); counts[type]=(counts[type]||0)+1; }
  for(const type of required) assert.ok(counts[type],`${code} needs ${type}`);
  assert.ok(counts.hutch>=3,`${code} needs enough homes`);
  for(let rot=0;rot<4;rot++) {
    const layout=rotation(code,rot);
    assert.equal(layout.items.length,preset.items.length);
    assert.equal(layout.roads.length,roads.size); assert.equal(layout.paths.length,paths.size);
    const road=new Set(layout.roads.map(key)), path=new Set(layout.paths.map(key)), network=new Set([...road,...path]), placed=new Set();
    const entrance = [[0,7],[6,0],[13,6],[7,13]][rot];
    assert.ok(road.has(key(entrance)) && layout.conns.some(c=>c.kind==='road'&&key([c.x,c.y])===key(entrance)), `${code}/${rot} must match the rotated west bridge`);
    const seen=new Set(), queue=[entrance];
    for(let i=0;i<queue.length;i++) {
      const t=queue[i], k=key(t);
      if(seen.has(k)||!network.has(k))continue;
      seen.add(k); queue.push(...neighbors(t));
    }
    assert.equal(seen.size,network.size,`${code}/${rot} all roads and paths must connect to the bridge`);
    for(const it of layout.items) {
      const n=size(it.type), footprint=flat([[it.x,it.y,n,n]]);
      for(const tile of footprint) {const k=key(tile); assert.ok(bounds(tile)&&!placed.has(k)&&!network.has(k),`${code}/${rot}: ${it.type} overlap or bounds at ${k}`);placed.add(k);}
      if (required.includes(it.type)||['playarcade','popcorn-kiosk','diner','store','clothes','furniture','toys','salon','clover-produce-stand','sitter','roomba','vet','library'].includes(it.type)) assert.ok(footprint.some(tile=>neighbors(tile).some(t=>network.has(key(t)))),`${code}/${rot}: ${it.type} needs frontage`);
    }
    assert.equal(placed.size,layout.covered.size);
    for(const tile of layout.xw) assert.ok(road.has(key(tile)),`${code}/${rot} crosswalk must be on a road`);
    for(const s of layout.spots) assert.ok(network.has(key([Math.floor(s.x),Math.floor(s.y)])),`${code}/${rot} visitor activity must be on road or path`);
    for(const c of layout.conns) {const tile=[c.x,c.y];assert.ok(bounds(tile)&& (c.kind==='road'?road:path).has(key(tile)));assert.ok(!bounds([c.x+c.dx,c.y+c.dy]),`${code}/${rot} connector must face outside the island`);}
    const sites=VacationIsland.candidates(20,20,{x0:-40,y0:-40,x1:60,y1:60},()=>true).filter(site=>site.rot===rot);
    assert.ok(sites.length);
    for (const site of sites) assert.ok(site.bridge.some(tile=>neighbors(tile).some(t=>key(t)===key([site.x+entrance[0],site.y+entrance[1]]))),`${code}/${rot} site bridge must touch the entrance`);
  }
  console.log(`${preset.name}: ${preset.items.length} pieces (${counts.hutch*4} beds), ${roads.size} road tiles, ${paths.size} paths; all four orientations valid`);
}
assert.ok(['playarcade','library','statue','popcorn-kiosk'].every(type=>catalog.sunset_creatives.items.some(([k])=>k===type)));
assert.ok(Object.values(catalog).every(p=>p.items.every(([type])=>!['artstudio','artgallery'].includes(type))),'island blueprints may be built repeatedly without creating singleton art accounts');
console.log('PASS distinct island town layouts, complete building/frontage coverage and bridge rotations');

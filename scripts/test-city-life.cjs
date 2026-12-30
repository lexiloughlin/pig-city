'use strict';
const assert = require('node:assert/strict');
const city = require('../assets/js/city-life');
const P = require('../assets/js/city-progression');
require('../assets/js/pig-life');
assert.equal(city.defs.length,20);
assert.equal(Object.keys(city.B).length,20);
for (const d of city.defs) {
  const p = P.blank('campaign');
  p.level = d.level - 1;
  assert.equal(P.unlocked(p,'building',d.type,city.B[d.type]),false);
  p.level++;
  assert.ok(P.unlocked(p,'building',d.type,city.B[d.type]));
  assert.equal(city.B[d.type].city,true);
  assert.ok(city.open(d,d.start));
  if (d.job) assert.equal(city.open(d,d.end%24),false);
}
assert.equal(city.open(city.byType.wheekbar,1),true);
assert.equal(city.open(city.byType.wheekbar,12),false);
const world={x0:-16,y0:-16,x1:56,y1:56};
const main={x:0,y:0,w:40,h:40,main:true};
const piece={x:-4,y:8,w:4,h:6,main:true};
const free=()=>false;
assert.equal(city.plot(piece,world,[main],free).cost,24);
assert.ok(city.plot(piece,world,[main],(x,y)=>x===-1&&y===11).error);
assert.ok(city.plot({...piece,y:-6},world,[main],free).error);
assert.ok(city.plot({...piece,x:-17},world,[main],free).error);
assert.equal(city.plot({...piece,x:-8},world,[main,piece],free).cost,24);
for(const [type,levels] of Object.entries(city.beds)) {
  for(const [i,count] of levels.entries()) {
    const home={type,lvl:i+1,trackingId:crypto.randomUUID()};
    const town={buildings:[],city:[],pigs:Array.from({length:count+1},(_,id)=>({id,trackingId:crypto.randomUUID()}))};
    town[city.apartment(type)?'city':'buildings'].push(home);
    assert.equal(P.metric(town,'housing_capacity',{}),count);
    for(const pig of town.pigs.slice(0,count)) assert.ok(PigLife.chooseHome(town,pig,home.trackingId));
    assert.equal(PigLife.chooseHome(town,town.pigs[count],home.trackingId),null);
    const copy=JSON.parse(JSON.stringify(town));
    assert.equal(copy.households.assignments.length,count);
    assert.equal(copy.pigs[0].homeId,home.trackingId);
  }
}
console.log('City life, housing, plots and unlocks passed.');

const core = require('./lib/game-source.cjs').readGameScript();
const interiorSource = core.match(/const INTERIORS = \{[^]*?\n  };/)[0];
const templates = new Function(interiorSource+';return INTERIORS;')();
const layouts = city.interiors(templates);
for (const d of city.defs.filter(d=>d.spend)) {
  assert.equal(layouts[d.type].sign[0],d.name);
  assert.deepEqual(layouts[d.type].props.find(p=>p[0]==='menu')[3].lines,d.menu.split('|'));
}
assert.ok(core.includes('PigCityLife.interiors(INTERIORS)'));
const plans = new Function(core.match(/const PLANS = \{[^]*?\n  };/)[0]+';return PLANS;')();
for (const [i,plan] of Object.values(plans).entries()) {
  const cells = new Set();
  assert.equal(plan.rooms.length,[5,6,9][i]);
  for (const [,x,y,w,h] of plan.rooms) for(let u=x;u<x+w;u++) for(let v=y;v<y+h;v++) {
    assert.ok(u<plan.W && v<plan.H && !cells.has(u+','+v));
    cells.add(u+','+v);
  }
  assert.equal(cells.size,plan.W*plan.H);
}

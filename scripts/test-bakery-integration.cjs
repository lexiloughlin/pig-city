// Test the actual integration functions with isolated in-memory town fixtures.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const E=require('../assets/js/business-economy.js'), S=require('../assets/js/supply-logistics.js'), F=require('../assets/js/farm-economy.js'), W=require('../assets/js/warehouse-economy.js');
const FounderBusiness = require('../assets/js/founder-business.js');
const mayor = require('../assets/js/mayor-decisions');
require('../assets/js/pig-life.js');
const html=require('./lib/game-source.cjs').readGameHtml();
const start=html.indexOf('  // Local-first bakery operations'),end=html.indexOf('  function serveCustomer',start);
assert.ok(start>=0&&end>start);
const founderStart = html.indexOf('  function founderRate('), founderEnd = html.indexOf('  function founderAssignmentEvent(', founderStart);
assert.ok(founderStart >= 0 && founderEnd > founderStart);
const b={type:'mochibakery',lvl:1,map:'city',x:5,y:1,trackingId:'bakery'}, G={economyBeta:true,time:0,hay:20,veg:20,water:20,coins:100,buildings:[],city:[b,...['hay','garden','water'].map((type,x)=>({type,x,y:1,map:'city',trackingId:type}))],stats:{}};
for(const farm of G.city.slice(1))for(let i=0;i<16;i++)F.harvest(G,farm);
let hr=9,staff=true;const events=[];
const pig={id:1,trackingId:'10000000-0000-4000-8000-000000000001'};
G.pigs=[pig];
const life={profile:PigLife.profile(G,pig.id),pig,room:{x:300,y:209}};
Object.assign(life.profile,{coins:10,meals:50});
const createIntegration=new Function('G','life','insideB','PigEconomy','PigInteriorActions','hourNow','workersHere','lifeControls','trackEvent','readOnly','saveLocked','dayNum','view','popup','hudRes','lifeMessage','sfx','PigSupply','inWorld','isRoad','COLS','HOME_ROAD','ROAD','sz','PigFarms','PigWarehouse','L','PigMayorDecisions','mayorNumber','PigFounderBusiness','allB','window','PigLife','trackCheckpoint',html.slice(founderStart,founderEnd)+html.slice(start,end)+'\nreturn {bakeryEconomyTick,payShop,bakeryBuy,requestSupplies,supplyRouteValid};');
function create(town, ...args) {
  return createIntegration(town, ...args, FounderBusiness, () => town.buildings.concat(town.city || []), {}, PigLife, ()=>{});
}
const a=create(G,life,b,E,{near:()=>true,station:()=>({})},()=>hr,()=>staff?[{working:true}]:[],()=>false,(...args)=>events.push(args),false,false,()=>1,'inside',()=>{},()=>{},()=>{},()=>{},S,(x,y)=>x>=0&&x<40&&y>=0&&y<30,(m,x,y)=>y===0,40,12,[5,6],()=>1,F,W,b=>b.lvl||1,mayor,new Intl.NumberFormat());
a.bakeryEconomyTick();assert.equal(b.economy.batch,null);assert.deepEqual([G.hay,G.veg,G.water],[32,32,32]);assert.equal(F.site(G,G.city[1]).stock,0);assert.equal(F.site(G,G.city[2]).stock,2);assert.equal(G.supplyV1.active.length,3);G.time=4;a.bakeryEconomyTick();assert.equal(G.supplyV1.active.length,0);assert.equal(b.economy.batch.id,1);
assert.equal(a.payShop('city',b,0,0),false);assert.equal(G.coins,100);
G.time=7;a.bakeryEconomyTick();assert.equal(b.economy.stock.berry_bun,0);
G.time=12;staff=false;a.bakeryEconomyTick();assert.equal(b.economy.stock.berry_bun,3);assert.equal(b.economy.batch,null);
assert.equal(a.payShop('city',b,0,0),false);
staff=true;hr=19;assert.equal(a.payShop('city',b,0,0),false);hr=9;
assert.equal(a.payShop('city',b,0,0),true);assert.equal(G.coins,104);
a.bakeryBuy(b);assert.equal(life.profile.coins,6);assert.equal(G.coins,108);assert.equal(life.profile.economyInventory.berry_bun,1);
assert.equal(PigLife.wallet(G,pig).balance,6);assert.equal(PigLife.wallet(G,pig).openingBalance,10);
assert.equal(PigLife.wallet(G,pig).operations[0].amount,-4);
assert.equal(b.economy.stock.berry_bun,1);assert.equal(b.rev,8);assert.equal(b.cust,2);
assert.equal(events.filter(x=>x[0]==='economy_batch_completed').length,1);
assert.equal(events.filter(x=>x[0]==='economy_sale').length,2);
assert.equal(events.filter(x=>x[0]==='customer_payment').length,2);
assert.equal(events.filter(x=>x[0]==='economy_sale')[1][2].source,'personal_wallet');

// Visitor tax affects the public checkout without changing the shop's base revenue.
assert.equal(mayor.setTax(G, 1, 15), true);
const random = Math.random;
try {
  Math.random = () => 0.05;
  assert.equal(a.payShop('city', b, 0, 0), false);
  assert.equal(b.economy.stock.berry_bun, 1);
  Math.random = () => 0.8;
  assert.equal(a.payShop('city', b, 0, 0), true);
  assert.equal(b.economy.stock.berry_bun, 0);
  assert.equal(b.rev, 12);
  assert.equal(G.coins, 112.6);
  assert.deepEqual([G.mayorV1.sales, G.mayorV1.declined, G.mayorV1.taxCents], [1, 1, 60]);
} finally {
  Math.random = random;
}

// At each site, the first road frontage is an isolated stub. Deliveries use the connected entrances.
const farm = { type: 'hay', trackingId: 'farm', x: 0, y: 2 };
const warehouse = { type: 'warehouse', trackingId: 'warehouse', x: 2, y: 2 };
const bakery = { type: 'mochibakery', trackingId: 'shop', x: 6, y: 2 };
const town = { buildings: [farm, warehouse, bakery], city: [], hay: 0, veg: 0, water: 0, time: 0 };
for (let i = 0; i < 16; i++) F.harvest(town, farm);
const roads = new Set(['0:1', '2:1', '6:1', '0:3', '6:3', ...Array.from({ length: 7 }, (_, x) => `${x}:4`)]);
const road = (map, x, y) => map === 'home' && roads.has(`${x}:${y}`);
const delivery = create(town, null, bakery, E, null, () => 9, () => [], () => false, () => {}, false, false, () => 1, 'home',
  () => {}, () => {}, () => {}, () => {}, S, (x, y) => x >= 0 && x < 40 && y >= 0 && y < 30, road, 40, 12, [5, 6],
  buildingType => buildingType === 'warehouse' ? 2 : 1, F, W, building => building.lvl || 1, mayor, new Intl.NumberFormat());
const storefront = W.site(town, warehouse, true);
assert.deepEqual(delivery.requestSupplies(warehouse, { hay: 4 }, storefront, W.capacity(warehouse)), { hay: 4 });
assert.deepEqual(S.state(town).active[0].route, [['home', 0, 3], ['home', 0, 4], ['home', 1, 4], ['home', 2, 4]]);
town.time = 4;
const roadTile = coords => road(...coords);
assert.equal(S.advance(town, town.buildings, town.time, roadTile, E, F, W, delivery.supplyRouteValid)[0].kind, 'supply_delivered');
assert.equal(storefront.stock.hay, 4);
const shop = E.state(bakery, true);
assert.deepEqual(delivery.requestSupplies(bakery, { hay: 4 }, shop, E.capacity(bakery), null, true), { hay: 4 });
assert.equal(S.state(town).active[0].sourceKind, 'warehouse');
assert.equal(storefront.stock.hay, 0);
assert.equal(S.advance(town, town.buildings, 8, roadTile, E, F, W, delivery.supplyRouteValid)[0].kind, 'supply_delivered');
assert.equal(shop.stock.hay, 4);
assert.equal(S.advance(town, town.buildings, 9, roadTile, E, F, W).length, 0);
assert.equal(town.hay + F.site(town, farm).stock + storefront.stock.hay + shop.stock.hay, 16);
for (let i = 0; i < 16; i++) F.harvest(town, farm);
assert.deepEqual(delivery.requestSupplies(warehouse, { hay: 4 }, storefront, W.capacity(warehouse)), { hay: 4 });
const invalidRoute = S.state(town).active[0];
invalidRoute.route = [invalidRoute.route[0], invalidRoute.route.at(-1)];
assert.equal(S.advance(town, town.buildings, 9, roadTile, E, F, W, delivery.supplyRouteValid)[0].kind, 'supply_returned');
assert.equal(town.hay + F.site(town, farm).stock + storefront.stock.hay + shop.stock.hay, 32);
console.log('Bakery integration checks passed');

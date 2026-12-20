'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const vm = require('node:vm');
const G = require('../assets/js/grocery-catalog');

const expectedCounts = {
  'Produce': 230, 'Meat & poultry': 82, 'Seafood': 43, 'Dairy & eggs': 108,
  'Plant-based foods': 37, 'Bakery': 77, 'Deli & meals': 62, 'Frozen foods': 129,
  'Grains & pasta': 91, 'Canned & jarred': 114, 'Sauces & oils': 91, 'Baking & spices': 140,
  'Breakfast & spreads': 48, 'Snacks': 83, 'Cookies & candy': 42, 'Beverages': 109, 'Baby & toddler': 24,
};
const rows = Object.entries(G.catalog);
const sha256 = value => createHash('sha256').update(JSON.stringify(value), 'utf8').digest('hex');
assert.equal(G.version, 1);
assert.deepEqual(G.departments, Object.keys(expectedCounts));
assert.equal(rows.length, 1510);
assert.deepEqual(G.source, {
  workbook: 'Grocery_Inventory.xlsx', sheet: 'Inventory', range: 'A5:D1514', rowCount: 1510, departmentCount: 17,
  categoryCount: 108, dataSha256: '5d858e4a5205d2b971afd60ddf944f9a5e740db562f4c63ef01b308f1a03ebc0',
});
assert.equal(sha256(rows.map(([,p]) => [p.name,p.department,p.category,p.unit,p.sourceRow])), G.source.dataSha256);
for (const object of [G,G.source,G.departments,G.departmentInfo,G.catalog]) assert.ok(Object.isFrozen(object));
const byName = new Map();
const composites = new Set();
const counts = {};
const categoryCount = new Set();
for (let i=0;i<rows.length;i++) {
  const [sku,p] = rows[i];
  assert.equal(p.sourceRow, i+5, 'source row order and original workbook row numbers are preserved');
  assert.ok([p.name,p.department,p.category,p.unit].every(value=>typeof value==='string'&&value.trim().length>0));
  assert.ok(Object.isFrozen(p) && Object.isFrozen(p.shops));
  const tuple = [p.department,p.category,p.name,p.unit];
  assert.ok(!composites.has(JSON.stringify(tuple)), 'source has no exact duplicate tuples');
  composites.add(JSON.stringify(tuple));
  const slug = p.name.normalize('NFKD').replace(/[^\x00-\x7F]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,14).replace(/_+$/g,'')||'item';
  assert.equal(sku, `grocery_${slug}_${sha256(tuple).slice(0,16)}`);
  assert.ok(sku.length<=40 && /^[a-z0-9_]+$/.test(sku));
  const previous = byName.get(p.name)||[];
  previous.push(sku);byName.set(p.name,previous);
  counts[p.department]=(counts[p.department]||0)+1;
  categoryCount.add(JSON.stringify([p.department,p.category]));
  assert.ok(Number.isInteger(p.price)&&p.price>=2&&p.price<=12);
  assert.equal(p.unitCost,Math.max(1,Math.ceil(p.price*.6)));
  assert.ok(Number.isInteger(p.stock)&&p.stock>=6&&p.stock<=12);
  assert.ok(Number.isInteger(p.reorderAt)&&p.reorderAt>0&&p.reorderAt<=p.stock);
  assert.ok(Number.isInteger(p.meals)&&p.meals>=0&&p.meals<=16);
  assert.ok(Number.isInteger(p.joy)&&p.joy>=0&&p.joy<=6);
  assert.equal(p.water,p.department==='Beverages'?16:0);
  if(p.water)assert.equal(p.meals,0);
  assert.deepEqual(p.shops,p.department==='Produce'?['store','misomarket','market','clover-produce-stand']:['store','misomarket']);
  const info=G.departmentInfo[p.department];
  assert.ok(Object.isFrozen(info)&&Object.isFrozen(info.categories)&&info.categories.includes(p.category));
  for (const field of ['ic','price','unitCost','stock','reorderAt','meals','joy','water']) assert.equal(p[field],info[field]);
}
assert.deepEqual(counts,expectedCounts);
assert.equal(categoryCount.size,108);
assert.equal(new Set(rows.map(([,p])=>p.category)).size,102);
assert.equal(rows.length-byName.size,41,'duplicate display names remain distinct SKUs');
for(const name of ['Strawberries','Spinach','Carrots','Green beans','Pineapple chunks','Lima beans']) {
  assert.ok(byName.get(name).length>1);
  assert.equal(new Set(byName.get(name)).size,byName.get(name).length);
}
for (const sku of ['berry_bun','hay_latte','ramen_bowl','veggie_basket','flower_bouquet']) assert.ok(!G.catalog[sku], 'keep the original unique five shop products separate');
assert.throws(()=>{G.catalog[rows[0][0]].price=99},TypeError);
assert.throws(()=>{G.catalog[rows[0][0]].shops.push('mochibakery')},TypeError);

const script = path.join(__dirname,'../assets/js/grocery-catalog.js');
const context=vm.createContext({});
vm.runInContext(readFileSync(script,'utf8'),context);
assert.equal(JSON.stringify(context.PigGroceryCatalog),JSON.stringify(G),'browser module and Node exports have identical catalog data');

if (process.argv[2]) {
  const result=spawnSync('python3',[path.join(__dirname,'import-grocery-catalog.py'),process.argv[2],'--check'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr||result.error?.message||'source-regeneration check failed');
  console.log(result.stdout.trim());
}
console.log('PASS grocery catalog: exact source rows, stable collision-free SKUs, game configuration, shop eligibility and browser parity');

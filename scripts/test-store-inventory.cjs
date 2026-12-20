const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '../assets/js/store-inventory.js'), 'utf8');
const context = vm.createContext({});
vm.runInContext(source, context);
const Store = context.PigStoreInventory;

const pigId = '10000000-0000-4000-8000-000000000001';
const shopId = '20000000-0000-4000-8000-000000000001';
const town = { coins: 100, pigLife: { residents: {} } };
const pig = { trackingId: pigId, coins: 20, meals: 50, joy: 70 };
const shop = { trackingId: shopId, type: 'mochibakery' };

const sale = Store.buy(town, pig, shop, 'berry_bun', '30000000-0000-4000-8000-000000000001');
assert.equal(sale.amount, 4);
assert.equal(pig.coins, 16);
assert.equal(Store.shopStock(town, shop)['berry_bun'], 5);
assert.equal(Store.pigBag(town, pig)['berry_bun'], 1);

const second = Store.buy(town, pig, shop, 'berry_bun');
assert.ok(second);
assert.equal(pig.coins, 12);
const used = Store.consume(town, pig, 'berry_bun');
assert.equal(used.meals, 25);
assert.equal(Store.pigBag(town, pig)['berry_bun'], 1);

console.log('store inventory: catalog, stock, personal bag, purchase and consumption passed');

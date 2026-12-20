const assert = require('node:assert/strict');
const Market = require('../assets/js/market-supplies.js');

const town = { coins: 40, hay: 0, water: 1, veg: 2 };
assert.deepEqual(Market.purchase(town, 'hay_bundle'), {
  productCode: 'hay_bundle', resource: 'hay', quantity: 5, amount: 10,
});
assert.deepEqual(town, { coins: 30, hay: 5, water: 1, veg: 2 });
assert.deepEqual(Market.purchase(town, 'water_bundle'), {
  productCode: 'water_bundle', resource: 'water', quantity: 5, amount: 6,
});
assert.deepEqual(Market.purchase(town, 'veg_bundle'), {
  productCode: 'veg_bundle', resource: 'veg', quantity: 3, amount: 12,
});
assert.deepEqual(town, { coins: 12, hay: 5, water: 6, veg: 5 });

for (const [invalidTown, product] of [
  [{ coins: 9, hay: 0 }, 'hay_bundle'],
  [{ coins: 10, hay: NaN }, 'hay_bundle'],
  [{ coins: Infinity, hay: 0 }, 'hay_bundle'],
  [{ coins: 20, hay: -1 }, 'hay_bundle'],
  [town, 'unknown_bundle'],
  [null, 'hay_bundle'],
]) {
  const before = invalidTown && { ...invalidTown };
  assert.equal(Market.purchase(invalidTown, product), null);
  assert.deepEqual(invalidTown, before);
}

const priced = { coins: 30, hay: 0, hayMarket: { version: 1, price: 2.75, day: 1, history: [] } };
assert.equal(Market.quote(priced, 'hay_bundle').price, 14);
assert.deepEqual(Market.purchase(priced, 'hay_bundle'), { productCode: 'hay_bundle', resource: 'hay', quantity: 5, amount: 14 });
assert.deepEqual([priced.coins, priced.hay], [16, 5]);
console.log('Market supply purchase checks passed');

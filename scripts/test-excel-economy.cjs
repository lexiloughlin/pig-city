'use strict';
const assert = require('node:assert/strict');
const economy = require('../assets/js/excel-economy');

global.localStorage = {
  value: null,
  getItem(key) { return key === economy.featureKey ? this.value : null; },
  setItem(key, value) { if (key === economy.featureKey) this.value = value; },
  removeItem(key) { if (key === economy.featureKey) this.value = null; }
};

assert.equal(economy.enabled(), false);
assert.equal(economy.setEnabled(true), true);

const bakery = { type: 'mochibakery', trackingId: '40000000-0000-4000-8000-000000000002' };
const shipment = economy.restock(bakery, 100);
assert.equal(shipment.route, 'S002-FOOD');
assert.equal(shipment.vehicle, 'Food cart');
assert.equal(economy.restock(bakery, 101), null);
assert.equal(economy.advanceShipment(bakery, 109), null);
const received = economy.advanceShipment(bakery, 110);
assert.equal(received.quantity, 12);
assert.equal(economy.state(bakery).ingredients.strawberryFilling, 12);

const batch = economy.startProduction(bakery, 110);
assert.equal(batch.recipe, 'R018');
assert.equal(batch.quantity, 12);
assert.equal(economy.completeProduction(bakery, 144), null);
const produced = economy.completeProduction(bakery, 145);
assert.equal(produced.quantity, 12);
assert.equal(economy.state(bakery).stock, 12);

const citizen = { coins: 20 };
const receipt = economy.sell(bakery, citizen);
assert.equal(receipt.productExternalId, 'P01511');
assert.equal(receipt.amount, 6);
assert.equal(citizen.coins, 14);
assert.equal(citizen.excelInventory.strawberry_cupcake, 1);
assert.equal(economy.state(bakery).stock, 11);
assert.equal(economy.state(bakery).sold, 1);
assert.equal(economy.state(bakery).revenue, 6);

assert.equal(economy.sell(bakery, { coins: 5 }), null);
console.log('PASS Excel economy vertical slice: feature flag, food-cart receipt, R018 batch, P01511 purchase, citizen bag and bakery accounting');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '../assets/js/pig-life.js'), 'utf8');
const context = vm.createContext({});
vm.runInContext(source, context);
const PigLife = context.PigLife;

const pigId1 = '10000000-0000-4000-8000-000000000001';
const pigId2 = '10000000-0000-4000-8000-000000000002';
const propertyId = '20000000-0000-4000-8000-000000000001';
const town = {
  coins: 20,
  pigs: [{ id: 1, trackingId: pigId1 }, { id: 2, trackingId: pigId2 }],
};
const home = { trackingId: propertyId, lvl: 1, lvl2: 1 };

const assignments = PigLife.reconcile(town, [home], () => 2, [], new Set());
assert.equal(assignments.length, 2);
assert.equal(assignments[0].propertyTrackingId, propertyId);

PigLife.upkeep(town, [home], 1);
const upkeep = town.households.upkeep[0];
assert.equal(upkeep.cleanliness, 97);
assert.equal(upkeep.maintenance, 99);
assert.equal(upkeep.taxOwedCoins, 3);

PigLife.generateChores(town, [home], 1);
assert.equal(town.households.chores.length, 2);
const firstChore = PigLife.completeChore(town, town.pigs[0], '2026-12-20T00:00:00Z');
assert.ok(firstChore.completed);
assert.equal(town.households.upkeep[0].cleanliness, 100);

town.lastHouseholdTaxDay = 1;
const paid = PigLife.payPropertyTax(town, propertyId);
assert.equal(paid, 3);
assert.equal(town.coins, 17);
assert.equal(town.households.upkeep[0].taxOwedCoins, 0);

console.log('household runtime: assignments, upkeep, chores and taxes passed');

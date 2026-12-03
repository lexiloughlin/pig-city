'use strict';
const assert = require('node:assert/strict');
const mayor = require('../assets/js/mayor-dashboard.js');
const farms = require('../assets/js/farm-economy.js');
const warehouses = require('../assets/js/warehouse-economy.js');
const bakery = require('../assets/js/business-economy.js');
const supply = require('../assets/js/supply-logistics.js');

const bakerySite = { type: 'mochibakery', trackingId: 'bakery', x: 10, y: 1, map: 'city', slots: 2, name: 'Mochi Bakery' };
const warehouseSite = { type: 'warehouse', trackingId: 'warehouse', x: 7, y: 1, name: 'Warehouse' };
const farmSite = { type: 'hay', trackingId: 'farm', x: 4, y: 1 };
const buildings = [bakerySite, warehouseSite, farmSite,
  { type: 'cafe', x: 10, y: 1, slots: 1, name: 'Café' }, { type: 'library', x: 12, y: 1, slots: 2 }];
const inputs = { buildings, housingCapacity: 3, slotsOf: b => b.slots, businessName: b => b.name, farms, warehouses, bakery, supply };
const town = {
  pigs: [{ age: 100, joy: 70, job: { x: 10, y: 1, map: 'city' } }, { age: 110, joy: 90, job: { x: 10, y: 1 } },
    { age: 80, joy: 110, job: { x: 12, y: 1 } }, { age: 110, job: { x: 1, y: 1 } }],
  coins: 31.5, hay: 8.5, water: 12, veg: 4, jd: { total: 6 }, stats: { built: 4, ups: 1 }
};

const legacy = structuredClone(town);
const first = mayor.summarize(town, inputs);
assert.deepEqual(town, legacy, 'opening the dashboard must not write optional beta state');
assert.deepEqual([first.population, first.happiness, first.adults, first.employed, first.vacancies], [4, 80, 3, 2, 3]);
assert.deepEqual([first.housingUsed, first.housingCapacity, first.unhoused], [3, 3, 1]);
assert.deepEqual([first.coins, first.jobEarningsToday, first.builds, first.upgrades], [31.5, 6, 4, 1]);
assert.deepEqual(first.businesses, [
  { name: 'Café', sites: 1, assigned: 1, vacancies: 0 },
  { name: 'Mochi Bakery', sites: 1, assigned: 1, vacancies: 1 },
  { name: 'Warehouse', sites: 1, assigned: 0, vacancies: 0 }
]);
assert.equal(first.economy.enabled, false);

town.economyBeta = true;
for (let i = 0; i < 16; i++) farms.harvest(town, farmSite);
assert.equal(warehouses.receive(town, warehouseSite, 'hay', 3), true);
assert.ok(supply.dispatch(town, farmSite, warehouseSite, 'hay', 2, [['home', 4, 0]], 0, 3, 24, farms, warehouses));
const kitchen = bakery.state(bakerySite, true);
Object.assign(kitchen.stock, { hay: 3, veg: 1, water: 1, berry_bun: 2 });
assert.ok(bakery.start(bakerySite, 0));
const checkpoint = JSON.stringify({ town, buildings });
const active = mayor.summarize(town, inputs);
assert.equal(JSON.stringify({ town, buildings }), checkpoint, 'reporting checked-in stock, batches, and shipments must be read-only');
assert.deepEqual(active.resources.hay, { town: 20.5, farms: 2, warehouses: 3, bakeries: 1, transit: 2 });
assert.deepEqual(active.economy, { enabled: true, inTransit: 1, bakeryCount: 1, baking: 1, buns: 2, shipmentsAvailable: true });

const empty = mayor.summarize({ pigs: [], economyBeta: true, supplyV1: { version: 9 } }, { ...inputs, buildings: [], housingCapacity: 0 });
assert.equal(empty.economy.shipmentsAvailable, false);
assert.equal(empty.happiness, null);
assert.equal(empty.resources.hay.town, null);
assert.equal(empty.coins, null);
console.log('Mayor dashboard checks passed');

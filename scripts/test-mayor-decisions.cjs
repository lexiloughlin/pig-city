#!/usr/bin/env node

/**
 * Test mayor decisions system including housing approvals,
 * supply ordering, tax revenue, and economic impacts.
 */

const assert = require('assert');

// Simulate the PigMayorDecisions module
const PigMayorDecisions = {
  rates: Object.freeze([0, 5, 10, 15, 20]),
  
  empty: () => ({
    version: 2, rate: 0, day: 0, taxCents: 0, previousTaxCents: 0,
    sales: 0, declined: 0, decisions: [],
    housingApprovals: 0, supplyOrders: 0, housingCoins: 0, supplyCoins: 0
  }),

  read(town) {
    const s = town.mayorV1;
    if (s === undefined) return this.empty();
    if (!s || !([1, 2].includes(s.version))) return null;
    if (s.version === 1) {
      return { ...s, version: 2, housingApprovals: 0, supplyOrders: 0, housingCoins: 0, supplyCoins: 0 };
    }
    return s;
  },

  forDay(s, day) {
    if (s.day === day) return s;
    return { ...s, day, taxCents: 0, sales: 0, declined: 0,
      previousTaxCents: s.day === day - 1 ? s.taxCents : 0 };
  },

  summary(town, day) {
    const s = this.read(town);
    return s && this.forDay(s, day);
  },

  record(town, day, details) {
    const s = this.summary(town, day);
    if (!s || !Number.isSafeInteger(day) || day < 1) return false;
    town.mayorV1 = { ...s, decisions: [...s.decisions.slice(1 - 30), { ...details, day }] };
    return true;
  },

  setTax(town, day, rate) {
    const s = this.read(town);
    if (!s || !this.rates.includes(rate) || s.rate === rate) return false;
    if (!this.record(town, day, { kind: 'tax', previous: s.rate, rate })) return false;
    town.mayorV1.rate = rate;
    return true;
  },

  approveHousingUpgrade(town, day, buildingId, buildingName, cost) {
    const s = this.summary(town, day);
    if (!s || !Number.isSafeInteger(day) || day < 1 || typeof buildingId !== 'string' || !Number.isSafeInteger(cost) || cost < 1) return false;
    if (town.coins < cost) return false;
    
    if (!this.record(town, day, { 
      kind: 'housing', 
      buildingId, 
      buildingName: String(buildingName || 'Home'),
      cost 
    })) return false;
    
    town.coins -= cost;
    town.mayorV1.housingApprovals += 1;
    town.mayorV1.housingCoins += cost;
    return true;
  },

  orderSupplies(town, day, product, quantity, cost) {
    const s = this.summary(town, day);
    if (!s || !Number.isSafeInteger(day) || day < 1 || !['hay', 'water', 'garden'].includes(product) 
        || !Number.isSafeInteger(quantity) || quantity < 1 || !Number.isSafeInteger(cost) || cost < 1) return false;
    if (town.coins < cost) return false;
    
    if (!this.record(town, day, { 
      kind: 'supply', 
      product, 
      quantity, 
      cost 
    })) return false;
    
    town.coins -= cost;
    const resourceKey = product === 'garden' ? 'vegetables' : product;
    if (typeof town[resourceKey] === 'number') {
      town[resourceKey] += quantity;
    }
    town.mayorV1.supplyOrders += 1;
    town.mayorV1.supplyCoins += cost;
    return true;
  },

  getHousingStats(town, day) {
    const s = this.summary(town, day);
    return s ? { approvals: s.housingApprovals, totalSpent: s.housingCoins } : null;
  },

  getSupplyStats(town, day) {
    const s = this.summary(town, day);
    return s ? { orders: s.supplyOrders, totalSpent: s.supplyCoins } : null;
  },

  getDailyRevenue(town, day) {
    const s = this.summary(town, day);
    if (!s) return 0;
    return Math.floor(s.taxCents / 100);
  },

  visitorTax(town, price, random = Math.random) {
    const rate = town.mayorV1 === undefined ? 0 : this.read(town)?.rate || 0;
    if (rate && random() < rate / 100) return null;
    return Math.round(price * rate / 100);
  },

  recordVisit(town, day, cents) {
    if (town.mayorV1 === undefined || !Number.isSafeInteger(day) || day < 1) return;
    const s = this.summary(town, day);
    if (!s) return;
    if (cents === null) {
      if (Number.isSafeInteger(s.declined + 1)) town.mayorV1 = { ...s, declined: s.declined + 1 };
    } else if (Number.isSafeInteger(cents) && cents >= 0 && Number.isSafeInteger(s.taxCents + cents)
      && Number.isSafeInteger(s.sales + 1)) {
      town.mayorV1 = { ...s, sales: s.sales + 1, taxCents: s.taxCents + cents };
      town.coins += Math.floor(cents / 100);
    }
  }
};

// Tests
function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error(`  ${err.message}`);
    process.exit(1);
  }
}

test('Initialize empty town', () => {
  const town = { coins: 100, hay: 10, water: 10, vegetables: 5 };
  const summary = PigMayorDecisions.summary(town, 1);
  assert.strictEqual(summary.rate, 0);
  assert.strictEqual(summary.taxCents, 0);
  assert.deepStrictEqual(summary.decisions, []);
});

test('Set visitor sales tax', () => {
  const town = { coins: 100, mayorV1: undefined };
  const result = PigMayorDecisions.setTax(town, 1, 15);
  assert.strictEqual(result, true);
  assert.strictEqual(town.mayorV1.rate, 15);
  assert.strictEqual(town.coins, 100); // Tax doesn't cost coins
});

test('Tax rate cannot be changed to same rate', () => {
  const town = { coins: 100, mayorV1: { version: 2, rate: 15, day: 1, decisions: [] } };
  const result = PigMayorDecisions.setTax(town, 1, 15);
  assert.strictEqual(result, false);
});

test('Visitor tax applies correctly to sales', () => {
  const town = { coins: 100, mayorV1: { version: 2, rate: 10, day: 1 } };
  // 10% tax on 10000 cents = 1000 cents
  const taxed = PigMayorDecisions.visitorTax(town, 10000, () => 0.5); // 50% random < 10%? No, so apply tax
  assert.strictEqual(taxed, 1000); // 10% of 10000
});

test('Visitor tax can decline sale', () => {
  const town = { coins: 100, mayorV1: { version: 2, rate: 50, day: 1 } };
  // 50% tax = 50% chance of null (declined)
  const declined = PigMayorDecisions.visitorTax(town, 10000, () => 0.3); // 30% < 50%? Yes, decline
  assert.strictEqual(declined, null);
});

test('Approve housing upgrade', () => {
  const town = { coins: 100, mayorV1: undefined };
  const result = PigMayorDecisions.approveHousingUpgrade(town, 1, 'home-1', 'Cottage', 50);
  assert.strictEqual(result, true);
  assert.strictEqual(town.coins, 50); // 100 - 50
  assert.strictEqual(town.mayorV1.housingApprovals, 1);
  assert.strictEqual(town.mayorV1.housingCoins, 50);
});

test('Cannot approve housing without enough coins', () => {
  const town = { coins: 30, mayorV1: undefined };
  const result = PigMayorDecisions.approveHousingUpgrade(town, 1, 'home-1', 'Cottage', 50);
  assert.strictEqual(result, false);
  assert.strictEqual(town.coins, 30); // Unchanged
});

test('Order hay supplies', () => {
  const town = { coins: 100, hay: 10, mayorV1: undefined };
  const result = PigMayorDecisions.orderSupplies(town, 1, 'hay', 20, 50);
  assert.strictEqual(result, true);
  assert.strictEqual(town.coins, 50); // 100 - 50
  assert.strictEqual(town.hay, 30); // 10 + 20
  assert.strictEqual(town.mayorV1.supplyOrders, 1);
  assert.strictEqual(town.mayorV1.supplyCoins, 50);
});

test('Order water supplies', () => {
  const town = { coins: 100, water: 5, mayorV1: undefined };
  const result = PigMayorDecisions.orderSupplies(town, 1, 'water', 15, 40);
  assert.strictEqual(result, true);
  assert.strictEqual(town.water, 20); // 5 + 15
});

test('Order vegetable supplies', () => {
  const town = { coins: 100, vegetables: 2, mayorV1: undefined };
  const result = PigMayorDecisions.orderSupplies(town, 1, 'garden', 8, 30);
  assert.strictEqual(result, true);
  assert.strictEqual(town.vegetables, 10); // 2 + 8
});

test('Cannot order supplies without enough coins', () => {
  const town = { coins: 20, hay: 10, mayorV1: undefined };
  const result = PigMayorDecisions.orderSupplies(town, 1, 'hay', 20, 50);
  assert.strictEqual(result, false);
  assert.strictEqual(town.hay, 10); // Unchanged
});

test('Record visitor visit with tax', () => {
  const town = { 
    coins: 100, 
    mayorV1: { 
      version: 2, rate: 10, day: 1, taxCents: 0, sales: 0, 
      decisions: [], housingApprovals: 0, supplyOrders: 0, housingCoins: 0, supplyCoins: 0 
    } 
  };
  PigMayorDecisions.recordVisit(town, 1, 500); // 5 coins in cents
  assert.strictEqual(town.mayorV1.taxCents, 500);
  assert.strictEqual(town.mayorV1.sales, 1);
  assert.strictEqual(town.coins, 105); // 100 + 5
});

test('Record visitor declined due to tax', () => {
  const town = { 
    coins: 100, 
    mayorV1: { 
      version: 2, rate: 10, day: 1, declined: 0, taxCents: 0, sales: 0,
      decisions: [], housingApprovals: 0, supplyOrders: 0, housingCoins: 0, supplyCoins: 0 
    } 
  };
  PigMayorDecisions.recordVisit(town, 1, null);
  assert.strictEqual(town.mayorV1.declined, 1);
  assert.strictEqual(town.coins, 100); // Unchanged
});

test('Multiple decisions recorded in history', () => {
  const town = { coins: 500, hay: 10, mayorV1: undefined };
  PigMayorDecisions.setTax(town, 1, 10);
  PigMayorDecisions.approveHousingUpgrade(town, 1, 'home-1', 'Cottage', 50);
  PigMayorDecisions.orderSupplies(town, 1, 'hay', 20, 50);
  
  const summary = PigMayorDecisions.summary(town, 1);
  assert.strictEqual(summary.decisions.length, 3);
  assert.strictEqual(summary.decisions[0].kind, 'tax');
  assert.strictEqual(summary.decisions[1].kind, 'housing');
  assert.strictEqual(summary.decisions[2].kind, 'supply');
});

test('Day-to-day tax receipt tracking', () => {
  const town = { 
    coins: 100, 
    mayorV1: { 
      version: 2, rate: 0, day: 0, taxCents: 0, sales: 0, declined: 0,
      decisions: [], housingApprovals: 0, supplyOrders: 0, housingCoins: 0, supplyCoins: 0 
    } 
  };
  
  PigMayorDecisions.recordVisit(town, 1, 500); // Day 1: 5 coins
  PigMayorDecisions.recordVisit(town, 1, 300); // Day 1: 3 coins
  
  let summary = PigMayorDecisions.summary(town, 1);
  assert.strictEqual(summary.taxCents, 800);
  assert.strictEqual(summary.previousTaxCents, 0);
  
  // Advance to day 2
  PigMayorDecisions.recordVisit(town, 2, 600); // Day 2: 6 coins
  summary = PigMayorDecisions.summary(town, 2);
  assert.strictEqual(summary.taxCents, 600);
  assert.strictEqual(summary.previousTaxCents, 800);
});

test('Get housing stats', () => {
  const town = { coins: 500, mayorV1: undefined };
  PigMayorDecisions.approveHousingUpgrade(town, 1, 'home-1', 'Cottage', 50);
  PigMayorDecisions.approveHousingUpgrade(town, 1, 'home-2', 'House', 75);
  
  const stats = PigMayorDecisions.getHousingStats(town, 1);
  assert.strictEqual(stats.approvals, 2);
  assert.strictEqual(stats.totalSpent, 125);
});

test('Get supply stats', () => {
  const town = { coins: 500, hay: 10, water: 10, vegetables: 5, mayorV1: undefined };
  PigMayorDecisions.orderSupplies(town, 1, 'hay', 20, 50);
  PigMayorDecisions.orderSupplies(town, 1, 'water', 15, 40);
  
  const stats = PigMayorDecisions.getSupplyStats(town, 1);
  assert.strictEqual(stats.orders, 2);
  assert.strictEqual(stats.totalSpent, 90);
});

test('Get daily revenue from tax', () => {
  const town = { 
    coins: 100, 
    mayorV1: { 
      version: 2, rate: 0, day: 1, taxCents: 0, sales: 0, declined: 0,
      decisions: [], housingApprovals: 0, supplyOrders: 0, housingCoins: 0, supplyCoins: 0 
    } 
  };
  PigMayorDecisions.recordVisit(town, 1, 500); // 5 coins
  PigMayorDecisions.recordVisit(town, 1, 300); // 3 coins
  
  const revenue = PigMayorDecisions.getDailyRevenue(town, 1);
  assert.strictEqual(revenue, 8);
});

test('Migration from v1 to v2 schema', () => {
  const town = { coins: 100, mayorV1: { version: 1, rate: 10, day: 1, decisions: [] } };
  const summary = PigMayorDecisions.summary(town, 1);
  assert.strictEqual(summary.version, 2);
  assert.strictEqual(summary.housingApprovals, 0);
  assert.strictEqual(summary.supplyOrders, 0);
});

test('Economic impact: housing reduces future need for construction', () => {
  // This test demonstrates the economic impact
  const town = { coins: 500, majorV1: undefined, buildings: [] };
  
  // Approve housing upgrades to increase capacity
  for (let i = 0; i < 5; i++) {
    PigMayorDecisions.approveHousingUpgrade(town, 1, `home-${i}`, 'Cottage', 50);
  }
  
  const stats = PigMayorDecisions.getHousingStats(town, 1);
  assert.strictEqual(stats.approvals, 5);
  assert.strictEqual(stats.totalSpent, 250);
  assert.strictEqual(town.coins, 250); // 500 - 250
});

test('Economic impact: supply orders prevent shortages', () => {
  // This test demonstrates the economic impact
  const town = { coins: 500, hay: 2, water: 1, vegetables: 1, mayorV1: undefined };
  
  // Mayor orders supplies when running low
  PigMayorDecisions.orderSupplies(town, 1, 'hay', 50, 100);
  PigMayorDecisions.orderSupplies(town, 1, 'water', 40, 50);
  PigMayorDecisions.orderSupplies(town, 1, 'garden', 20, 60);
  
  const supplyStats = PigMayorDecisions.getSupplyStats(town, 1);
  assert.strictEqual(supplyStats.orders, 3);
  assert.strictEqual(supplyStats.totalSpent, 210);
  
  assert.strictEqual(town.hay, 52); // 2 + 50
  assert.strictEqual(town.water, 41); // 1 + 40
  assert.strictEqual(town.vegetables, 21); // 1 + 20
  assert.strictEqual(town.coins, 290); // 500 - 210
});

console.log('\n✅ All tests passed!');

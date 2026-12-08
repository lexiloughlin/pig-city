'use strict';
const assert = require('node:assert/strict');
const G = require('../assets/js/power-grid.js');
const mk = (id, type, kw, priority) => ({ id, type, kw, priority });
const gas = () => G.plantsOf([{ type: 'gasplant' }]), solar = () => G.plantsOf([{ type: 'solarfarm' }]), battery = () => G.plantsOf([{ type: 'batterybank' }]);

// supply > demand: no shortfall, nothing shed
let g = G.newGrid(1);
let r = G.step(g, { loads: [mk('h1', 'hutch', 2, 2)], plants: gas(), hour: 12, day: 1 });
assert.equal(r.reading.shortfall_kw, 0); assert.equal(r.shed.size, 0);

// supply < demand: lowest priority sheds first, protected stays on
g = G.newGrid(1);
const loads = [mk('hosp', 'hospital', 6, 1), mk('home', 'hutch', 20, 2), mk('shop', 'cafe', 20, 3), mk('lamp', 'lantern', 20, 4)];
r = G.step(g, { loads, plants: [], hour: 19, day: 1 }); // 30 kW connection only, demand = 66 * 1.25
assert(r.reading.shortfall_kw > 0);
assert(r.shed.has('lamp') && r.shed.has('shop')); assert(!r.shed.has('hosp'), 'protected load stays on');
assert.equal(r.started.length, r.shed.size);
r = G.step(g, { loads: [mk('hosp', 'hospital', 6, 1)], plants: [], hour: 3, day: 1 });
assert.equal(r.ended.length, 3, 'outages end when supply returns');

// battery shifts daytime solar surplus into the evening
g = G.newGrid(1); const plants = [...solar(), ...battery()];
const noon = G.step(g, { loads: [mk('h', 'hutch', 2, 2)], plants, hour: 12, day: 1 });
assert(noon.reading.battery_kwh > 0, 'surplus charges the battery');
const before = g.battery_kwh; const night = G.step(g, { loads: [mk('big', 'cafe', 60, 3)], plants, hour: 20, day: 1 });
assert(g.battery_kwh < before, 'battery discharges at night'); assert(night.reading.shortfall_kw < 60 * 1.25 - 30, 'battery covers part of the gap');

// zero loads: no divide-by-zero
g = G.newGrid(1); r = G.step(g, { loads: [], plants: [], hour: 8, day: 1 }); const s = G.endDay(g, { plants: [], day: 1 });
assert.equal(s.reserve_margin, null);

// 30 simulated days: money conserved, no negatives, late bills retried
const treasuryStart = 5000 * 100; let treasury = treasuryStart;
g = G.newGrid(1); const stock = G.plantsOf([{ type: 'gasplant' }, { type: 'solarfarm' }, { type: 'batterybank' }]);
const town = Array.from({ length: 40 }, (_, i) => mk('b' + i, i < 12 ? 'hutch' : 'cafe', i < 12 ? 2 : 3, i < 12 ? 2 : 3));
const total0 = G.heldCents(g, treasury);
let billed = 0;
for (let day = 1; day <= 30; day++) {
  for (let hour = 0; hour < 24; hour++) G.step(g, { loads: town, plants: stock, hour, day });
  G.endDay(g, { plants: stock, day });
  if ((day - g.last_bill_day) >= G.CONFIG.billing_days) { const b = G.bill(g, { day, treasuryCents: treasury }); treasury -= b.paid_cents; billed += b.paid_cents; assert(b.paid_cents <= b.total_cents); }
  assert(treasury >= 0 && g.utility_cents >= 0 && g.supplier_cents >= 0 && g.late_cents >= 0 && g.battery_kwh >= -1e-9, 'no negative balances');
  assert.equal(G.heldCents(g, treasury), total0, 'money is conserved every day');
}
assert(billed > 0, 'bills were collected after the grace period'); assert.equal(g.treasury_paid_cents, billed);
// grace period: the first period is free
const gg = G.newGrid(1); gg.kwh = { x: 1000 }; assert.equal(G.bill(gg, { day: 2, treasuryCents: 1e6 }).total_cents, 0);
// a broke treasury makes a late amount, not a crash or a negative
const poor = G.newGrid(1); poor.kwh = { x: 100000 }; const pb = G.bill(poor, { day: 20, treasuryCents: 300 });
assert.equal(pb.paid_cents, 300); assert(pb.late_cents > 0);
// the utility cannot pay plants more than it holds; the rest is owed
const u = G.newGrid(1); u.utility_cents = 500; const e = G.endDay(u, { plants: gas(), day: 1 });
assert.equal(e.plant_cost_paid_cents, 500); assert.equal(u.owed_cents, 1300); assert.equal(u.utility_cents, 0);
// wind is repeatable
assert.equal(G.windFactor(7), G.windFactor(7)); assert(G.windFactor(7) >= .3 && G.windFactor(7) <= .9);
console.log('PASS Power grid: no outage when supplied, priority shedding with protected loads, battery shift, zero loads, 30-day conservation with no negatives, grace period, late bills, owed plant costs');

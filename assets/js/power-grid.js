/* Power grid and utility bills (opt-in per town).
 *
 * Plants supply kilowatts, buildings draw kilowatts, and a bill each billing period pays the utility, which pays the
 * plants' running costs. The engine is pure: it reads a town's buildings and a small saved state (`town.grid`) and
 * never touches a town that has not turned the grid on.
 *
 * Money is whole cents and is conserved: bill payments move coins from the town treasury to the utility's balance;
 * plant running costs move the utility's balance to the supplier account. coins + utility + supplier never changes
 * except by those transfers. An unpaid bill becomes a "late" amount that is retried, never a negative balance.
 *
 * Values live in CONFIG (and the energy_sources seed in supabase/migrations/20261208090000_power_grid.sql); tune them there.
 * Game "month": the game year is 12 days, so a billing period is one season (3 game days).
 */
(function (root) {
  'use strict';
  const CONFIG = {
    sources: {
      gas:     { name: 'Gas plant',    building: 'gasplant',     build_cost: 600, capacity_kw: 120, storage_kwh: 0,   daily_cost: 18, pollution: 2, pattern: 'steady' },
      solar:   { name: 'Solar farm',   building: 'solarfarm',    build_cost: 450, capacity_kw: 80,  storage_kwh: 0,   daily_cost: 4,  pollution: 0, pattern: 'day' },
      wind:    { name: 'Wind farm',    building: 'windfarm',     build_cost: 500, capacity_kw: 70,  storage_kwh: 0,   daily_cost: 5,  pollution: 0, pattern: 'weather' },
      battery: { name: 'Battery bank', building: 'batterybank',  build_cost: 350, capacity_kw: 0,   storage_kwh: 150, daily_cost: 3,  pollution: 0, pattern: 'storage' },
      biomass: { name: 'Hay biomass',  building: 'biomassplant', build_cost: 400, capacity_kw: 60,  storage_kwh: 0,   daily_cost: 10, pollution: 1, pattern: 'steady' }
    },
    town_connection_kw: 30,      // a small baseline so a town with no plant is never soft-locked
    bill_rate_cents_per_kwh: 1,  // 0.01 coin per kWh
    billing_days: 3,
    grace_days: 3,               // free period after turning the grid on
    hours_per_day: 24
  };
  const BY_BUILDING = Object.fromEntries(Object.entries(CONFIG.sources).map(([code, s]) => [s.building, code]));
  const HOME = new Set(['hutch', 'townhouse', 'beachhome', 'pigmansion']);
  const PROTECTED = new Set(['hospital', 'townhall']);
  const NO_DRAW = new Set(['tree', 'citytree', 'flowers', 'bench', 'hedge', 'planter', 'mailbox', 'blossom', 'statue', 'road', 'path']);
  const LEVEL = [1, 1.5, 2];

  // priority 1 protected, 2 homes, 3 shops and jobs, 4 everything else (decor first to go)
  function profile(b, hasJob, isShop) {
    if (NO_DRAW.has(b.type) || BY_BUILDING[b.type]) return { kw: 0, priority: 4 };
    const lv = LEVEL[(b.lvl || 1) - 1] || 1;
    if (PROTECTED.has(b.type)) return { kw: 6 * lv, priority: 1 };
    if (HOME.has(b.type)) return { kw: 2 * lv, priority: 2 };
    if (hasJob || isShop) return { kw: 3 * lv, priority: 3 };
    return { kw: .5 * lv, priority: 4 };
  }
  // evening peak, quiet night
  function hourFactor(hour) { const h = ((hour % 24) + 24) % 24; return h >= 17 && h < 22 ? 1.25 : h >= 22 || h < 5 ? .5 : h < 8 ? .9 : .8; }
  function sun(hour) { const h = ((hour % 24) + 24) % 24; return h < 6 || h > 18 ? 0 : Math.sin((h - 6) / 12 * Math.PI); }
  function windFactor(day) { let x = (day * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; return .3 + .6 * ((x % 1000) / 1000); } // repeatable per day

  function newGrid(day) {
    return { v: 1, on: true, since_day: day, battery_kwh: 0, utility_cents: 0, supplier_cents: 0, late_cents: 0, treasury_paid_cents: 0,
      hour_index: null, last_day_paid: day, last_bill_day: day, kwh: {}, outages: {}, readings: [], day_acc: { n: 0, supply: 0, demand: 0, short: 0 } };
  }
  const plantsOf = buildings => buildings.filter(b => BY_BUILDING[b.type]).map(b => ({ b, ...CONFIG.sources[BY_BUILDING[b.type]], code: BY_BUILDING[b.type] }));

  // One game hour. loads: [{id, type, kw, priority}] (kw is the base draw; hour factor is applied here).
  function step(grid, { loads, plants, hour, day }) {
    const gen = CONFIG.town_connection_kw + plants.reduce((s, p) => s + (p.pattern === 'steady' ? p.capacity_kw : p.pattern === 'day' ? p.capacity_kw * sun(hour) : p.pattern === 'weather' ? p.capacity_kw * windFactor(day) : 0), 0);
    const cap = plants.reduce((s, p) => s + p.storage_kwh, 0);
    const demands = loads.map(l => ({ ...l, want: l.kw * hourFactor(hour) })), demand = demands.reduce((s, l) => s + l.want, 0);
    let supply = gen, short = 0, charge = 0, discharge = 0;
    if (gen >= demand) { charge = Math.min(gen - demand, cap - grid.battery_kwh); grid.battery_kwh += charge; }
    else { discharge = Math.min(demand - gen, grid.battery_kwh); grid.battery_kwh -= discharge; supply = gen + discharge; short = Math.max(0, demand - supply); }
    // shed lowest priority first (highest number), protected (1) last
    const shed = new Set();
    if (short > 1e-9) { let need = short; for (const l of [...demands].sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))) { if (need <= 1e-9 || l.priority === 1) break; shed.add(l.id); need -= l.want; } }
    const served = demands.filter(l => !shed.has(l.id));
    for (const l of served) grid.kwh[l.id] = (grid.kwh[l.id] || 0) + l.want;
    const started = [], ended = [];
    for (const l of demands) if (shed.has(l.id) && grid.outages[l.id] === undefined) { grid.outages[l.id] = day; started.push(l); }
    // an outage ends when the building is served again, or when the building no longer exists
    for (const id of Object.keys(grid.outages)) if (!shed.has(id)) { const l = demands.find(x => x.id === id); delete grid.outages[id]; ended.push(l || { id, type: null }); }
    const reading = { day, hour, supply_kw: round(supply), demand_kw: round(demand), shortfall_kw: round(short), battery_kwh: round(grid.battery_kwh), shed: shed.size };
    const a = grid.day_acc; a.n++; a.supply += supply; a.demand += demand; a.short = Math.max(a.short, short);
    return { reading, started, ended, shed };
  }
  const round = n => Math.round(n * 100) / 100;

  // Once per game day: plants are paid by the utility. Cost the utility cannot cover stays owed (carried) and is
  // never created from nothing. Returns the day summary.
  function endDay(grid, { plants, day }) {
    const cost = plants.reduce((s, p) => s + p.daily_cost * 100, 0) + (grid.owed_cents || 0);
    const pay = Math.min(cost, grid.utility_cents);
    grid.utility_cents -= pay; grid.supplier_cents += pay; grid.owed_cents = cost - pay;
    const a = grid.day_acc, avgS = a.n ? a.supply / a.n : 0, avgD = a.n ? a.demand / a.n : 0;
    const pollution = plants.reduce((s, p) => s + p.pollution, 0);
    const summary = { day, supply_kw_avg: round(avgS), demand_kw_avg: round(avgD), peak_shortfall_kw: round(a.short), reserve_margin: avgD > 0 ? round((avgS - avgD) / avgD) : null, pollution, plant_cost_paid_cents: pay, plant_cost_owed_cents: grid.owed_cents };
    grid.day_acc = { n: 0, supply: 0, demand: 0, short: 0 };
    grid.readings.push(summary); if (grid.readings.length > 60) grid.readings.shift();
    return summary;
  }
  // End of a billing period: every drawing building gets a bill for the kWh it actually received. The treasury pays what it
  // can (whole cents); the rest is a late amount that is collected first next period. During the grace period nothing is billed.
  function bill(grid, { day, treasuryCents, names = {} }) {
    const inGrace = day < grid.since_day + CONFIG.grace_days;
    // Cost recovery: when the utility still owes its plants, the rate rises (never above 5x the base rate) so bills fund the plants.
    const totalKwh = Object.values(grid.kwh).reduce((s, k) => s + k, 0), base = CONFIG.bill_rate_cents_per_kwh;
    const rate = totalKwh > 0 ? Math.min(5 * base, Math.max(base, (grid.owed_cents || 0) / totalKwh)) : base;
    const bills = Object.entries(grid.kwh).filter(([, kwh]) => kwh > 0).map(([id, kwh]) => ({ id, kwh: round(kwh), amount_cents: inGrace ? 0 : Math.round(kwh * rate) }));
    grid.kwh = {};
    const total = bills.reduce((s, b) => s + b.amount_cents, 0) + grid.late_cents;
    const paid = Math.max(0, Math.min(total, Math.floor(treasuryCents)));
    grid.utility_cents += paid; grid.treasury_paid_cents += paid; grid.late_cents = total - paid; grid.last_bill_day = day;
    return { day, rate_cents_per_kwh: round(rate), bills, total_cents: total, paid_cents: paid, late_cents: grid.late_cents, in_grace: inGrace };
  }
  // The money that must stay constant: treasury + utility + supplier. (owed and late are promises, not money.)
  const heldCents = (grid, treasuryCents) => treasuryCents + grid.utility_cents + grid.supplier_cents;
  // Plain-language line for the panel.
  function message(reading) {
    if (!reading) return 'Waiting for the first hour of data.';
    if (reading.shortfall_kw > 0) return `${hourFactor(reading.hour) > 1 ? 'Evening peak' : 'Short on power'}: you are ${Math.ceil(reading.shortfall_kw)} kW short.`;
    return `Power is steady: ${Math.round(reading.supply_kw - reading.demand_kw)} kW to spare.`;
  }
  const api = { CONFIG, BY_BUILDING, profile, hourFactor, sun, windFactor, newGrid, plantsOf, step, endDay, bill, heldCents, message };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PigPowerGrid = api;
})(typeof window !== 'undefined' ? window : globalThis);

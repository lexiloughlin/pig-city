/* The dashboard reads the accepted in-memory town checkpoint. It has no save writer. */
(function (root) {
  'use strict';

  const resourceKeys = ['hay', 'water', 'veg'];
  const siteKey = ({ map, x, y }) => `${map || 'home'}:${x}:${y}`;
  const validAmount = value => Number.isFinite(value) && value >= 0 ? value : null;

  const availableAdult = pig => pig.age >= 90 && !pig.emma && !pig.noJob && !pig.state;

  function summarize(town, { buildings, housingCapacity, slotsOf, businessName, openJobSlots, workplaceName, farms, warehouses, bakery, supply }) {
    const workplaceByKey = new Map();
    const byBusiness = new Map();
    const workplaces = [];
    for (const building of buildings) {
      const name = businessName(building);
      const slots = slotsOf(building) || 0;
      const business = name && (byBusiness.get(name) || { name, sites: 0, assigned: 0, vacancies: 0 });
      if (business) {
        business.sites++;
        byBusiness.set(name, business);
      }
      if (!slots) continue;
      const workplace = { building, slots, assigned: 0, occupied: new Set(), business };
      const key = siteKey(building);
      if (!workplaceByKey.has(key)) workplaceByKey.set(key, workplace);
      workplaces.push(workplace);
    }

    const applicants = [], openings = [];
    let adults = 0, employed = 0, happiness = 0, happinessCount = 0;
    for (const pig of town.pigs) {
      if (Number.isFinite(pig.joy) && pig.joy >= 0 && pig.joy <= 100) {
        happiness += pig.joy;
        happinessCount++;
      }
      const workplace = pig.job && workplaceByKey.get(siteKey(pig.job));
      if (workplace) workplace.occupied.add(pig.job.slot);
      if (!(pig.age >= 90)) continue;
      adults++;
      if (!workplace && availableAdult(pig)) applicants.push({ id: pig.id, name: pig.name });
      if (!workplace) continue;
      employed++;
      workplace.assigned++;
    }
    let vacancies = 0;
    for (const { slots, assigned, business, building, occupied } of workplaces) {
      const available = openJobSlots(building, occupied).length;
      if (available) {
        const { map, type, x, y } = building;
        openings.push({ map, type, x, y, name: workplaceName(building), open: available });
      }
      const open = Math.max(0, slots - assigned);
      vacancies += open;
      if (business) {
        business.assigned += assigned;
        business.vacancies += open;
      }
    }

    const resources = Object.fromEntries(resourceKeys.map(key => [key, {
      town: validAmount(town[key]), farms: 0, warehouses: 0, bakeries: 0, transit: 0
    }]));
    const economy = { enabled: town.economyBeta === true, inTransit: 0, bakeryCount: 0, baking: 0, buns: 0, shipmentsAvailable: true };
    if (economy.enabled) {
      for (const building of buildings) {
        const farm = farms.site(town, building);
        if (farm && resources[farm.product]) resources[farm.product].farms += farm.stock;
        const warehouse = warehouses.site(town, building);
        if (warehouse) for (const key of resourceKeys) resources[key].warehouses += warehouse.stock[key];
        if (!bakery.supports(building)) continue;
        economy.bakeryCount++;
        const shop = bakery.state(building);
        if (!shop) continue;
        for (const key of resourceKeys) resources[key].bakeries += shop.stock[key];
        economy.baking += Number(shop.batch !== null);
        economy.buns += shop.stock[bakery.recipe.output];
      }
      const shipments = supply.state(town);
      economy.shipmentsAvailable = town.supplyV1 === undefined || shipments !== null;
      for (const order of shipments?.active || []) {
        resources[order.product].transit += order.quantity;
        economy.inTransit++;
      }
    }

    return {
      population: town.pigs.length,
      happiness: happinessCount ? Math.round(happiness / happinessCount) : null,
      adults, employed, vacancies, applicants, openings, housingCapacity,
      housingUsed: Math.min(town.pigs.length, housingCapacity),
      unhoused: Math.max(0, town.pigs.length - housingCapacity),
      coins: validAmount(town.coins),
      jobEarningsToday: validAmount(town.jd?.total),
      builds: validAmount(town.stats?.built),
      upgrades: validAmount(town.stats?.ups),
      businesses: [...byBusiness.values()].sort((a, b) => a.name.localeCompare(b.name)),
      resources, economy
    };
  }

  const api = { summarize, availableAdult };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigMayorDashboard = api;
})(globalThis);

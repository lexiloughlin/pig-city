/* City needs: basic services a town must provide as its population grows.
 *
 * The rules below mirror public.city_need_definitions (supabase/migrations/20261204010000_city_needs.sql).
 * A need's status is derived from the town's buildings and population every time it is evaluated, so no
 * totals are stored. The game keeps only the last statuses it announced (town.needs) so that it records a
 * change once, and records each change as a 'city_need_changed' gameplay event.
 *
 * Units: each building counts 1 at level 1, 1.5 at level 2 and 2 at level 3, because upgrades make buildings
 * produce and serve more. Housing is measured in beds (housing capacity) instead of buildings.
 */
(function (root) {
  'use strict';

  const VERSION = 1;
  const NEEDS = [
    { key: 'housing', name: 'Homes', icon: '🏡', types: ['hutch'], measure: 'housing_capacity', from: 1, per: 1, penalty: 0,
      hint: 'Build or upgrade Cavy Cottages (Homes & food).' },
    { key: 'hay', name: 'Hay supply', icon: '🌾', types: ['hay', 'factory'], measure: 'buildings', from: 1, per: 6, penalty: 0,
      hint: 'Build Hay Fields (Homes & food) or a Hay Factory in Job City.' },
    { key: 'water', name: 'Water supply', icon: '💧', types: ['water'], measure: 'buildings', from: 1, per: 8, penalty: 0,
      hint: 'Build Water Towers (Homes & food).' },
    { key: 'parks', name: 'Parks', icon: '🛝', types: ['park'], measure: 'buildings', from: 8, per: 15, penalty: 0.03,
      hint: 'Build a Play Park (Homes & food).' },
    { key: 'health', name: 'Health care', icon: '🏥', types: ['hospital', 'vet'], measure: 'buildings', from: 10, per: 20, penalty: 0.03,
      hint: 'Build a Pig Hospital or Vet (Helpers).' },
    { key: 'school', name: 'School', icon: '🏫', types: ['school'], measure: 'buildings', from: 12, per: 25, penalty: 0.03,
      hint: 'Build a Piglet Schoolhouse (Town).' },
    { key: 'fire', name: 'Fire protection', icon: '🚒', types: ['fire'], measure: 'buildings', from: 15, per: 30, penalty: 0.03,
      hint: 'Build a Pig Fire Station (Town).' },
    { key: 'police', name: 'Police', icon: '🚓', types: ['police'], measure: 'buildings', from: 20, per: 30, penalty: 0.03,
      hint: 'Build a Pig Police Station (Town).' },
    { key: 'employment', name: 'Job Opportunities', icon: '💼',
      types: ['cafe', 'salon', 'toys', 'bank', 'office', 'factory', 'market', 'sushi', 'dealer', 'pcse', 'bbb', 'squealtopia',
              'store', 'library', 'school', 'police', 'fire', 'post', 'furniture', 'clothes',
              'tokiramen', 'mochibakery', 'misomarket', 'wheekcoffee', 'bronsonbank', 'adamlaw',
              'diner', 'artstudio', 'artgallery', 'playarcade', 'haymill', 'roller'],
      measure: 'buildings', from: 5, per: 4, penalty: 0.03,
      hint: 'Build more shops and offices. Each employs 2-6 pigs and helps the economy grow.' },
    { key: 'business_diversity', name: 'Business Diversity', icon: '🏢',
      types: ['cafe', 'salon', 'toys', 'bank', 'office', 'factory', 'market', 'sushi', 'dealer', 'pcse', 'bbb',
              'store', 'library', 'school', 'police', 'fire', 'artstudio', 'artgallery'],
      measure: 'unique_types', from: 10, per: 3, penalty: 0.02,
      hint: 'Build different kinds of businesses. A diverse economy is resilient and keeps residents engaged.' },
  ];
  // Extra happiness decay is capped so a town missing many services is unhappy, not doomed.
  const MAX_PENALTY = 0.12;
  // A need shows as "coming up" once the town is this close to the population that starts it.
  const HEADS_UP = 3;

  const level = building => {
    const value = Number(building && building.lvl);
    return Number.isInteger(value) && value >= 1 && value <= 3 ? value : 1;
  };
  const unitsOf = building => 1 + (level(building) - 1) * 0.5;

  function required(need, population) {
    if (!(population >= need.from)) return 0;
    return need.measure === 'housing_capacity' ? population : Math.max(1, Math.ceil(population / need.per));
  }

  // buildings: every placed building in the town (all maps). housingCapacity: beds in homes.
  function evaluate(population, buildings, housingCapacity) {
    const pop = Number.isFinite(population) && population > 0 ? Math.floor(population) : 0;
    const units = new Map();
    const hasType = new Set();
    for (const building of buildings || []) {
      if (!building || typeof building.type !== 'string') continue;
      units.set(building.type, (units.get(building.type) || 0) + unitsOf(building));
      hasType.add(building.type);
    }
    const needs = NEEDS.map(need => {
      let have = 0;
      if (need.measure === 'housing_capacity') {
        have = Number.isFinite(housingCapacity) && housingCapacity > 0 ? housingCapacity : 0;
      } else if (need.measure === 'unique_types') {
        have = need.types.filter(type => hasType.has(type)).length;
      } else {
        // measure === 'buildings'
        have = need.types.reduce((sum, type) => sum + (units.get(type) || 0), 0);
      }
      const req = required(need, pop);
      const active = req > 0;
      const status = !active ? (pop >= need.from - HEADS_UP && have <= 0 ? 'upcoming' : 'inactive') : have >= req ? 'met' : 'unmet';
      return { key: need.key, name: need.name, icon: need.icon, hint: need.hint, from: need.from, per: need.per,
        measure: need.measure, have, required: req, status, penalty: status === 'unmet' ? need.penalty : 0 };
    });
    const penalty = Math.min(MAX_PENALTY, needs.reduce((sum, need) => sum + need.penalty, 0));
    const next = NEEDS.filter(need => need.from > pop).sort((a, b) => a.from - b.from)[0] || null;
    return {
      version: VERSION, population: pop, needs, penalty,
      unmet: needs.filter(need => need.status === 'unmet').map(need => need.key),
      met: needs.filter(need => need.status === 'met').length,
      active: needs.filter(need => need.status === 'met' || need.status === 'unmet').length,
      next: next ? { key: next.key, name: next.name, icon: next.icon, at: next.from } : null,
    };
  }

  // Compares a fresh evaluation with the statuses the town last announced. Returns the changes to record
  // and the new memory to keep in the save. Only met/unmet matter; inactive and upcoming are both "off".
  function changes(memory, result) {
    const known = memory && memory.v === VERSION && memory.status && typeof memory.status === 'object' ? memory.status : null;
    const status = {};
    const changed = [];
    for (const need of result.needs) {
      const now = need.status === 'met' || need.status === 'unmet' ? need.status : 'off';
      status[need.key] = now;
      const before = known ? (known[need.key] || 'off') : null;
      if (before === now) continue;
      // The first evaluation of a town records its unmet needs as a baseline without announcing met ones.
      if (before === null && now !== 'unmet') continue;
      changed.push({ need: need.key, name: need.name, icon: need.icon, hint: need.hint, status: now,
        previous_status: before, have: need.have, required: need.required, population: result.population,
        definition_version: VERSION });
    }
    return { memory: { v: VERSION, status }, changed, baseline: known === null };
  }

  const api = { VERSION, NEEDS, MAX_PENALTY, HEADS_UP, evaluate, changes, unitsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigCityNeeds = api;
})(globalThis);

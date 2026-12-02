// Real-town profiles: the published figures are internally consistent and the translation rules behave.
const assert = require('assert');
const R = require('../assets/js/real-towns.js');

assert.strictEqual(R.PROFILES[0].id, 'us');
assert.strictEqual(new Set(R.PROFILES.map(p => p.id)).size, R.PROFILES.length);
for (const p of R.PROFILES) {
  const s = p.stats;
  assert.ok(/^https:\/\/census\.gov\/quickfacts\//.test(p.url) && p.name && p.kind && p.note, p.id);
  for (const k of ['under18Pct', 'over65Pct', 'ownerOccupiedPct', 'bachelorsPct', 'laborForcePct', 'povertyPct']) assert.ok(s[k] > 0 && s[k] < 100, p.id + ' ' + k);
  assert.ok(s.under18Pct + s.over65Pct < 100);
  // figures published separately must agree with each other
  assert.ok(Math.abs(s.population / s.households - s.personsPerHousehold) / s.personsPerHousehold < 0.12, p.id + ' household size');
  assert.ok(Math.abs(s.population / s.landSqMi - s.densityPerSqMi) / s.densityPerSqMi < 0.08, p.id + ' density');
  assert.ok(Math.abs(s.retailSales1000 * 1000 / s.retailSalesPerCapita - s.population) / s.population < 0.08, p.id + ' retail per capita');
  assert.ok(s.perCapitaIncome < s.medianHouseholdIncome && s.medianGrossRent * 12 < s.medianHouseholdIncome, p.id + ' income');
  const mix = R.townMix(p, 40);
  assert.strictEqual(mix.young + mix.workingAge + mix.elders, 40);
  assert.strictEqual(mix.young + mix.workers + mix.notWorkingAdults, 40);
  assert.strictEqual(mix.ownerHouseholds + mix.renterHouseholds, mix.households);
  assert.ok(Object.values(mix).every(v => Number.isInteger(v) && v >= 0) && mix.businesses >= 1);
  const set = R.settings(p);
  for (const k of ['wageMultiplier', 'rentMultiplier', 'shopDemandMultiplier', 'visitorSpendingMultiplier']) assert.ok(set[k] >= 0.6 && set[k] <= 3, p.id + ' ' + k);
}
const us = R.indices(R.get('us'));
for (const k of ['income', 'rent', 'homeValue', 'retailSpending', 'diningAndLodging', 'businessDensity', 'commute']) assert.strictEqual(us[k], 1, 'baseline ' + k);
assert.strictEqual(us.rentShareOfIncomePct, 20.6);

const hp = R.indices(R.get('highland-park-tx')), mid = R.indices(R.get('midland-tx')), dal = R.indices(R.get('dallas-tx')), fbg = R.indices(R.get('fredericksburg-tx'));
assert.ok(hp.income > mid.income && mid.income > dal.income && dal.income > fbg.income, 'income order');
assert.strictEqual(hp.income, 4.32); assert.strictEqual(hp.homeValue, 6.22); assert.ok(hp.rentShareIsUpperBound && !dal.rentShareIsUpperBound);
assert.ok(fbg.diningAndLodging > 3 && fbg.diningAndLodging > dal.diningAndLodging, 'visitor spending stands out in the tourist town');
assert.ok(dal.rentShareOfIncomePct > mid.rentShareOfIncomePct, 'rent weighs more in Dallas than Midland');
assert.strictEqual(R.settings(R.get('highland-park-tx')).wageMultiplier, 3, 'extreme values are clamped');
assert.strictEqual(R.settings(R.get('dallas-tx')).ownerShare, 0.42);
const m = R.townMix(R.get('fredericksburg-tx'), 100), d = R.townMix(R.get('midland-tx'), 100);
assert.ok(m.elders === 34 && d.elders === 11 && d.young === 29 && d.workers > m.workers && m.households > d.households);
assert.strictEqual(R.get('nowhere'), null);
console.log('PASS real-town profiles: consistent published figures, baseline indices of 1, ordering, clamps, whole-pig town mixes');

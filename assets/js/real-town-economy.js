/* Real-town economy: lets a town be modeled on a real place by scaling its own incomes and spending.
 *
 * A town opts in by choosing a profile from assets/js/real-towns.js. The profile id is stored on the town as
 * `town.realTown = { v: 1, id, carry: { wage, shop, visitor } }`. A town with no `realTown` is never changed.
 *
 * What it scales (multipliers come from PigRealTowns.settings, which are game design rules, not Census facts):
 *   wage     job pay                       wageMultiplier
 *   shop     customer payments at shops    shopDemandMultiplier
 *   visitor  park and tourist payments     visitorSpendingMultiplier
 *   bills    the share of a paycheck spent on rent, food and shopping   rentMultiplier
 *
 * Rules:
 *  - It only changes amounts earned or spent from now on. It never writes past transactions, balances or history.
 *  - Coins are whole numbers, so a fraction is carried to the next payment instead of being rounded away. Over many
 *    payments the total matches the multiplier exactly. The carry lives in `realTown.carry`.
 *  - This module does not create money from nothing: it changes how much a payment the game already makes is worth.
 *
 * Persistence decision (AGENTS.md): the chosen profile id and the small carry numbers live in the town save and cloud
 * checkpoint, like `economyBeta`. They are configuration of one town, not a financial entry or a history record. When
 * analytics need the profile in SQL, add a `town_settings` projection in a migration; none exists yet.
 */
(function (root) {
  'use strict';
  const VERSION = 1;
  const KINDS = { wage: 'wageMultiplier', shop: 'shopDemandMultiplier', visitor: 'visitorSpendingMultiplier', bills: 'rentMultiplier' };
  const towns = () => root.PigRealTowns || (typeof require === 'function' ? require('./real-towns.js') : null);

  function profileOf(town) {
    const rt = town && town.realTown, T = towns();
    if (!rt || rt.v !== VERSION || !T) return null;
    const profile = T.get(rt.id);
    return profile && profile.id !== 'us' ? profile : null;
  }
  const settings = town => { const p = profileOf(town); return p ? towns().settings(p) : null; };
  const multiplier = (town, kind) => { const s = settings(town); return s && KINDS[kind] ? s[KINDS[kind]] : 1; };

  // Whole coins for a payment. The leftover fraction is kept in town.realTown.carry[kind] for the next one.
  function scale(town, kind, amount) {
    const m = multiplier(town, kind);
    if (m === 1 || !Number.isFinite(amount) || amount <= 0) return amount;
    const rt = town.realTown, carry = rt.carry || (rt.carry = {});
    const total = amount * m + (Number.isFinite(carry[kind]) ? carry[kind] : 0);
    const whole = Math.floor(total + 1e-9);
    carry[kind] = Math.round((total - whole) * 1e6) / 1e6;
    return whole;
  }
  // Money that is not whole coins (bank amounts) is simply multiplied.
  const scaleExact = (town, kind, amount) => amount * multiplier(town, kind);

  function choose(town, id) {
    const T = towns();
    if (!id || id === 'none') { delete town.realTown; return null; }
    const profile = T && T.get(id);
    if (!profile || profile.id === 'us') throw Error('Choose a real town from the list.');
    town.realTown = { v: VERSION, id: profile.id, carry: { wage: 0, shop: 0, visitor: 0 } };
    return settings(town);
  }
  function options() {
    const T = towns();
    return Object.values(T.PROFILES).filter(p => p.id !== 'us').map(p => ({ id: p.id, name: p.name || p.label || p.id }));
  }
  // Short plain-language summary of what the chosen town changes, for the screen.
  function describe(town) {
    const s = settings(town), p = profileOf(town);
    if (!s) return 'Default economy. Pick a real town to change wages, shop spending and rent.';
    const pct = m => (m >= 1 ? '+' : '') + Math.round((m - 1) * 100) + '%';
    return `${p.name || p.id}: wages ${pct(s.wageMultiplier)}, shop spending ${pct(s.shopDemandMultiplier)}, visitor spending ${pct(s.visitorSpendingMultiplier)}, rent and bills ${pct(s.rentMultiplier)} compared with the U.S. average.`;
  }

  const api = { VERSION, KINDS, profileOf, settings, multiplier, scale, scaleExact, choose, options, describe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PigTownEconomy = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* Persistent Pig Life rules. Town navigation and scenery remain in the city engine. */
(function (root) {
  'use strict';
  const levels = [
    { xp: 0, name: 'New neighbor', unlock: 'First work shift' },
    { xp: 30, name: 'Helping paw', unlock: 'Bakery shifts' },
    { xp: 80, name: 'Town regular', unlock: 'Parcel deliveries' },
    { xp: 135, name: 'Cozy local', unlock: 'Cottage pillows' },
    { xp: 205, name: 'Community star', unlock: 'Festival shifts' }
  ];
  const jobs = {
    cafe: { name: 'Café shift', xp: 30, coins: 12, steps: ['Set out the cups', 'Prepare hay lattes', 'Serve the orders'] },
    garden: { name: 'Produce shift', xp: 30, coins: 12, steps: ['Water the greens', 'Sort the harvest', 'Pack a produce basket'] },
    bakery: { name: 'Bakery shift', xp: 35, coins: 16, steps: ['Measure ingredients', 'Bake berry buns', 'Box the buns'] },
    festival: { name: 'Festival shift', xp: 45, coins: 22, steps: ['Hang the bunting', 'Arrange the picnic tables', 'Welcome the guests'] }
  };
  const clamp = n => Math.max(0, Math.min(100, n));
  function profile(town, id) {
    const data = town.pigLife ||= { lastPig: null, residents: {} };
    return data.residents[id] ||= {
      xp: 0, coins: 0, meals: 85, water: 85, energy: 85, joy: 85, shifts: 0,
      tutorial: 'leave', discoveries: {}, helped: {}, deliveries: 0
    };
  }
  function level(p) { return levels.findLastIndex(tier => p.xp >= tier.xp) + 1; }
  function reward(p, xp, coins, day) {
    if (p.payDay !== day) { p.payDay = day; p.todayPay = 0; }
    const paid = Math.min(coins, Math.max(0, 90 - p.todayPay));
    const previous = level(p);
    p.xp += xp;
    p.coins += paid;
    p.todayPay += paid;
    return { xp, coins: paid, level: level(p), advanced: level(p) > previous };
  }
  function needs(p, dt, moving) {
    p.meals = clamp(p.meals - dt * (moving ? .18 : .1));
    p.water = clamp(p.water - dt * (moving ? .23 : .13));
    p.energy = clamp(p.energy - dt * (moving ? .27 : .08));
    p.joy = clamp(p.joy - dt * .07);
  }
  const speed = p => .62 + .38 * Math.min(1, Math.min(p.energy, p.water, p.meals) / 45);
  root.PigLife = { levels, jobs, clamp, profile, level, reward, needs, speed };
})(globalThis);

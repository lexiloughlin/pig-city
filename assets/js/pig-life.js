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
  function wallet(town, pig, create = true) {
    const data = town.pigLife ||= { lastPig: null, residents: {} };
    if (!pig?.trackingId) return null;
    data.wallets ||= {};
    if (!data.wallets[pig.trackingId] && create) {
      data.wallets[pig.trackingId] = {
        balance: profile(town, pig.id).coins,
        openingBalance: profile(town, pig.id).coins,
        operations: [],
      };
    }
    return data.wallets[pig.trackingId] || null;
  }
  function awardWallet(town, pig, amount, kind = 'reward', operationId = null) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || !['wage', 'reward'].includes(kind)) return null;
    const w = wallet(town, pig);
    if (!w) return null;
    const id = operationId || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${pig.trackingId}-${kind}-${town.time || Date.now()}`);
    if (w.operations.some(operation => operation.id === id)) return w.operations.find(operation => operation.id === id);
    w.balance += amount;
    profile(town, pig.id).coins = w.balance;
    const operation = { id, kind, amount, walletAfter: w.balance };
    w.operations.push(operation);
    if (w.operations.length > 200) w.operations.shift();
    return operation;
  }
  function spendWallet(town, pig, amount, kind = 'purchase', operationId = null) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return null;
    const w = wallet(town, pig);
    if (!w || w.balance < amount) return null;
    const id = operationId || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${pig.trackingId}-spend-${town.time || Date.now()}`);
    if (w.operations.some(operation => operation.id === id)) return w.operations.find(operation => operation.id === id);
    w.balance -= amount;
    profile(town, pig.id).coins = w.balance;
    const operation = { id, kind, amount: -amount, walletAfter: w.balance };
    w.operations.push(operation);
    if (w.operations.length > 200) w.operations.shift();
    return operation;
  }
  function recordWalletOperation(town, pig, amount, kind = 'reward', operationId = null) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return null;
    const w = wallet(town, pig);
    if (!w) return null;
    const id = operationId || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${pig.trackingId}-${kind}-${town.time || Date.now()}`);
    if (w.operations.some(operation => operation.id === id)) return w.operations.find(operation => operation.id === id);
    w.balance = profile(town, pig.id).coins;
    const operation = { id, kind, amount, walletAfter: w.balance };
    w.operations.push(operation);
    if (w.operations.length > 200) w.operations.shift();
    return operation;
  }
  function needs(p, dt, moving) {
    p.meals = clamp(p.meals - dt * (moving ? .18 : .1));
    p.water = clamp(p.water - dt * (moving ? .23 : .13));
    p.energy = clamp(p.energy - dt * (moving ? .27 : .08));
    p.joy = clamp(p.joy - dt * .07);
  }
  const speed = p => .62 + .38 * Math.min(1, Math.min(p.energy, p.water, p.meals) / 45);
  function households(town) {
    const state = town.households ||= { assignments: [], upkeep: [], chores: [], taxes: [] };
    state.assignments ||= [];
    state.upkeep ||= [];
    state.chores ||= [];
    state.taxes ||= [];
    return state;
  }
  function uuid(value) {
    return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  }
  function ensureTrackingId(entity) {
    if (!uuid(entity?.trackingId) && globalThis.crypto?.randomUUID) entity.trackingId = globalThis.crypto.randomUUID();
    return uuid(entity?.trackingId) ? entity.trackingId : null;
  }
  function reconcile(town, homes, cap, pigKeys, propertyKeys) {
    const state = households(town);
    const byPig = new Map();
    for (const pig of town.pigs || []) {
      const pigId = ensureTrackingId(pig);
      if (pigId) byPig.set(pigId, pig);
    }
    const byProperty = new Map();
    for (const home of homes) {
      const propertyId = ensureTrackingId(home);
      if (propertyId) byProperty.set(propertyId, home);
    }
    const existing = new Map();
    for (const assignment of state.assignments) {
      if (!assignment || !uuid(assignment.pigTrackingId) || !uuid(assignment.propertyTrackingId)) continue;
      if (!byPig.has(assignment.pigTrackingId) || !byProperty.has(assignment.propertyTrackingId)) continue;
      existing.set(assignment.pigTrackingId, assignment.propertyTrackingId);
    }
    const occupied = new Map();
    for (const property of homes) occupied.set(property.trackingId, 0);
    const assignmentArray = [];
    const assign = (pig, property, role) => {
      const pigId = pig.trackingId, propertyId = property.trackingId;
      if (!pigId || !propertyId || occupied.get(propertyId) >= cap(property)) return false;
      occupied.set(propertyId, occupied.get(propertyId) + 1);
      assignmentArray.push({ pigTrackingId: pigId, propertyTrackingId: propertyId, role });
      return true;
    };
    // Reserved cottages and owner assignments retain their stable occupant first.
    const priority = pigKeys || [];
    for (const pig of priority) {
      const propertyId = existing.get(pig.trackingId);
      if (propertyId && byProperty.has(propertyId)) assign(pig, byProperty.get(propertyId), 'owner');
    }
    // A home the player chose for a pig (pig.homeId) comes next, while it has a bed.
    for (const pig of town.pigs || []) {
      if (!uuid(pig.homeId) || !byProperty.has(pig.homeId) || assignmentArray.some(a => a.pigTrackingId === pig.trackingId)) continue;
      assign(pig, byProperty.get(pig.homeId), 'resident');
    }
    for (const property of homes) {
      for (const assignment of state.assignments) {
        if (assignment.propertyTrackingId !== property.trackingId || assignment.role !== 'resident') continue;
        const pig = byPig.get(assignment.pigTrackingId);
        if (pig && !assignmentArray.some(a => a.pigTrackingId === pig.trackingId) && occupied.get(property.trackingId) < cap(property)) assign(pig, property, 'resident');
      }
    }
    for (const pig of town.pigs || []) {
      if (assignmentArray.some(a => a.pigTrackingId === pig.trackingId)) continue;
      for (const property of homes) {
        if (assign(pig, property, propertyKeys?.has(property) ? 'owner' : 'resident')) break;
      }
    }
    state.assignments = assignmentArray;
    return assignmentArray;
  }
  // Record a player's choice of home: the assignment moves first so reconcile keeps it.
  function chooseHome(town, pig, propertyId) {
    const pigId = ensureTrackingId(pig);
    if (!pigId || !uuid(propertyId)) return null;
    const state = households(town);
    const row = { pigTrackingId: pigId, propertyTrackingId: propertyId, role: 'resident' };
    state.assignments = [row, ...state.assignments.filter(a => a.pigTrackingId !== pigId)];
    pig.homeId = propertyId;
    return row;
  }
  function upkeep(town, homes, day) {
    const state = households(town), upkeepByProperty = new Map(state.upkeep.map(row => [row.propertyTrackingId, row]));
    for (const home of homes) {
      const id = ensureTrackingId(home);
      if (!id) continue;
      let row = upkeepByProperty.get(id);
      if (!row) row = { propertyTrackingId: id, cleanliness: 100, maintenance: 100, taxOwedCoins: 0, taxPaidThroughDay: 0 };
      row.cleanliness = clamp(row.cleanliness - 3);
      row.maintenance = clamp(row.maintenance - 1);
      const level = home.lvl || home.level || 1;
      const tax = 1 + level * 2;
      if (day > (row.taxPaidThroughDay || 0)) {
        row.taxOwedCoins = (row.taxOwedCoins || 0) + tax;
        state.taxes ||= [];
        const assessmentId = globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${id}-${day}`;
        if (!state.taxes.some(t => t.propertyTrackingId === id && t.gameDay === day)) {
          state.taxes.push({ assessmentId, propertyTrackingId: id, gameDay: day, amountCoins: tax, status: 'owed', paidAt: null });
        }
      }
      const existing = state.upkeep.findIndex(r => r.propertyTrackingId === id);
      if (existing >= 0) state.upkeep[existing] = row; else state.upkeep.push(row);
      upkeepByProperty.set(id, row);
    }
  }
  function generateChores(town, homes, day) {
    const state = households(town);
    state.chores ||= [];
    const live = state.chores.filter(chore => chore.gameDay >= day - 7);
    state.chores = live;
    if (live.some(chore => chore.gameDay === day)) return;
    const keys = ['sweep', 'make-bed', 'water-plants'];
    for (const assignment of state.assignments) {
      const home = homes.find(h => h.trackingId === assignment.propertyTrackingId);
      if (!home) continue;
      const key = keys[(town.pigs.findIndex(p => p.trackingId === assignment.pigTrackingId) + day) % keys.length];
      state.chores.push({
        choreId: globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${assignment.pigTrackingId}-${day}-${key}`,
        pigTrackingId: assignment.pigTrackingId,
        propertyTrackingId: assignment.propertyTrackingId,
        choreKey: key,
        gameDay: day,
        completed: false,
        completedAt: null
      });
    }
  }
  function completeChore(town, pig, now) {
    const state = households(town), pigId = ensureTrackingId(pig);
    const chore = state.chores.find(c => c.pigTrackingId === pigId && !c.completed);
    if (!chore) return null;
    chore.completed = true;
    chore.completedAt = now;
    const row = state.upkeep.find(u => u.propertyTrackingId === chore.propertyTrackingId);
    if (row) { row.cleanliness = clamp(row.cleanliness + 18); row.maintenance = clamp(row.maintenance + 4); }
    return chore;
  }
  function payPropertyTax(town, propertyId) {
    const state = households(town);
    const row = state.upkeep.find(u => u.propertyTrackingId === propertyId);
    if (!row || row.taxOwedCoins <= 0) return 0;
    const paid = Math.min(town.coins || 0, row.taxOwedCoins);
    if (!paid) return 0;
    town.coins -= paid;
    row.taxOwedCoins -= paid;
    for (const tax of state.taxes) {
      if (tax.propertyTrackingId === propertyId && tax.status === 'owed') {
        tax.status = 'paid';
        tax.paidAt = new Date().toISOString();
      }
    }
    row.taxPaidThroughDay = town.lastHouseholdTaxDay || row.taxPaidThroughDay;
    return paid;
  }
  root.PigLife = { levels, jobs, clamp, profile, level, reward, wallet, awardWallet, spendWallet, recordWalletOperation, needs, speed, households, uuid, ensureTrackingId, reconcile, chooseHome, upkeep, generateChores, completeChore, payPropertyTax };
})(globalThis);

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
    data.residents ||= {};
    // Historical checkpoint arrays use numeric resident indices. Preserve every
    // present entry as an object key before writing large or sparse resident IDs.
    if(Array.isArray(data.residents))data.residents=Object.fromEntries(Object.entries(data.residents));
    const defaults = {
      xp: 0, coins: 0, meals: 85, water: 85, energy: 85, joy: 85, shifts: 0,
      tutorial: 'leave', discoveries: {}, helped: {}, deliveries: 0
    };
    const p=data.residents[id] ||= defaults;
    if(p!==defaults&&p&&typeof p==='object'&&!Array.isArray(p))for(const [key,value] of Object.entries(defaults))if(p[key]==null)p[key]=value;
    return p;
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
  const coinBalance = value => Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
  function wallet(town, pig, create = true) {
    if (!pig?.trackingId || !town) return null;
    if (!create && !town.pigLife?.wallets) return null;
    const data = town.pigLife ||= { lastPig: null, residents: {} };
    if (data.wallets != null && (typeof data.wallets !== 'object' || Array.isArray(data.wallets))) return null;
    data.wallets ||= {};
    if (!Object.hasOwn(data.wallets,pig.trackingId) && create) {
      const opening = profile(town,pig.id).coins;
      if (!coinBalance(opening)) return null;
      data.wallets[pig.trackingId] = { balance:opening,openingBalance:opening,operations:[] };
    }
    const saved=data.wallets[pig.trackingId];
    if(create&&saved&&typeof saved==='object'&&!Array.isArray(saved)&&saved.operations===undefined)saved.operations=[];
    return saved || null;
  }
  const validWallet = value => value && coinBalance(value.balance) && Array.isArray(value.operations);
  let walletSequence = 0;
  const walletId = id => id || globalThis.crypto?.randomUUID?.() || 'local-wallet-' + Date.now() + '-' + ++walletSequence;
  function walletMatches(town,pig) {
    if (!pig) return false;
    const w = wallet(town,pig), p = profile(town,pig.id);
    return !!validWallet(w) && coinBalance(p.coins) && w.balance === p.coins;
  }
  function appendWallet(w, operation) {
    w.operations.push(operation);
    if(w.operations.length>200)w.operations.shift();
    return operation;
  }
  function awardWallet(town, pig, amount, kind = 'reward', operationId = null) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || !['wage','reward'].includes(kind) || !walletMatches(town,pig)) return null;
    const w=wallet(town,pig), id=walletId(operationId), prior=w.operations.find(operation=>operation?.id===id);
    if(prior)return prior.kind===kind&&prior.amount===amount?prior:null;
    if (!coinBalance(w.balance+amount) || (kind==='wage' && (!coinBalance(town.coins) || town.coins<amount))) return null;
    if(kind==='wage')town.coins-=amount;
    w.balance+=amount;
    profile(town,pig.id).coins=w.balance;
    return appendWallet(w,{id,kind,amount,walletAfter:w.balance});
  }
  function spendWallet(town, pig, amount, kind = 'purchase', operationId = null) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || !walletMatches(town,pig)) return null;
    const w=wallet(town,pig), id=walletId(operationId), prior=w.operations.find(operation=>operation?.id===id);
    if(prior)return prior.kind===kind&&prior.amount===-amount?prior:null;
    if(w.balance<amount)return null;
    w.balance-=amount;
    profile(town,pig.id).coins=w.balance;
    return appendWallet(w,{id,kind,amount:-amount,walletAfter:w.balance});
  }
  // Mirror a successful existing local transaction that has already changed the profile.
  function recordWalletOperation(town, pig, amount, kind = 'reward', operationId = null) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || !['wage','reward','purchase'].includes(kind)) return null;
    const p=profile(town,pig.id), signed=kind==='purchase'?-amount:amount;
    if(!coinBalance(p.coins)||!coinBalance(p.coins-signed))return null;
    const previous=wallet(town,pig,false), w=previous||wallet(town,pig);
    if(!validWallet(w))return null;
    const id=walletId(operationId), prior=w.operations.find(operation=>operation?.id===id);
    if(prior)return prior.kind===kind&&prior.amount===signed?prior:null;
    if(previous&&w.balance+signed!==p.coins)return null;
    if(!previous)w.openingBalance=p.coins-signed;
    w.balance=p.coins;
    return appendWallet(w,{id,kind,amount:signed,walletAfter:w.balance});
  }
  function receiveWalletGrant(town,pig,receipt,day) {
    const {kind,amount,operation_id:id,profile_coins_after:after,town_coins_after:townAfter}=receipt||{};
    if(!pig||!uuid(id)||!['wage','reward'].includes(kind)||!Number.isSafeInteger(amount)||amount<1
        ||!coinBalance(after)||!coinBalance(townAfter)||receipt.pig_tracking_id!==pig.trackingId
        ||!Number.isSafeInteger(day)||day<1||!walletMatches(town,pig))return null;
    const p=profile(town,pig.id), w=wallet(town,pig);
    const prior=w.operations.find(operation=>operation?.id===id);
    if(prior)return prior.kind===kind&&prior.amount===amount&&prior.walletAfter===after?{operation:prior,replayed:true}:null;
    // Acknowledgements may be decimal JSON numbers. Compare the actual pending transfer
    // at normal floating point precision without rounding historical fractional balances.
    const sameAmount=(a,b)=>coinBalance(a)&&Math.abs(a-b)<=Math.min(.000001,Number.EPSILON*Math.max(1,Math.abs(a),Math.abs(b))*2);
    if(!sameAmount(w.balance+amount,after)||!sameAmount(town.coins-(kind==='wage'?amount:0),townAfter))return null;
    const paid= p.payDay===day ? (p.todayPay ?? 0):0;
    const nextPaid=receipt.today_pay_after ?? paid+amount;
    if((receipt.pay_day!==undefined&&receipt.pay_day!==day)||!Number.isSafeInteger(nextPaid)||nextPaid<0||nextPaid>90)return null;
    p.coins=after;w.balance=after;town.coins=townAfter;
    if(p.payDay==null||p.payDay<=day){p.payDay=day;p.todayPay=nextPaid;}
    return {operation:appendWallet(w,{id,kind,amount,walletAfter:after}),replayed:false};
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
  const cityLife = typeof module !== 'undefined' && module.exports ? require('./city-life.js') : root.PigCityLife;
  const ordinaryHome = property => !!property && !!cityLife.capacity(property.type,1);
  const properties = town => (town.buildings||[]).concat((town.city||[]).filter(b=>cityLife.apartment(b.type)));
  const reservedFor = (property,pigId) => property?.type === 'lexi-cottage' && property.lexiHome?.version === 1
    && property.lexiHome.preset === 'lexi_founder_v1' && property.lexiHome.residentTrackingId === pigId;
  function reconcile(town, homes, cap, pigKeys, propertyKeys, options = {}) {
    const state = options.readOnly ? town.households || {} : households(town);
    const byPig = new Map(), byProperty = new Map();
    const identity = entity => options.readOnly ? (uuid(entity.trackingId) ? entity.trackingId : null) : ensureTrackingId(entity);
    for (const pig of town.pigs || []) {
      const id = identity(pig);
      if (id) byPig.set(id, byPig.has(id) ? null : pig);
    }
    for (const home of homes) {
      const id = identity(home);
      if (id) byProperty.set(id, byProperty.has(id) ? null : home);
    }
    const assigned = new Set(), occupied = new Map(), result = [];
    const reserved = options.reserved || new Map();
    const assign = (pig, property, role) => {
      const pigId = pig?.trackingId, propertyId = property?.trackingId;
      if (!pigId || !propertyId || byPig.get(pigId) !== pig || byProperty.get(propertyId) !== property || assigned.has(pigId)) return false;
      if (reserved.has(property) && reserved.get(property) !== pig) return false;
      const count = occupied.get(propertyId) || 0;
      if (count >= cap(property)) return false;
      assigned.add(pigId);
      occupied.set(propertyId, count + 1);
      result.push({ pigTrackingId: pigId, propertyTrackingId: propertyId, role });
      return true;
    };
    for (const [property, pig] of reserved) assign(pig, property, 'owner');
    const previous = state.assignments || [];
    // Explicit ordinary-home choices take priority over automatic placements. An
    // already accepted matching choice keeps its place if older data is overfull.
    for (const row of previous) {
      const pig=byPig.get(row?.pigTrackingId), home=byProperty.get(row?.propertyTrackingId);
      if(pig&&ordinaryHome(home)&&pig.homeId===home.trackingId)assign(pig,home,row.role==='owner'?'owner':'resident');
    }
    for (const pig of town.pigs || []) {
      const home=byProperty.get(pig.homeId);
      if(ordinaryHome(home))assign(pig,home,'resident');
    }
    for (const pig of pigKeys || []) {
      const property = options.preferred?.get(pig.id);
      if (options.priorityHomes?.has(property)) assign(pig, property, 'resident');
    }
    for (const role of ['owner', 'resident']) {
      for (const assignment of previous) {
        if (!assignment || (assignment.role === 'owner' ? 'owner' : 'resident') !== role) continue;
        assign(byPig.get(assignment.pigTrackingId), byProperty.get(assignment.propertyTrackingId), role);
      }
    }
    const order = [...new Set([...(pigKeys || []), ...(town.pigs || [])])];
    for (const pig of order) {
      const preferred = options.preferred?.get(pig.id);
      if (preferred) assign(pig, preferred, propertyKeys?.has(preferred) ? 'owner' : 'resident');
    }
    for (const pig of order) {
      if (assigned.has(pig.trackingId)) continue;
      for (const property of homes) {
        if (assign(pig, property, propertyKeys?.has(property) ? 'owner' : 'resident')) break;
      }
    }
    if (!options.readOnly) state.assignments = result;
    return result;
  }
  function chooseHome(town,pig,propertyId) {
    if(!uuid(propertyId)||!town.pigs?.includes(pig))return null;
    const matches=properties(town).filter(property=>property.trackingId===propertyId);
    if(matches.length!==1||!ordinaryHome(matches[0]))return null;
    const pigId=ensureTrackingId(pig), home=matches[0];
    if(!pigId||town.pigs.filter(resident=>resident.trackingId===pigId).length!==1
      ||(town.buildings||[]).some(property=>reservedFor(property,pigId)))return null;
    const state=households(town);
    const level=Number.isFinite(home.lvl)?Math.max(1,Math.min(3,Math.round(home.lvl))):1;
    const capacity=cityLife.capacity(home.type,level);
    const occupied=new Set(state.assignments.filter(row=>row?.propertyTrackingId===propertyId&&row.pigTrackingId!==pigId).map(row=>row.pigTrackingId));
    if(occupied.size>=capacity)return null;
    const row={pigTrackingId:pigId,propertyTrackingId:propertyId,role:'resident'};
    state.assignments=[row,...state.assignments.filter(assignment=>assignment?.pigTrackingId!==pigId)];
    if(!state.upkeep.some(item=>item?.propertyTrackingId===propertyId))state.upkeep.push({propertyTrackingId:propertyId,cleanliness:100,maintenance:100,taxOwedCoins:0,taxPaidThroughDay:0});
    pig.homeId=propertyId;
    return row;
  }
  const owedTax = (state, propertyId) => state.taxes.reduce((sum, tax) =>
    tax.propertyTrackingId === propertyId && tax.status === 'owed' && Number.isFinite(tax.amountCoins) && tax.amountCoins > 0 ? sum + tax.amountCoins : sum, 0);
  function upkeep(town, homes, day) {
    const state = households(town), upkeepByProperty = new Map(state.upkeep.map(row => [row.propertyTrackingId, row]));
    for (const home of homes) {
      const id = ensureTrackingId(home);
      if (!id) continue;
      let row = upkeepByProperty.get(id);
      if (!row) { row = { propertyTrackingId: id, cleanliness: 100, maintenance: 100, taxOwedCoins: 0, taxPaidThroughDay: 0 }; state.upkeep.push(row); }
      if (day <= (row.taxPaidThroughDay || 0) || state.taxes.some(t => t.propertyTrackingId === id && t.gameDay === day)) continue;
      row.cleanliness = clamp(row.cleanliness - 3);
      row.maintenance = clamp(row.maintenance - 1);
      const level = home.lvl || home.level || 1;
      const assessmentId = globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${id}-${day}`;
      state.taxes.push({ assessmentId, propertyTrackingId: id, gameDay: day, amountCoins: 1 + level * 2, status: 'owed', paidAt: null });
      row.taxOwedCoins = owedTax(state, id);
      upkeepByProperty.set(id, row);
    }
  }
  function generateChores(town, homes, day) {
    const state = households(town);
    state.chores = state.chores.filter(chore => chore.gameDay >= day - 7);
    const keys = ['sweep', 'make-bed', 'water-plants'];
    for (const assignment of state.assignments) {
      const home = homes.find(h => h.trackingId === assignment.propertyTrackingId);
      if (!home || state.chores.some(chore => chore.gameDay === day && chore.pigTrackingId === assignment.pigTrackingId && chore.propertyTrackingId === assignment.propertyTrackingId)) continue;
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
  function completeChore(town, pig, now, choreId) {
    const state = households(town), pigId = pig.trackingId;
    const assignment = state.assignments.find(a => a.pigTrackingId === pigId);
    if (!assignment) return null;
    const eligible = state.chores.filter(c => c.pigTrackingId === pigId && c.propertyTrackingId === assignment.propertyTrackingId && !c.completed);
    const chore = choreId ? eligible.find(c => c.choreId === choreId) : eligible.sort((a, b) => b.gameDay - a.gameDay)[0];
    if (!chore) return null;
    chore.completed = true;
    chore.completedAt = now;
    let row = state.upkeep.find(u => u.propertyTrackingId === chore.propertyTrackingId);
    if (!row) { row = { propertyTrackingId: chore.propertyTrackingId, cleanliness: 100, maintenance: 100, taxOwedCoins: 0, taxPaidThroughDay: 0 }; state.upkeep.push(row); }
    row.cleanliness = clamp(row.cleanliness + 18);
    row.maintenance = clamp(row.maintenance + 4);
    if (Number.isFinite(pig.joy)) pig.joy = clamp(pig.joy + 6);
    return chore;
  }
  function payPropertyTax(town, propertyId, assessmentId, now = new Date().toISOString()) {
    const state = households(town);
    const row = state.upkeep.find(u => u.propertyTrackingId === propertyId);
    const assessment = state.taxes.filter(t => t.propertyTrackingId === propertyId && t.status === 'owed' && (!assessmentId || t.assessmentId === assessmentId)).sort((a, b) => a.gameDay - b.gameDay)[0];
    if (!row || !assessment || !Number.isFinite(assessment.amountCoins) || assessment.amountCoins <= 0 || !Number.isFinite(town.coins) || town.coins < assessment.amountCoins) return 0;
    const paid = assessment.amountCoins;
    town.coins -= paid;
    assessment.status = 'paid';
    assessment.paidAt = now;
    row.taxOwedCoins = owedTax(state, propertyId);
    row.taxPaidThroughDay = Math.max(row.taxPaidThroughDay || 0, assessment.gameDay);
    return paid;
  }
  function acceptHouseholdReceipt(town, name, receipt) {
    if(name==='assign_town_household') {
      const {assignment,home_id:homeId,household_upkeep:upkeep,pig_tracking_id:pigId,property_tracking_id:propertyId,role}=receipt||{};
      const pigs=(town.pigs||[]).filter(pig=>pig.trackingId===pigId), homes=properties(town).filter(property=>property.trackingId===propertyId);
      const pig=pigs[0],property=homes[0];
      if(!uuid(pigId)||!uuid(propertyId)||pigs.length!==1||homes.length!==1||!ordinaryHome(property)&&!['pigmansion','lexi-cottage'].includes(property.type)
          ||(property.type==='lexi-cottage'&&!reservedFor(property,pigId))
          ||(property.type!=='lexi-cottage'&&(town.buildings||[]).some(home=>reservedFor(home,pigId)))
          ||!assignment||assignment.pigTrackingId!==pigId||assignment.propertyTrackingId!==propertyId||assignment.role!==role||!['resident','owner'].includes(role)
          ||(ordinaryHome(property)?homeId!==propertyId:homeId!==null)
          ||!upkeep||upkeep.propertyTrackingId!==propertyId||![upkeep.cleanliness,upkeep.maintenance].every(n=>Number.isFinite(n)&&n>=0&&n<=100)
          ||!Number.isFinite(upkeep.taxOwedCoins)||upkeep.taxOwedCoins<0||!Number.isInteger(upkeep.taxPaidThroughDay)||upkeep.taxPaidThroughDay<0)throw Error('refresh_required: household assignment receipt needs the latest checkpoint.');
      const state=households(town), previous=state.assignments.find(row=>row?.pigTrackingId===pigId), row=state.upkeep.find(item=>item?.propertyTrackingId===propertyId);
      const duplicate=receipt.replayed===true&&previous?.propertyTrackingId===propertyId&&previous.role===role&&((pig.homeId??null)===homeId)
        &&!!row&&Object.entries(upkeep).every(([key,value])=>row[key]===value);
      if(duplicate)return {...previous,duplicate:true};
      state.assignments=[{...assignment},...state.assignments.filter(row=>row?.pigTrackingId!==pigId)];
      if(row)Object.assign(row,upkeep);else state.upkeep.push({...upkeep});
      if(homeId===null)delete pig.homeId;else pig.homeId=homeId;
      return {...assignment,duplicate};
    }
    const state = households(town);
    const tax = name === 'pay_town_property_tax';
    const rows = tax ? state.taxes : state.chores;
    const key = tax ? 'assessmentId' : 'choreId';
    const id = tax ? receipt.assessment_id : receipt.chore_id;
    const target = tax ? receipt.assessment : receipt.chore;
    const current = rows.find(row => row[key] === id);
    const upkeep = receipt.household_upkeep;
    const wasComplete = tax ? current?.status === 'paid' : current?.completed === true;
    if (receipt.replayed && receipt.result_version === receipt.expected_version && wasComplete) return { ...current, duplicate: true };
    if (!current || !target || target[key] !== id || current.propertyTrackingId !== receipt.property_tracking_id || target.propertyTrackingId !== current.propertyTrackingId || target.gameDay !== current.gameDay || !upkeep || upkeep.propertyTrackingId !== target.propertyTrackingId || ![upkeep.cleanliness, upkeep.maintenance].every(n => Number.isFinite(n) && n >= 0 && n <= 100) || !Number.isFinite(upkeep.taxOwedCoins) || upkeep.taxOwedCoins < 0 || !Number.isInteger(upkeep.taxPaidThroughDay) || upkeep.taxPaidThroughDay < 0) throw Error('refresh_required: household receipt needs the latest checkpoint.');
    const pig = !tax && town.pigs.find(p => p.trackingId === receipt.pig_tracking_id);
    if (tax ? target.status !== 'paid' || !target.paidAt || target.amountCoins !== current.amountCoins || receipt.amount !== target.amountCoins || !Number.isFinite(receipt.coins_after) || receipt.coins_after < 0 : !pig || target.pigTrackingId !== pig.trackingId || current.pigTrackingId !== pig.trackingId || target.choreKey !== current.choreKey || target.completed !== true || !target.completedAt || (receipt.pig_joy_after != null && (!Number.isFinite(receipt.pig_joy_after) || receipt.pig_joy_after < 0 || receipt.pig_joy_after > 100))) throw Error('refresh_required: household receipt needs the latest checkpoint.');
    Object.assign(current, target);
    const row = state.upkeep.find(u => u.propertyTrackingId === upkeep.propertyTrackingId);
    if (row) Object.assign(row, upkeep); else state.upkeep.push({ ...upkeep });
    if (tax) town.coins = receipt.coins_after;
    else if (receipt.pig_joy_after != null) pig.joy = receipt.pig_joy_after;
    return { ...current, duplicate: wasComplete };
  }
  root.PigLife = { levels, jobs, clamp, profile, level, reward, wallet, walletMatches, awardWallet, spendWallet, recordWalletOperation, receiveWalletGrant, needs, speed, households, uuid, ensureTrackingId, reconcile, chooseHome, upkeep, generateChores, completeChore, payPropertyTax, acceptHouseholdReceipt };
})(globalThis);

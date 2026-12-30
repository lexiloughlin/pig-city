'use strict';
// City Development Pathway: definitions, rules engine, existing-town placement, unlock gating, town requests,
// and the migration (definitions match the game, SQL metrics match the game's metrics, sync_city_progression
// is owner-scoped, idempotent and verifies against the accepted checkpoint).
// PIGCITY_PGLITE can point at a PostgreSQL fixture runtime if it is not installed in this repo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../assets/js/city-progression');
const C = require('../assets/js/corporate-towers');

const html = require('./lib/game-source.cjs').readGameScript();
// Catalog keys and flags, read from the game's own definitions.
function catalog(startMarker, endMarker) {
  const a = html.indexOf(startMarker), b = html.indexOf(endMarker, a);
  assert.ok(a > 0 && b > a, 'catalog block ' + startMarker);
  const out = {};
  for (const m of html.slice(a, b).matchAll(/(?:^|[\s{,])'?([A-Za-z][\w-]*)'?:\s*\{\s*name:[^\n]*?(?=\n|$)/g)) {
    const line = m[0];
    out[m[1]] = { city: /\bcity:\s*true/.test(line), both: /\bboth:\s*true/.test(line), cat: (line.match(/\bcat:\s*'([a-z]+)'/) || [])[1] };
  }
  return out;
}
const life = require('../assets/js/city-life');
const B = Object.assign(catalog('const B = {', 'const CATS = ['), C.registry().B, life.B);
const F = catalog('const F = {', 'const FOOD_CAT');
const defOf = key => B[key] || (key.startsWith('d_') ? { district: key.slice(2), city: false } : undefined);

let nextPig = 1;
const pig = (over = {}) => Object.assign({ id: nextPig++, joy: 80, age: 999, health: 100, job: null }, over);
function newTown(mode = 'campaign') {
  return {
    coins: 80, hay: 12, water: 12, veg: 6, clock: 0, time: 0, born: 0,
    buildings: [{ type: 'hutch', x: 1, y: 1 }, { type: 'hutch', x: 4, y: 1 }, { type: 'hay', x: 2, y: 7 }, { type: 'water', x: 12, y: 2 }, { type: 'garden', x: 4, y: 7 }],
    city: [{ type: 'office', x: 2, y: 2, map: 'city' }],
    pigs: [pig(), pig(), pig(), pig(), pig()], stats: {}, goalsDone: [],
    roads: { home: [], city: [] }, hoods: { home: [], city: [] }, islands: { home: [], city: [] },
    progression: { v: 1, mode, fresh: true },
  };
}
const add = (state, type, n = 1, over = {}) => { for (let i = 0; i < n; i++) (over.map === 'city' ? state.city : state.buildings).push(Object.assign({ type, x: 20 + state.buildings.length, y: 3 }, over)); };
const claimId = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// ---- definitions ----
{
  assert.equal(P.LEVELS.length, 50);
  assert.equal(P.STAGES.length, 10);
  assert.deepEqual(P.STAGES.map(s => s.name), ['Tiny Settlement', 'Growing Village', 'Small Town', 'Thriving Town', 'Established City',
    'Metropolitan City', 'Regional Capital', 'Economic Powerhouse', 'World-Class City', 'Pig City Empire']);
  assert.equal(new Set(P.LEVELS.map(l => l.name)).size, 50, 'every level has a unique name');
  assert.equal(new Set(P.LEVELS.map(l => l.key)).size, 50);
  P.LEVELS.forEach((l, i) => {
    assert.equal(l.number, i + 1);
    assert.equal(l.stage, Math.floor(i / 5) + 1);
    assert.ok(l.description && l.icon && l.requirements.length >= 1 && l.coins > 0, 'level ' + l.number);
    if (i) assert.ok(l.xp > P.LEVELS[i - 1].xp, 'XP rises at level ' + l.number);
    assert.equal(l.major, l.number % 5 === 0 && l.number > 0, 'every fifth level is a major milestone: ' + l.number);
  });
  assert.equal(P.LAST_ACTIVE, 20);
  const jobs = html.split('const JOBS = {')[1].split('\n  };')[0];
  const jobTypes = [...jobs.matchAll(/^\s*'?([a-z][a-z0-9-]*)'?:\s*\{/gm)].map(match => match[1]);
  assert.deepEqual(new Set(P.levelDef(11).requirements[1].params.types), new Set(jobTypes.concat(C.types,Object.keys(life.JOBS))), 'Commuter workplaces follow the hiring catalog');
  for (const l of P.LEVELS) {
    for (const req of l.requirements) {
      if (l.status === 'active') { assert.ok(P.METRICS.includes(req.metric), req.key + ' metric'); assert.ok(req.target > 0, req.key); }
      else { assert.equal(req.metric, null, 'inactive objectives are never evaluated: ' + req.key); assert.equal(req.target, null); }
    }
    if (l.status === 'planned') assert.ok(l.needs, 'planned level names what it waits for: ' + l.number);
  }
  for (const s of P.XP_SOURCES) {
    assert.ok(P.METRICS.includes(s.metric), s.key);
    assert.ok(s.branch === null || P.BRANCHES.some(b => b.key === s.branch), s.key);
    assert.equal(s.tiers[s.tiers.length - 1][0], null, s.key + ' ends with an open tier');
    // Diminishing returns: each tier pays no more per unit than the one before.
    s.tiers.forEach((t, i) => { if (i) assert.ok(t[1] <= s.tiers[i - 1][1], s.key); });
    let last = 0;
    for (let mark = 0; mark <= 500 * s.unit; mark += s.unit) { const xp = P.sourceXp(s, mark); assert.ok(xp >= last, s.key); last = xp; }
  }
  assert.equal(P.BRANCHES.length, 4);
  for (const b of P.BRANCHES) assert.equal(b.tiers.length, P.BRANCH_TIERS.length);
  // Every unlock points at something that exists in the game's catalogs.
  for (const u of P.UNLOCKS) {
    if (u.kind === 'building') assert.ok(B[u.content], 'unknown building in unlocks: ' + u.content);
    if (u.kind === 'furniture') assert.ok(F[u.content], 'unknown furniture in unlocks: ' + u.content);
    if (u.kind === 'mechanic') assert.ok(P.MECHANICS[u.content], 'unknown mechanic: ' + u.content);
  }
  assert.equal(new Set(P.UNLOCKS.map(u => u.key)).size, P.UNLOCKS.length, 'no content is unlocked twice');
  for (const types of [P.FARM_TYPES, P.BUSINESS_TYPES, P.SERVICE_TYPES, P.DECOR_TYPES]) for (const t of types) assert.ok(B[t], 'unknown building type: ' + t);
}

// ---- no objective needs content that is still locked (no deadlocks) ----
{
  for (const level of P.LEVELS.filter(l => l.status === 'active' && l.number > 1)) {
    const before = Object.assign(P.blank('campaign'), { level: level.number - 1 });
    const open = (kind, key) => P.unlocked(before, kind, key, defOf(key));
    for (const req of level.requirements) {
      const types = req.params && req.params.types;
      if (Array.isArray(types)) {
        const available = types.filter(t => open('building', t));
        const needed = req.metric === 'distinct_types' ? req.target : 1;
        assert.ok(available.length >= needed, `${req.key} "${req.label}" needs a building that level ${level.number - 1} cannot build`);
      }
      if (req.metric === 'upgrade_levels') assert.ok(P.mechanicUnlocked(before, 'upgrades'), req.key);
      if (req.metric === 'list_total' && JSON.stringify(req.params.paths).includes('hoods')) assert.ok(P.mechanicUnlocked(before, 'neighborhoods'), req.key);
      if (req.metric === 'branch_tiers') assert.ok(req.target <= P.BRANCHES.length && req.params.min_tier <= P.BRANCH_TIERS.length, req.key);
    }
  }
  // The older goal badges that depend on locked content are known to the engine.
  for (const [goal, needs] of Object.entries(P.GOAL_NEEDS)) for (const [kind, key] of needs) {
    if (kind === 'building') assert.ok(B[key], goal + ' -> ' + key); else assert.ok(P.MECHANICS[key], goal + ' -> ' + key);
  }
}

// ---- a new Campaign town ----
{
  const town = newTown();
  const made = P.ensure(town);
  assert.equal(made.created, 'fresh');
  const p = town.progression;
  assert.equal(p.mode, 'campaign'); assert.equal(p.level, 1); assert.deepEqual(p.done, {});
  assert.equal(P.ensure(town).created, null, 'ensure is idempotent');
  // Level 1 is the welcome milestone: met at once, claimed once.
  let seen = P.observe(town);
  assert.equal(seen.ready, true);
  assert.equal(P.claim(town, ''), null, 'a claim needs an id');
  const first = P.claim(town, claimId(1));
  assert.equal(first.from, 0); assert.equal(first.to, 1); assert.equal(first.coins, 20); assert.equal(town.coins, 100);
  assert.equal(P.claim(town, claimId(2)), null, 'level 1 cannot be claimed twice');
  assert.equal(town.coins, 100);
  // Level 2 is not ready: XP and objectives are both required.
  seen = P.observe(town);
  assert.equal(seen.ready, false);
  assert.equal(P.claim(town, claimId(3)), null);
  const st = P.status(town);
  assert.equal(st.target.number, 2); assert.equal(st.levels[0].state, 'done'); assert.equal(st.levels[1].state, 'current'); assert.equal(st.levels[2].state, 'locked');
  assert.equal(st.levels[20].requirements[0].evaluated, false, 'inactive levels are inspectable but not evaluated');
  // Catalog locks.
  assert.equal(P.unlocked(p, 'building', 'hutch', B.hutch), true);
  assert.equal(P.unlocked(p, 'building', 'cafe', B.cafe), false);
  assert.equal(P.gateOf(p, 'building', 'cafe', B.cafe).level, 2);
  assert.equal(P.gateOf(p, 'building', 'office', B.office).level, 12, 'offices open at Tech Start-up');
  assert.equal(P.gateOf(p, 'building', 'office', B.office).plannedLevel, 12);
  assert.equal(P.unlocked(p, 'building', 'hedge', B.hedge), false);
  assert.equal(P.unlocked(p, 'building', 'd_mainst', defOf('d_mainst')), false);
  assert.equal(P.unlocked(p, 'furniture', 'bed', F.bed), true);
  assert.equal(P.unlocked(p, 'furniture', 'jacuzzi', F.jacuzzi), false);
  assert.equal(P.mechanicUnlocked(p, 'upgrades'), false);
  // Pinning only accepts an objective of the level being worked on.
  assert.equal(P.pin(town, 'L2.1'), 'L2.1'); assert.equal(P.pin(town, 'L9.1'), 'L2.1'); assert.equal(P.pin(town, 'L2.1'), null);
}

// A save from the original release keeps both its rewards and access to everything it had unlocked.
{
  const town = newTown(); P.ensure(town);
  const p = town.progression;
  delete p.rulesVersion;
  p.level = 10; p.done[10] = { day: 4, src: 'earned', claim: claimId(10), coins: 250 };
  const coins = town.coins;
  assert.equal(P.ensure(town).upgraded, true);
  assert.equal(p.rulesVersion, P.VERSION);
  assert.equal(P.unlocked(p, 'building', 'factory', B.factory), true);
  assert.equal(P.mechanicUnlocked(p, 'theme_park'), true);
  assert.equal(p.done[10].claim, claimId(10));
  assert.equal(town.coins, coins);
  assert.equal(P.ensure(town).upgraded, false);
  const explicitVersion = JSON.parse(JSON.stringify(town));
  explicitVersion.progression.rulesVersion = 1;
  explicitVersion.progression.owned = [];
  assert.equal(P.ensure(explicitVersion).upgraded, true);
  assert.equal(P.unlocked(explicitVersion.progression, 'building', 'factory', B.factory), true);
  assert.equal(explicitVersion.coins, coins);
  assert.equal(explicitVersion.progression.done[10].claim, claimId(10));
}

// ---- XP cannot be farmed by building, deleting and re-buying ----
{
  const town = newTown(); P.ensure(town);
  const xp0 = P.context(town.progression.marks).xp;
  add(town, 'hutch'); const gain = P.observe(town);
  assert.equal(gain.xpGained, 20); assert.deepEqual(gain.gains.map(g => g.source), ['homes']);
  for (let i = 0; i < 25; i++) { town.buildings.pop(); P.observe(town); add(town, 'hutch'); assert.equal(P.observe(town).xpGained, 0); }
  assert.equal(P.context(town.progression.marks).xp, xp0 + 20);
  // Decorations pay less and less, then nothing.
  const decor = P.XP_SOURCES.find(s => s.key === 'decor');
  assert.equal(P.sourceXp(decor, 10), 40); assert.equal(P.sourceXp(decor, 30), 80); assert.equal(P.sourceXp(decor, 80), 130); assert.equal(P.sourceXp(decor, 5000), 130);
  // Wages are counted in units of 25 coins on a falling scale.
  const pay = P.XP_SOURCES.find(s => s.key === 'job_income');
  assert.equal(P.sourceXp(pay, 24), 0); assert.equal(P.sourceXp(pay, 500), 60); assert.equal(P.sourceXp(pay, 2500), 220);
}

// ---- objectives stay ticked once met ----
{
  const town = newTown(); P.ensure(town); P.observe(town); P.claim(town, claimId(1));
  town.pigs.push(pig(), pig()); add(town, 'hay');
  let seen = P.observe(town);
  assert.deepEqual(seen.newlyMet.map(q => q.key).sort(), ['L2.1', 'L2.2', 'L2.3']);
  town.pigs.pop(); town.pigs.pop(); town.buildings.pop();
  seen = P.observe(town);
  assert.deepEqual(seen.newlyMet, []);
  assert.equal(P.status(town).levels[1].requirements.every(q => q.met), true);
  assert.equal(seen.ready, true);
}

const campaignSaves = [];
let completedCampaign;
// ---- a full Campaign from level 1 to the last active level ----
{
  const town = newTown(); P.ensure(town);
  const grow = n => { while (town.pigs.length < n) town.pigs.push(pig()); };
  const employ = n => town.pigs.slice(0, n).forEach(q => { q.job = { x: 2, y: 2, slot: 0, map: 'city' }; });
  const badges = n => { while (town.goalsDone.length < n) town.goalsDone.push('g' + town.goalsDone.length); };
  const can = (type, level) => assert.ok(P.unlocked(town.progression, 'building', type, defOf(type)), `${type} must be buildable while working on level ${level}`);
  const build = (type, level, n = 1, over) => { can(type, level); add(town, type, n, over); };
  const steps = {
    1: () => {},
    2: () => { grow(7); build('hay', 2); },
    3: () => { build('hutch', 3); grow(8); build('cafe', 3); employ(2); badges(3); },
    4: () => { grow(10); build('park', 4); assert.ok(P.mechanicUnlocked(town.progression, 'upgrades')); town.buildings[0].lvl = 2; town.stats.jobPay = 250; build('hay', 4); employ(4); badges(5); },
    5: () => { grow(12); build('hutch', 5); build('vet', 5); badges(8); town.progression.requests.done = 3; town.stats.jobPay = 600; employ(5); build('salon', 5); build('flowers', 5, 4); },
    6: () => { grow(14); build('school', 6); assert.ok(P.mechanicUnlocked(town.progression, 'neighborhoods')); town.hoods.home.push({ id: 1, name: 'Clover Hill' }); build('toys', 6); build('tree', 6, 6); employ(8); build('hay', 6, 2); badges(10); town.stats.jobPay = 1200; },
    7: () => { grow(16); build('hutch', 7); build('fire', 7); for (let i = 0; i < 12; i++) town.roads.home.push(i + ',9'); town.buildings[0].house = { items: Array.from({ length: 12 }, () => ({ k: 'bed' })) }; town.stats.furn = 6; badges(12); town.progression.requests.done = 6; town.stats.jobPay = 2000; },
    8: () => { grow(18); build('bank', 8); town.buildings[1].lvl = 3; town.buildings[2].lvl = 2; employ(10); town.stats.jobPay = 3200; build('library', 8); },
    9: () => { grow(20); build('police', 9); town.stats.jobPay = 5000; build('hutch', 9); badges(13); town.progression.requests.done = 10; },
    11: () => {
      grow(28); town.stats.jobPay = 8000;
      assert.equal(P.unlocked(town.progression, 'building', 'factory', B.factory), false);
      build('market', 11, 1, { map: 'city', x: 8, y: 8 });
      town.pigs.forEach(q => { q.job = null; });
      for (let i = 0; i < 6; i++) {
        const workplace = town.city[i < 3 ? 0 : 1];
        town.pigs[i].job = { x: workplace.x, y: workplace.y, map: 'city', slot: i % 3 };
      }
      while (town.roads.city.length < 18) town.roads.city.push(town.roads.city.length + ',4');
    },
    10: () => { grow(24); build('townhall', 10); build('hutch', 10, 2); employ(16); badges(15); town.stats.jobPay = 7000; },
  };
  const city = { map: 'city' };
  const island = () => town.islands.home.push({ id: town.islands.home.length + 1 });
  Object.assign(steps, {
    12: () => { grow(32); employ(18); build('factory', 12, 1, city); town.stats.jobPay = 9000; },
    13: () => { grow(36); employ(22); build('office', 13, 1, city); town.hoods.home.push({}, {}); },
    14: () => { grow(40); for (const t of ['tokiramen','mochibakery','misomarket']) build(t, 14, 1, city); town.stats.custPay = 300; town.roads.home.push(...Array.from({length:60}, (_,i) => i+',10')); },
    15: () => { grow(45); employ(28); island(); build('cafe',15,6); },
    16: () => { grow(50); build('pcse',16,1,city); town.progression.requests.done = 20; town.stats.jobPay = 15000; },
    17: () => { grow(55); build('adamlaw',17,1,city); employ(35); },
    18: () => { grow(60); build('bbb',18,1,city); badges(22); town.hoods.home.push({}, {}); },
    19: () => { grow(68); build('squealtopia',19,1,city); island(); town.park = { rides: Array.from({length:5}, () => ({type:'ride'})) }; },
    20: () => { grow(75); employ(45); island(); badges(28); },
  });
  const xpAt = {};
  for (let n = 1; n <= P.LAST_ACTIVE; n++) {
    steps[n]();
    if (n >= 12) {
      build('hutch', n, 2); build('garden', n, 5);
      build('park', n, 4); build('cafe', n, 5); build('vet', n, 3); build('tree', n, 6);
      town.buildings.forEach(b => { b.lvl = 3; });
      town.progression.requests.done += 5;
    }
    const seen = P.observe(town);
    const st = P.status(town);
    assert.equal(st.target.number, n);
    assert.ok(seen.ready, `level ${n} should be ready: xp ${st.xp}/${st.target.xp}, unmet ${st.target.requirements.filter(q => !q.met).map(q => q.label).join('; ')}`);
    const coins = town.coins;
    const done = P.claim(town, claimId(100 + n));
    assert.equal(done.to, n); assert.equal(town.coins, coins + P.levelDef(n).coins);
    assert.equal(!!done.newStage, n === 6 || n === 11 || n === 16, 'a new rank is announced when the stage changes');
    assert.equal(done.level.major, n % 5 === 0);
    xpAt[n] = st.xp;
    campaignSaves.push(JSON.stringify(town));
  }
  for (const n of [10, 11]) {
    const old = JSON.parse(campaignSaves[n - 1]);
    old.progression.rulesVersion = 2;
    P.ensure(old);
    assert.ok(P.mechanicUnlocked(old.progression, 'vacation'));
    assert.equal(P.mechanicUnlocked(old.progression, 'theme_park'), n === 11);
    assert.equal(P.ensure(old).upgraded, false);
  }
  completedCampaign = JSON.parse(JSON.stringify(town));
  P.ensure(completedCampaign);
  assert.equal(completedCampaign.progression.level, 20);
  assert.equal(P.commutersOf(JSON.parse(campaignSaves[10])).length, 6);
  assert.equal(P.claim(completedCampaign, claimId(111)), null);
  assert.equal(completedCampaign.coins, town.coins);
  assert.equal(P.unlocked(completedCampaign.progression, 'building', 'factory', B.factory), true);
  assert.equal(P.nextLevel(town.progression), null, 'the pathway stops at the last active level');
  assert.equal(P.status(town).pathwayComplete, true);
  // After the last active level nothing in today's catalog stays locked.
  for (const key of Object.keys(B)) assert.ok(P.unlocked(town.progression, 'building', key, defOf(key)), key + ' should be open after level 20');
  for (const key of Object.keys(F)) assert.ok(P.unlocked(town.progression, 'furniture', key, F[key]), key);
  if (process.env.PIGCITY_VERBOSE) console.log('XP when each level was claimed in the scripted campaign:', xpAt);
}

// ---- placing an existing town on the pathway ----
{
  // A small existing village: nothing is removed, owned content stays available, no rewards are issued.
  const town = newTown(); delete town.progression;
  town.pigs.push(pig({ job: { x: 2, y: 2, map: 'city' } }), pig({ job: { x: 2, y: 2, map: 'city' } }), pig());
  add(town, 'hutch'); add(town, 'hay'); add(town, 'cafe'); add(town, 'bank'); add(town, 'sushi', 1, { map: 'city' });
  town.buildings[0].house = { items: [{ k: 'jacuzzi' }, { k: 'bed' }] };
  town.goalsDone = ['a', 'b', 'c'];
  const before = JSON.stringify({ b: town.buildings, c: town.city, p: town.pigs, coins: town.coins });
  const made = P.ensure(town);
  assert.equal(made.created, 'assessed');
  const p = town.progression;
  assert.equal(p.mode, 'legacy'); assert.equal(p.origin, 'existing');
  assert.equal(p.level, 3, 'meets levels 1-3 from its real state');
  assert.deepEqual(Object.keys(p.done), ['1', '2', '3']);
  assert.ok(Object.values(p.done).every(d => d.src === 'assessed' && d.claim === undefined && d.coins === undefined));
  assert.equal(JSON.stringify({ b: town.buildings, c: town.city, p: town.pigs, coins: town.coins }), before, 'placement changes nothing in the town');
  assert.ok(p.owned.includes('building:bank') && p.owned.includes('furniture:jacuzzi') && p.owned.includes('mechanic:job_city') && p.owned.includes('mechanic:banking'));
  // Legacy mode: nothing that could be built before is locked, whatever the town's level.
  for (const key of Object.keys(B)) assert.ok(P.unlocked(p, 'building', key, defOf(key)), key + ' must stay available in Legacy mode');
  for (const key of Object.keys(F)) assert.ok(P.unlocked(p, 'furniture', key, F[key]), key);
  for (const m of Object.keys(P.MECHANICS)) assert.ok(P.mechanicUnlocked(p, m), m);
  assert.equal(P.goalAvailable(p, 'bronson', B), true);
  // The player may opt in to Campaign locks, and back out again, as often as they like.
  assert.equal(P.setMode(town, 'campaign'), 'campaign');
  assert.equal(P.unlocked(p, 'building', 'bank', B.bank), true, 'what the town already has stays buildable above its level');
  assert.equal(P.unlocked(p, 'furniture', 'jacuzzi', F.jacuzzi), true);
  assert.equal(P.unlocked(p, 'building', 'sushi', B.sushi), true);
  assert.equal(P.unlocked(p, 'building', 'fire', B.fire), false, 'in Campaign mode, content it never had follows the pathway');
  assert.equal(P.setMode(town, 'campaign'), null, 'already in that mode');
  assert.equal(P.setMode(town, 'free'), 'legacy');
  assert.equal(P.unlocked(p, 'building', 'fire', B.fire), true);
  add(town, 'fire');                                   // built while in Legacy mode
  assert.equal(P.setMode(town, 'campaign'), 'campaign');
  assert.equal(P.unlocked(p, 'building', 'fire', B.fire), true, 'something built in Legacy mode is not taken away by switching to Campaign');
  assert.equal(P.setMode(town, 'legacy'), 'legacy');
  town.buildings.pop();
  assert.equal(P.status(town).freeMode, 'legacy'); assert.equal(P.status(town).locks, false);
  // The next level is earned the normal way, with its reward.
  assert.equal(P.status(town).target.number, 4);
  // A second load does not re-assess.
  const again = JSON.stringify(p); P.ensure(town); assert.equal(JSON.stringify(town.progression), again);
}
{
  // A large established city with no market or factory is placed at the Village Charter.
  const town = newTown(); delete town.progression;
  while (town.pigs.length < 30) town.pigs.push(pig({ job: { x: 2, y: 2, map: 'city' } }));
  add(town, 'hutch', 8); add(town, 'hay', 6); add(town, 'water', 4);
  for (const t of ['cafe', 'salon', 'toys', 'bank', 'park', 'vet', 'school', 'library', 'fire', 'police', 'townhall', 'hospital']) add(town, t);
  add(town, 'tree', 12); town.buildings.slice(0, 6).forEach(b => { b.lvl = 2; });
  town.buildings[0].house = { items: Array.from({ length: 14 }, () => ({ k: 'sofa' })) };
  // furn 4: like the real pre-pathway towns, whose hand-placed furniture counter is low. Not held against them.
  town.stats = { jobPay: 5747, custPay: 258, ups: 20, furn: 4 }; town.goalsDone = Array.from({ length: 25 }, (_, i) => 'g' + i);
  town.hoods.home.push({ id: 1 }, { id: 2 }); for (let i = 0; i < 40; i++) town.roads.home.push(i + ',3');
  town.progression = undefined;
  // Town requests did not exist before the pathway and happiness is a momentary condition: neither is held
  // against an existing town when it is placed.
  town.pigs.forEach(q => { q.joy = 30; });
  P.ensure(town);
  assert.equal(town.progression.level, 10, 'an established town without a market or factory reaches the Village Charter');
  assert.equal(P.status(town).target.number, 11);
  assert.ok(Object.values(town.progression.done).every(d => d.src === 'assessed'));
  // One pig short of level 10: placed at level 9, and level 10 is earned with its reward when the 24th pig arrives.
  const almost = JSON.parse(JSON.stringify(town)); delete almost.progression; almost.pigs.length = 23;
  P.ensure(almost);
  assert.equal(almost.progression.level, 9);
  almost.pigs.forEach(q => { q.joy = 90; }); almost.pigs.push(pig({ joy: 90, job: { x: 2, y: 2, map: 'city' } }));
  assert.equal(P.observe(almost).ready, true);
  assert.equal(P.claim(almost, claimId(50)).coins, 250);
}

// ---- Sandbox ----
{
  const town = newTown('sandbox'); P.ensure(town);
  assert.equal(town.progression.mode, 'sandbox');
  for (const key of Object.keys(B)) assert.ok(P.unlocked(town.progression, 'building', key, defOf(key)));
  assert.equal(P.gateOf(town.progression, 'building', 'bbb', B.bbb), null);
  // A Campaign town can switch to Sandbox and back. What it built meanwhile stays available.
  const campaign = newTown(); P.ensure(campaign);
  assert.equal(campaign.progression.origin, 'new'); assert.equal(campaign.progression.freeBuild, false);
  assert.equal(P.setMode(campaign, 'legacy'), null, 'Legacy is for towns that existed before the pathway');
  assert.equal(P.setMode(campaign, 'free'), 'sandbox'); assert.equal(campaign.progression.freeBuild, true);
  add(campaign, 'bbb', 1, { map: 'city' });
  assert.equal(P.setMode(campaign, 'campaign'), 'campaign');
  assert.equal(P.unlocked(campaign.progression, 'building', 'bbb', B.bbb), true);
  assert.equal(P.unlocked(campaign.progression, 'building', 'pcse', B.pcse), false);
  assert.equal(campaign.progression.freeBuild, true, 'the save remembers that it has played without locks');
  // The pathway still tracks a sandbox town honestly.
  P.observe(town); assert.ok(P.claim(town, claimId(7)));
}

// ---- town requests ----
{
  const town = newTown(); P.ensure(town); P.observe(town); P.claim(town, claimId(1));
  const needs = { needs: [{ key: 'fire', name: 'Fire protection', status: 'unmet' }, { key: 'parks', name: 'Parks', status: 'unmet' }] };
  const env = { needs, needTypes: { fire: ['fire'], parks: ['park'] }, name: (kind, key) => key };
  town.pigs.forEach(q => { q.joy = 50; }); // unhappy town, short of beds soon
  while (town.pigs.length < 8) town.pigs.push(pig({ joy: 50 }));
  let r = P.updateRequests(town, env);
  assert.equal(r.added.length, 2);
  assert.deepEqual(r.added.map(q => q.tpl), ['more_homes', 'hay_supply']);
  // The fire station and the park are locked at level 1, so the town is never asked for them.
  const all = () => town.progression.requests.active.map(q => q.tpl);
  assert.ok(!all().includes('service_need'));
  const coins = town.coins;
  add(town, 'hutch'); add(town, 'hay');
  r = P.updateRequests(town, env);
  assert.deepEqual(r.completed.map(q => q.tpl), ['more_homes', 'hay_supply']);
  assert.equal(town.coins, coins + 2 * P.requestReward(1));
  assert.equal(town.progression.requests.done, 2);
  assert.equal(P.metric(town, 'requests_done'), 2);
  // Completed templates rest for two game days; other real conditions take their place.
  assert.ok(r.added.every(q => !['more_homes', 'hay_supply'].includes(q.tpl)));
  assert.deepEqual(r.added.map(q => q.tpl), ['cheer_up', 'beautify']);
  // Removing and rebuilding does not complete a request twice.
  town.buildings.pop(); add(town, 'hay');
  assert.deepEqual(P.updateRequests(town, env).completed, []);
  // At most four requests are counted per game day; the rest wait for tomorrow and are not lost.
  town.progression.requests.today = 4;
  town.pigs.forEach(q => { q.joy = 90; }); add(town, 'tree', 3);
  assert.deepEqual(P.updateRequests(town, env).completed, []);
  assert.equal(town.progression.requests.active.length, 2);
  town.clock += P.GAME_DAY;
  assert.equal(P.updateRequests(town, env).completed.length, 2);
  // Once the park is unlocked the unmet parks need becomes a request (fire stays locked).
  town.progression.level = 3; town.progression.requests.active = []; town.progression.requests.last = {};
  town.pigs.forEach(q => { q.joy = 90; }); add(town, 'hutch', 3); add(town, 'hay', 3); add(town, 'water', 2);
  r = P.updateRequests(town, env);
  const service = r.added.find(q => q.tpl === 'service_need');
  assert.ok(service && /parks/.test(service.label) && /build a park/.test(service.label) && !/fire/i.test(service.label), service && service.label);
  // Goal badges that need locked content are hidden until they are possible.
  const p1 = Object.assign(P.blank('campaign'), { level: 1 });
  assert.equal(P.goalAvailable(p1, 'shop1', B), false); assert.equal(P.goalAvailable(p1, 'pet10', B), true);
  assert.equal(P.goalAvailable(Object.assign(P.blank('campaign'), { level: 2 }), 'shop1', B), true);
  assert.equal(P.goalAvailable(Object.assign(P.blank('campaign'), { level: 3 }), 'mall', B), false);
  assert.equal(P.goalAvailable(Object.assign(P.blank('campaign'), { level: 4 }), 'mall', B), false);
  assert.equal(P.goalAvailable(Object.assign(P.blank('campaign'), { level: 5 }), 'mall', B), true);
  assert.equal(P.goalAvailable(Object.assign(P.blank('sandbox'), { level: 1 }), 'bronson', B), true);
}

// ---- migration ----
async function migration() {
  let PGlite;
  try { ({ PGlite } = require(process.env.PIGCITY_PGLITE || '@electric-sql/pglite')); }
  catch (e) { console.log('city progression: PGlite not installed; skipped the migration checks'); return; }
  const db = await PGlite.create();
  const alice = '10000000-0000-0000-0000-000000000001', bob = '10000000-0000-0000-0000-000000000002';
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as
        $$select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb$$;
      grant usage on schema auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    `);
    const run = async (sql, params) => (await db.query(sql, params)).rows;
    const dir = path.join(__dirname, '../supabase/migrations');
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort())
      await db.exec('begin;\n' + fs.readFileSync(path.join(dir, file), 'utf8') + '\ncommit;');
    await run('insert into auth.users (id, email) values ($1, $2), ($3, $4)', [alice, 'alice@example.test', bob, 'bob@example.test']);
    const role = async (name, player = '') => {
      await db.exec('reset role');
      await run("select set_config('request.jwt.claim.sub', $1, false)", [player]);
      await db.exec('set role ' + name);
    };

    // Compare the effective schema after replaying all immutable migrations.
    // ---- definitions match the game ----
    await role('anon');
    assert.deepEqual((await run('select building_type,level,beds from public.city_home_levels order by 1,2')).map(r=>r.beds),Object.keys(life.beds).sort().flatMap(k=>life.beds[k]));
    const catalog = await run('select * from public.city_life_catalog order by building_type');
    assert.equal(catalog.length,20);
    for(const row of catalog) {
      const d=life.byType[row.building_type];
      assert.deepEqual([row.name,row.cost,row.job_title,row.opens,row.closes,row.spend,row.program,row.unlock_level],
        [d.name,d.cost,d.job,d.start,d.end,d.spend,d.menu.split('|'),d.level]);
    }
    await assert.rejects(run("update public.city_home_levels set beds=99"),/permission denied/);
    const stages = await run('select * from public.city_development_stages order by stage_number');
    assert.deepEqual(stages.map(s => [s.stage_number, s.stage_key, s.name, s.level_from, s.level_to]), P.STAGES.map(s => [s.number, s.key, s.name, s.from, s.to]));
    const levels = await run('select * from public.city_level_definitions order by level_number');
    assert.equal(levels.length, 50);
    for (const l of P.LEVELS) {
      const row = levels[l.number - 1];
      assert.deepEqual([row.level_key, row.name, row.description, row.icon_key, row.xp_required, row.is_major, row.status, row.waits_for, row.stage_number, row.next_level, row.definition_version],
        [l.key, l.name, l.description, l.icon, l.xp, l.major, l.status, l.needs, l.stage, l.number < 50 ? l.number + 1 : null, P.VERSION]);
    }
    const reqs = await run('select * from public.city_level_requirements order by level_number, sort_order');
    const jsReqs = P.LEVELS.flatMap(l => l.requirements);
    assert.equal(reqs.length, jsReqs.length);
    reqs.forEach((row, i) => {
      const q = jsReqs[i];
      assert.deepEqual([row.requirement_key, row.level_number, row.sort_order, row.metric, row.params, row.target === null ? null : Number(row.target), row.counts_for_assessment, row.label, row.hint],
        [q.key, q.level, q.order, q.metric, q.params, q.target, q.assessed, q.label, q.hint]);
    });
    const rewards = await run("select level_number, amount from public.city_milestone_rewards where reward_kind = 'coins' order by level_number");
    assert.deepEqual(rewards.map(w => w.amount), P.LEVELS.map(l => l.coins));
    const unlocks = await run('select * from public.city_unlockables order by unlock_key');
    assert.deepEqual(unlocks.map(u => [u.unlock_key, u.kind, u.content_key, u.level_number, u.collection_key]),
      P.UNLOCKS.slice().sort((a, b) => (a.key < b.key ? -1 : 1)).map(u => [u.key, u.kind, u.content, u.level, u.collection]));
    const sources = await run('select * from public.city_xp_sources order by sort_order');
    assert.deepEqual(sources.map(s => [s.source_key, s.name, s.branch_key, s.metric, s.params, Number(s.unit_size), s.tiers]),
      P.XP_SOURCES.map(s => [s.key, s.name, s.branch, s.metric, s.params, s.unit, s.tiers]));
    const tiers = await run('select branch_key, tier, title, xp_required from public.city_branch_tiers order by branch_key, tier');
    assert.deepEqual(tiers.map(t => [t.branch_key, t.tier, t.title, t.xp_required]),
      P.BRANCHES.slice().sort((a, b) => (a.key < b.key ? -1 : 1)).flatMap(b => b.tiers.map((title, i) => [b.key, i + 1, title, P.BRANCH_TIERS[i]])));
    assert.equal((await run('select count(*)::int n from public.city_level_prerequisites'))[0].n, 49);
    // Definitions are read-only for players and nobody outside the function can touch progression.
    await assert.rejects(run("update public.city_level_definitions set xp_required = 0 where level_number = 2"));
    await assert.rejects(run('select * from public.city_progression'));
    await assert.rejects(run('select public.sync_city_progression($1, 1)', ['20000000-0000-0000-0000-000000000001']));
    await role('authenticated', alice);
    await assert.rejects(run("insert into public.city_milestone_rewards (level_number, reward_kind, amount) values (1, 'coins', 9999)"));

    // ---- SQL metrics equal the game's metrics on real-shaped saves ----
    await db.exec('reset role');
    const fixtures = [completedCampaign];
    { const t = newTown(); P.ensure(t); fixtures.push(t); }
    {
      const t = newTown(); P.ensure(t);
      for (let i = 0; i < 17; i++) t.pigs.push(pig({ joy: 40 + i * 3.37, age: i % 4 ? 300 : 20, job: i % 3 ? { x: 1, y: 1, map: 'home' } : null }));
      t.pigs.push({ id: 900, joy: 'bad', age: null, job: [] }, 7, null);
      add(t, 'hutch', 3, { lvl: 2 }); add(t, 'hutch', 1, { lvl: 3 }); add(t, 'hutch', 1, { lvl: 9 }); add(t, 'hay', 3, { lvl: 3 }); add(t, 'water', 2, { lvl: 2 });
      for (const k of ['cafe', 'cafe', 'salon', 'bank', 'park', 'vet', 'school', 'fire', 'police', 'townhall', 'tree', 'tree', 'flowers', 'pond', 'haymill']) add(t, k);
      add(t, 'sushi', 2, { map: 'city', lvl: 2 }); add(t, 'factory', 1, { map: 'city' }); t.city.push('junk', { x: 1 });
      t.park = { rides: [{ type: 'ferris', x: 1, y: 1, lvl: 2 }] };
      t.buildings[0].house = { items: [{ k: 'bed' }, { k: 'sofa' }, { k: 'jacuzzi' }] }; t.buildings[1].room = { items: [{ k: 'rug' }] };
      t.buildings[5].house = { items: 'nope' }; t.buildings[5].room = { items: [{ k: 'lamp' }, { k: 'tv' }] };
      t.stats = { jobPay: 1234.9, custPay: 77, ups: 5, bogus: 'x' }; t.goalsDone = ['a', 'b', 'c', 'd'];
      t.roads = { home: ['1,1', '1,2', '1,3'], city: ['4,4'] }; t.hoods = { home: [{ id: 1, preset: 'cozy' }], city: [] }; t.islands = { home: [{ id: 1 }, { id: 2 }] };
      t.coins = 912.6; t.clock = 2941.17; t.progression.requests.done = 3;
      fixtures.push(t);
    }
    { const t = newTown(); P.ensure(t); t.pigs = []; t.buildings = []; t.city = []; t.stats = null; t.goalsDone = null; t.roads = null; delete t.clock; fixtures.push(t); }
    {
      const t = newTown();
      const job = { x: 2, y: 2, map: 'city' };
      const resident = { id: 80, job };
      t.city.push({ type: 'tree', x: 7, y: 7 });
      t.pigs = [resident, resident, { id: 81, job: { ...job, map: 'home' } },
        { id: 82, job: { ...job, x: 9 } }, { id: 83, job: { ...job, x: 7, y: 7 } },
        { id: 84, job, working: false }, { job }, { id: 85, job: { ...job, x: '2' } }];
      t.buildings.push({ type: 'market', x: 2, y: 2 });
      assert.deepEqual(P.commutersOf(t).map(c => c.pig.id), [80, 84]);
      for (const [i, type] of ['lighthouse', 'marina', 'seafoodshop', 'haymill', C.types[0]].entries()) {
        t.city.push({ type, x: 30 + i, y: 9 });
        t.pigs.push({ id: 90 + i, job: { map: 'city', x: 30 + i, y: 9 } });
      }
      assert.deepEqual(P.commutersOf(t).map(c => c.pig.id), [80, 84, 90, 91, 92, 93, 94]);
      assert.equal(P.metric(t, 'building_count', { types: ['market', 'factory'], map: 'city' }), 0);
      fixtures.push(t);
    }
    const cases = [];
    for (const l of P.LEVELS.filter(x => x.status === 'active')) for (const q of l.requirements) cases.push([q.metric, q.params]);
    for (const s of P.XP_SOURCES) cases.push([s.metric, s.params]);
    for (const m of ['housing_capacity', 'coins', 'days', 'requests_done']) cases.push([m, {}]);
    cases.push(['building_count', { types: ['hutch'], min_level: 2 }], ['building_count', {}], ['coverage', { types: ['hay', 'factory'], per: 6 }], ['nonsense', {}]);
    let compared = 0;
    for (const state of fixtures) {
      const marks = P.readMarks(state, null), ctx = P.context(marks);
      for (const [name, params] of cases) {
        const rows = await run('select pigcity_private.city_metric($1::jsonb, $2, $3::jsonb, $4, $5::jsonb) v', [JSON.stringify(state), name, JSON.stringify(params), ctx.xp, JSON.stringify(ctx.tiers)]);
        assert.equal(Number(rows[0].v), P.metric(state, name, params, ctx), `metric ${name} ${JSON.stringify(params)}`);
        compared++;
      }
      const dbMarks = (await run('select pigcity_private.city_marks($1::jsonb, $2::jsonb) m', [JSON.stringify(state), '{}']))[0].m;
      assert.deepEqual(dbMarks, marks);
      for (const s of P.XP_SOURCES) for (const mark of [0, 1, 4, 5, 6, 24, 25, 26, 99, 100, 101, 2500, 99999]) {
        const rows = await run('select pigcity_private.city_source_xp($1::jsonb, $2, $3) v', [JSON.stringify(s.tiers), s.unit, mark]);
        assert.equal(rows[0].v, P.sourceXp(s, mark), `xp ${s.key} @ ${mark}`);
      }
    }
    assert.ok(compared > 150);

    // ---- sync_city_progression ----
    await role('authenticated', alice);
    const town = newTown(); P.ensure(town);
    const [{ id: townId }] = await run("insert into public.towns (player_id, name, state, pig_count, building_count, coins) values ($1, 'Clover', $2::jsonb, 5, 5, 80) returning id", [alice, JSON.stringify(town)]);
    let version = 1;
    const push = async () => { version = (await run('select public.save_town($1, $2, $3::jsonb) v', [townId, version, JSON.stringify(town)]))[0].v; return version; };
    const sync = async (v = version) => (await run('select public.sync_city_progression($1, $2) r', [townId, v]))[0].r;

    // Before anything is claimed: a progression row, XP from the checkpoint, no completions.
    let r = await sync();
    assert.equal(r.status, 'ok'); assert.equal(r.mode, 'campaign'); assert.equal(r.city_level, 1); assert.equal(r.verified_level, 0);
    assert.equal(r.development_xp, P.context(town.progression.marks).xp);
    assert.deepEqual(r.completions, []);
    const events0 = await run('select source_key, mark_from, mark_to, xp from public.city_xp_events where town_id = $1 order by source_key', [townId]);
    assert.equal(events0.reduce((n, e) => n + e.xp, 0), r.development_xp, 'XP history adds up to the XP total');
    assert.deepEqual(await run('select count(*)::int n from public.city_unlock_records where town_id = $1', [townId]), [{ n: 0 }]);

    // Claim level 1 in the game, save, sync: verified, reward recorded once.
    P.observe(town); P.claim(town, claimId(1)); await push();
    r = await sync();
    assert.deepEqual(r.completions, [{ level: 1, verification: 'server_verified', source: 'earned' }]);
    assert.equal(r.verified_level, 1);
    const again = await sync();
    assert.deepEqual(again, r, 'syncing the same version again changes nothing');
    assert.deepEqual(await run('select level_number, amount, claim_id from public.city_reward_claims where town_id = $1', [townId]), [{ level_number: 1, amount: 20, claim_id: claimId(1) }]);
    assert.equal((await run('select count(*)::int n from public.city_xp_events where town_id = $1', [townId]))[0].n, events0.length);

    // A stale version is refused without writing.
    assert.deepEqual(await sync(version - 1), { status: 'stale', version });

    // Level 2 earned for real: unlock records appear with the completion.
    town.pigs.push(pig(), pig()); add(town, 'hay'); P.observe(town);
    const two = P.claim(town, claimId(2)); assert.ok(two); await push();
    r = await sync();
    assert.deepEqual(r.completions.map(c => [c.level, c.verification]), [[1, 'server_verified'], [2, 'server_verified']]);
    const opened = (await run("select unlock_key from public.city_unlock_records where town_id = $1 and source = 'level' and level_number = 2 order by 1", [townId])).map(u => u.unlock_key);
    assert.deepEqual(opened, P.unlocksAt(2).map(u => u.key).sort());
    assert.equal((await run('select city_level, development_xp from public.city_progression where town_id = $1', [townId]))[0].city_level, 2);

    // A save that claims a level its checkpoint cannot support is recorded as client_reported, not verified.
    const cheat = JSON.parse(JSON.stringify(town));
    town.progression.done[3] = { day: 1, src: 'earned', claim: claimId(3), coins: 40 }; town.progression.level = 3;
    await push(); r = await sync();
    assert.deepEqual(r.completions.map(c => [c.level, c.verification]), [[1, 'server_verified'], [2, 'server_verified'], [3, 'client_reported']]);
    assert.equal(r.city_level, 3); assert.equal(r.verified_level, 2);
    // An inflated XP mark in the save changes reported_xp only.
    town.progression.marks.homes = 5000; await push(); r = await sync();
    assert.ok(r.reported_xp > r.development_xp + 1000);
    assert.equal(r.development_xp, P.context(P.readMarks(Object.assign({}, town, { progression: cheat.progression }), null)).xp);
    town.progression.marks.homes = 3;
    // Once the town really meets level 3, the same completion becomes verified (the claim is not paid again).
    add(town, 'hutch'); town.pigs.push(pig({ job: { x: 2, y: 2, map: 'city' } })); town.pigs[0].job = { x: 2, y: 2, map: 'city' }; add(town, 'cafe'); town.goalsDone = ['a', 'b', 'c'];
    await push(); r = await sync();
    assert.equal(r.verified_level, 3);
    assert.equal((await run('select count(*)::int n from public.city_reward_claims where town_id = $1', [townId]))[0].n, 3);
    // Reporting a different claim id for a level already claimed is flagged and ignored.
    town.progression.done[2].claim = claimId(99); await push(); r = await sync();
    assert.deepEqual(r.duplicate_claims, [2]);
    assert.equal((await run('select claim_id from public.city_reward_claims where town_id = $1 and level_number = 2', [townId]))[0].claim_id, claimId(2));
    // An assessed level is never accepted unless the checkpoint supports it.
    town.progression.done[4] = { day: 1, src: 'assessed' }; await push(); r = await sync();
    assert.equal(r.city_level, 3);
    delete town.progression.done[4];
    // Marks never fall: demolishing does not lower XP, rebuilding does not add any.
    const xpBefore = r.development_xp;
    town.buildings = town.buildings.filter(b => b.type !== 'cafe'); await push(); r = await sync(); assert.equal(r.development_xp, xpBefore);
    add(town, 'cafe'); await push(); r = await sync(); assert.equal(r.development_xp, xpBefore);
    const total = (await run('select sum(xp)::int n from public.city_xp_events where town_id = $1', [townId]))[0].n;
    assert.equal(total, r.development_xp);
    // The mode follows the save in both directions; the record keeps that the town has played without locks.
    assert.equal(r.free_build_used, false); assert.equal(r.origin, 'new');
    assert.equal(P.setMode(town, 'free'), 'sandbox'); await push(); r = await sync(); assert.equal(r.mode, 'sandbox'); assert.equal(r.free_build_used, true);
    assert.equal(P.setMode(town, 'campaign'), 'campaign'); await push(); r = await sync(); assert.equal(r.mode, 'campaign'); assert.equal(r.free_build_used, true);
    await assert.rejects(run("update public.city_progression set mode = 'established' where town_id = $1", [townId]));
    // Reporting views.
    const overview = (await run('select * from public.city_progression_overview where town_id = $1', [townId]))[0];
    assert.equal(overview.city_level, 3); assert.equal(overview.level_name, 'Open for Business'); assert.equal(overview.stage_name, 'Tiny Settlement');
    assert.equal(overview.next_level, 4); assert.equal(Number(overview.levels_completed), 3); assert.equal(Number(overview.reward_coins_claimed), 90);
    assert.ok((await run('select * from public.city_xp_by_source where town_id = $1', [townId])).length >= 5);
    // Players cannot write progression rows themselves.
    await assert.rejects(run('update public.city_progression set city_level = 50 where town_id = $1', [townId]));
    await assert.rejects(run("insert into public.city_level_completions (town_id, level_number, source, verification, game_day, town_version) values ($1, 9, 'assessed', 'client_reported', 1, 1)", [townId]));
    await assert.rejects(run('delete from public.city_reward_claims where town_id = $1', [townId]));

    // An existing town (no progression before): placed from its state in Legacy mode, owned content recorded, no rewards.
    const old = newTown(); delete old.progression;
    old.pigs.push(pig({ job: { x: 2, y: 2, map: 'city' } }), pig({ job: { x: 2, y: 2, map: 'city' } }), pig());
    add(old, 'hutch'); add(old, 'hay'); add(old, 'cafe'); add(old, 'bank'); old.goalsDone = ['a', 'b', 'c'];
    old.buildings[0].house = { items: [{ k: 'jacuzzi' }] };
    const [{ id: oldId }] = await run("insert into public.towns (player_id, name, state, pig_count, building_count, coins) values ($1, 'Old Town', $2::jsonb, 8, 9, 80) returning id", [alice, JSON.stringify(old)]);
    assert.deepEqual((await run('select public.sync_city_progression($1, 1) r', [oldId]))[0].r, { status: 'no_progression', version: 1 }, 'a save from before the pathway is left alone');
    P.ensure(old);
    const v2 = (await run('select public.save_town($1, 1, $2::jsonb) v', [oldId, JSON.stringify(old)]))[0].v;
    r = (await run('select public.sync_city_progression($1, $2) r', [oldId, v2]))[0].r;
    assert.equal(r.mode, 'legacy'); assert.equal(r.origin, 'existing'); assert.equal(r.free_build_used, true); assert.equal(r.city_level, 3); assert.equal(r.verified_level, 3);
    assert.ok(r.completions.every(c => c.source === 'assessed' && c.verification === 'server_verified'));
    assert.deepEqual(await run('select count(*)::int n from public.city_reward_claims where town_id = $1', [oldId]), [{ n: 0 }]);
    const kept = (await run("select unlock_key from public.city_unlock_records where town_id = $1 and source = 'owned' order by 1", [oldId])).map(u => u.unlock_key);
    assert.ok(kept.includes('building:bank') && kept.includes('furniture:jacuzzi') && kept.includes('mechanic:banking'));

    // Placement does not hold a momentary condition against an existing town: an unhappy, under-employed town
    // that has built and earned what levels 1-5 ask for is still placed at level 5 (town requests are waived too).
    const glum = newTown(); delete glum.progression;
    while (glum.pigs.length < 12) glum.pigs.push(pig({ joy: 20 }));
    glum.pigs.forEach(q => { q.joy = 20; }); glum.pigs[0].job = { x: 2, y: 2, map: 'city' }; glum.pigs[1].job = { x: 2, y: 2, map: 'city' };
    add(glum, 'hutch', 2); add(glum, 'hay', 2); add(glum, 'water'); add(glum, 'cafe'); add(glum, 'park'); add(glum, 'vet'); add(glum, 'salon'); add(glum, 'tree', 5);
    glum.buildings[0].lvl = 2; glum.stats = { jobPay: 900 }; glum.goalsDone = Array.from({ length: 9 }, (_, i) => 'g' + i);
    P.ensure(glum);
    assert.equal(glum.progression.level, 5);
    const [{ id: glumId }] = await run("insert into public.towns (player_id, name, state, pig_count, building_count, coins) values ($1, 'Glum', $2::jsonb, 12, 9, 80) returning id", [alice, JSON.stringify(glum)]);
    r = (await run('select public.sync_city_progression($1, 1) r', [glumId]))[0].r;
    assert.equal(r.city_level, 5); assert.equal(r.verified_level, 5);
    assert.ok(r.completions.every(c => c.source === 'assessed' && c.verification === 'server_verified'));
    // The same claim made as an earned level is not verified: the checkpoint shows happiness 20, not 70.
    const eager = JSON.parse(JSON.stringify(glum)); eager.progression = Object.assign(P.blank('campaign'), { marks: glum.progression.marks, level: 5 });
    for (let n = 1; n <= 5; n++) eager.progression.done[n] = { day: 1, src: 'earned', claim: claimId(200 + n), coins: 1 };
    const [{ id: eagerId }] = await run("insert into public.towns (player_id, name, state, pig_count, building_count, coins) values ($1, 'Eager', $2::jsonb, 12, 9, 80) returning id", [alice, JSON.stringify(eager)]);
    r = (await run('select public.sync_city_progression($1, 1) r', [eagerId]))[0].r;
    assert.deepEqual(r.completions.map(c => c.verification), ['server_verified', 'server_verified', 'server_verified', 'server_verified', 'client_reported']);
    assert.equal(r.verified_level, 4);

    // Bob cannot sync or read Alice's town.
    // A full 1→20 campaign verifies from its saved town. A repeated sync grants one reward.
    const [{ id: commuterId }] = await run("insert into public.towns (player_id,name,state,pig_count,building_count,coins) values ($1,'Commuter',$2::jsonb,5,5,100) returning id", [alice, campaignSaves[0]]);
    for (const [i, snapshot] of campaignSaves.entries()) {
      const version = i === 0 ? 1 : (await run('select public.save_town($1,$2,$3::jsonb) v', [commuterId, i, snapshot]))[0].v;
      const result = (await run('select public.sync_city_progression($1,$2) r', [commuterId, version]))[0].r;
      assert.equal(result.verified_level, i + 1);
    }
    const retry = (await run('select public.sync_city_progression($1,20) r', [commuterId]))[0].r;
    assert.equal(retry.verified_level, 20);
    assert.deepEqual(await run('select amount,claim_id from public.city_reward_claims where town_id=$1 and level_number=11', [commuterId]), [{amount: 120, claim_id: claimId(111)}]);
    assert.equal((await run("select level_number from public.city_unlock_records where town_id=$1 and unlock_key='building:factory'", [commuterId]))[0].level_number, 11);
    await role('authenticated', bob);
    await assert.rejects(run('select public.sync_city_progression($1, $2)', [townId, version]), /not_found/);
    for (const table of ['city_progression', 'city_level_completions', 'city_reward_claims', 'city_unlock_records', 'city_xp_events', 'city_branch_progress', 'city_progression_overview', 'city_xp_by_source'])
      assert.deepEqual(await run(`select * from public.${table}`), [], table);
    // A claim id that already paid a reward cannot pay again in another town.
    const copy = newTown(); P.ensure(copy); P.observe(copy); P.claim(copy, claimId(1));
    const [{ id: copyId }] = await run("insert into public.towns (player_id, name, state, pig_count, building_count, coins) values ($1, 'Copy', $2::jsonb, 5, 5, 100) returning id", [bob, JSON.stringify(copy)]);
    r = (await run('select public.sync_city_progression($1, 1) r', [copyId]))[0].r;
    assert.deepEqual(r.duplicate_claims, [1]); assert.deepEqual(r.completions, []);
    // Deleting a town removes its progression with it.
    await role('authenticated', alice);
    await run('delete from public.towns where id = $1', [oldId]);
    await db.exec('reset role');
    assert.deepEqual(await run('select count(*)::int n from public.city_level_completions where town_id = $1', [oldId]), [{ n: 0 }]);
  } finally {
    await db.close();
  }
}

migration().then(() => console.log('city progression: all checks passed')).catch(e => { console.error(e); process.exit(1); });

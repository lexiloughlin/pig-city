'use strict';
// Page scripts for the City Journey browser checks. Each case opens the game with ?debug&paused, optionally
// with a save placed in localStorage first, and runs `script` in the page. Used by
// scripts/test-city-journey-browser.cjs (Electron) and scripts/test-city-journey-chrome.cjs (Chrome).
// The scripts only touch a throwaway browser profile; they never read a real player's save.

// A town saved before the City Journey existed: no `progression` field at all.
function oldTown() {
  const pig = (id, name, job) => ({ id, name, skin: { base: '#c96d2c', ear: '#e0a08a' }, x: 260 + id * 9, y: 220, tx: 260, ty: 220, wait: 1, face: 1, food: 85, water: 85, joy: 82,
    health: 100, age: 999, petCd: 0, poopT: 9, coinT: 5, hop: 0, job: job ? { x: 2, y: 2, slot: id % 4, map: 'city' } : null });
  const b = (type, x, y, extra) => Object.assign({ type, x, y, t: 0 }, extra);
  return {
    schema: 7, coins: 900, hay: 40, water: 40, veg: 20, time: 500, clock: 1300, breedT: 20, born: 2, best: 9, prod: {}, babiesOff: true,
    buildings: [b('hutch', 1, 1, { lvl: 2 }), b('hutch', 4, 1), b('hutch', 7, 1), b('hay', 2, 7), b('hay', 3, 7), b('water', 12, 2), b('garden', 4, 7),
      b('cafe', 10, 5), b('bank', 12, 5), b('park', 14, 5), b('tree', 15, 7), b('flowers', 16, 7)],
    city: [b('office', 2, 2, { map: 'city' }), b('sushi', 6, 2, { map: 'city' })],
    pigs: [pig(1, 'Toki', true), pig(2, 'Mochi', true), pig(3, 'Poke', true), pig(4, 'Miso Soup'), pig(5, 'Masaki'), pig(6, 'Sakura'), pig(7, 'Hana'), pig(8, 'Yuki'), pig(9, 'Momo')],
    poops: [], goalsDone: ['build1', 'hire1', 'shop1', 'pop6'], stats: { built: 9, hires: 3, jobPay: 400, ups: 1 },
  };
}

const helpers = `
  const pc = window.__pc, J = window.PigCityJourney, P = window.PigCityProgression;
  const verify = (ok, message) => { if (!ok) throw Error(message); };
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const saved = () => JSON.parse(localStorage.getItem('pigcity-v1'));
  const tool = k => document.querySelector('#tools .tool[data-k="' + k + '"]');
  const tab = c => document.querySelector('#tabs .tab[data-c="' + c + '"]').click();
  if ($('tutorial')) $('tutorial').hidden = true;
`;

// A synthetic Village Charter town one job short of Commuter Town.
function commuterTown() {
  const P = require('../assets/js/city-progression');
  const town = oldTown();
  while (town.pigs.length < 28) {
    const id = town.pigs.length + 1;
    town.pigs.push({ ...town.pigs[5], id, name: 'Resident ' + id });
  }
  for (const pig of town.pigs) pig.noJob = true;
  town.city.push({ type: 'market', x: 9, y: 4, t: 0, map: 'city' });
  town.pigs[3].job = { map: 'city', x: 9, y: 4, slot: 0 };
  town.pigs[4].job = { map: 'city', x: 9, y: 4, slot: 1 };
  town.roads = { home: Array.from({ length: 30 }, (_, i) => (i % 10) + ',' + Math.floor(i / 10)), city: [] };
  town.stats.jobPay = 30000;
  town.progression = P.blank('campaign');
  town.progression.level = 10;
  for (let n = 1; n <= 10; n++) town.progression.done[n] = { day: 1, src: 'assessed' };
  town.progression.marks = P.readMarks(town, { homes: 25, upgrades: 30, services: 9, jobs: 18 });
  return town;
}

const commuterCase = {
  name: 'Village Charter to Commuter Town through the resident job selector',
  save: JSON.stringify(commuterTown()),
  script: `(async () => { ${helpers}
    const G = pc.G;
    verify(!J.gate('building','market') && J.gate('building','factory')?.level === 11, 'The market opens before the factory');
    J.tick(); J.open(11);
    const roster = () => [...document.querySelectorAll('.jdetail button[data-commuter]')];
    verify(roster().length === 5, 'Five named residents have Job City workplaces');
    const mochi = roster().find(b => b.dataset.commuter === '2');
    verify(mochi && mochi.textContent.includes('Mochi'), 'The roster links Mochi by resident ID');
    mochi.click();
    verify(pc.selectedPig === 2 && $('pName').textContent === 'Mochi', 'The roster opens the actual resident');
    $('pigDismiss').click();
    const sakura = [...document.querySelectorAll('#piglist .pigrow')].find(b => b.textContent.includes('Sakura'));
    verify(sakura, 'Sakura appears in the residents list after closing the pig card');
    sakura.click();
    const job = $('jobSel');
    job.value = 'city:9,4';
    job.dispatchEvent(new Event('change', { bubbles: true }));
    J.tick(); J.open(11);
    verify(roster().length === 6 && J.status().ready, 'The sixth hire unlocks the claim');
    const money = G.coins;
    document.querySelector('.jdetail .jclaim').click();
    verify(G.progression.level === 11 && G.coins === money + 120, 'The level paid 120 coins');
    verify(!J.gate('building','factory'), 'The Hay Factory opens');
    verify(J.claim() === null && G.coins === money + 120, 'A repeat claim pays nothing');
    pc.save();
    return { ok: true };
  })()`,
  reload: `(async () => { ${helpers}
    const G = pc.G;
    verify(G.progression.level === 11 && G.progression.done[11].coins === 120, 'The milestone and claim survive reload');
    verify(P.commutersOf(G).length === 6 && !J.gate('building','factory'), 'Six assignments and the factory survive reload');
    return { ok: true };
  })()`,
};

const CASES = [
  commuterCase,
  {
    name: 'a new Campaign town: locks, objectives, claim, celebration, persistence',
    save: null,
    script: `(async () => { ${helpers}
      const G = pc.G;
      verify(J.started && G.progression.mode === 'campaign' && G.progression.level === 1, 'A new town starts the Campaign at Level 1');
      verify(G.babiesOff === false, 'Campaign towns start with piglets on');
      verify(!$('journeyBtn').hidden && !$('journeyPanel').hidden, 'The City Journey button and card are shown');
      // Catalog: locked content is visible, explained, and cannot be selected.
      tab('biz');
      const cafe = tool('cafe');
      verify(cafe && cafe.classList.contains('jlocked') && /City Level 2/.test(cafe.title) && !cafe.disabled, 'The café is shown as locked until Level 2');
      cafe.click(); await wait(150);
      verify($('journeyDialog').open, 'Clicking a locked building opens the City Journey');
      verify(document.querySelector('.jnode.selected').dataset.level === '2', 'The pathway opens at the milestone that unlocks it');
      verify(document.querySelector('.junlock.flash'), 'The locked item is highlighted in the milestone');
      verify(cafe.getAttribute('aria-pressed') === 'false', 'A locked building is not selected for building');
      // All 50 milestones are on the road and can be inspected.
      verify(document.querySelectorAll('.jnode').length === 50, 'The pathway shows all 50 levels');
      document.querySelector('.jnode[data-level="37"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); await wait(50);
      verify(/Corporate Row/.test(document.querySelector('.jdetail h3').textContent) && /not been built yet/.test(document.querySelector('.jdetail').textContent), 'A planned level is inspectable and says it is not playable');
      verify(!document.querySelector('.jdetail .jclaim'), 'A planned level cannot be claimed');
      $('journeyClose').click();
      tab('home');
      verify(!tool('hutch').classList.contains('jlocked'), 'Homes are available from Level 1');
      // Goal badges that need locked content are not offered.
      verify(!J.goalAvailable('shop1') && J.goalAvailable('pet10') && !/Open for Business/.test($('goals').textContent), 'A goal that needs a locked shop is not offered yet');
      // Upgrades are a mechanic that opens at Level 3.
      verify(pc.upgrade(G.buildings[0]) === false && !G.buildings[0].lvl, 'Upgrading is locked before Level 3');
      $('journeyClose').click();
      // Level 1: the welcome milestone.
      J.tick();
      const coins0 = G.coins;
      verify(document.querySelector('#journeyPanel .jclaim'), 'Level 1 is ready to claim');
      document.querySelector('#journeyPanel .jclaim').click(); await wait(150);
      verify($('journeyCelebrate').open && /Founders/.test($('journeyCelebrate').textContent), 'The celebration screen opens');
      verify(G.coins === coins0 + 20, 'The Level 1 reward is paid once');
      document.querySelector('#journeyCelebrate .btn').click();
      verify(J.claim() === null && G.coins === coins0 + 20, 'A level cannot be claimed twice');
      // Level 2 needs a real change in the town: one more resident and a second Hay Field.
      verify(!J.status().ready, 'Level 2 is not ready yet');
      G.pigs.push(Object.assign({}, G.pigs[0], { id: 9001, name: 'Testpig', friend: null, job: null, trackingId: undefined }));
      G.buildings.push({ type: 'hay', x: 9, y: 9, t: 0 });
      J.tick();
      verify(J.status().ready, 'Level 2 is ready after the town really meets it');
      const coins1 = G.coins;
      $('journeyBtn').click(); await wait(150);
      const text = $('journeyCelebrate').textContent;
      verify($('journeyCelebrate').open && /First Harvest/.test(text) && /Level 1/.test(text) && /Level 2/.test(text), 'Level-up shows the previous and new level');
      verify(/\\+30 coins/.test(text) && /Hay Latte Café/.test(text) && /Next milestone/.test(text) && /Open for Business/.test(text), 'It lists the reward, the unlocks and the next milestone');
      verify(G.coins === coins1 + 30 && G.progression.level === 2, 'Level 2 is recorded with its reward');
      document.querySelector('#journeyCelebrate .btn').click();
      tab('biz');
      verify(!tool('cafe').classList.contains('jlocked'), 'The café unlocks in the catalog at Level 2');
      verify(tool('salon').classList.contains('jlocked'), 'Later shops stay locked');
      verify(J.goalAvailable('shop1'), 'The shop goal is offered once a shop can be built');
      const kept = saved().progression;
      verify(kept.level === 2 && kept.done['2'].src === 'earned' && /^[0-9a-f-]{36}$/.test(kept.done['2'].claim), 'Progress is in the save with its claim id');
      // A delayed projection from an old signed-in account cannot appear after sign-out.
      let finishCloud;
      J.cloudSaved({ client: { rpc: () => new Promise(resolve => { finishCloud = resolve; }) }, userId: 'old-user', townId: 'old-town', version: 1 });
      verify(typeof finishCloud === 'function', 'The old account projection was in flight');
      J.cloudDisconnected();
      finishCloud({ data: { status: 'ok', city_level: 11 }, error: null }); await wait(0);
      verify(J.cloud.result === null, 'An old account projection is ignored after disconnect');
      J.cloudSaved({ client: { rpc: async () => ({ data: { status: 'ok', city_level: 2, verified_level: 2, development_xp: 250 }, error: null }) }, userId: 'next-user', townId: 'next-town', version: 1 });
      await wait(0);
      verify(J.cloud.result?.city_level === 2, 'A new account may sync its own projection immediately');
      J.cloudDisconnected();
      return { ok: true, level: G.progression.level, coins: G.coins };
    })()`,
    reload: `(async () => { ${helpers}
      const G = pc.G;
      verify(G.progression.level === 2 && G.progression.mode === 'campaign', 'Level 2 survives a reload');
      const coins = G.coins; J.tick();
      verify(J.claim() === null && G.coins === coins, 'Nothing is paid again after a reload');
      verify(J.status().target.number === 3, 'The next milestone is Level 3');
      return { ok: true };
    })()`,
  },
  {
    name: 'an existing town from before the City Journey: placed, preserved, grandfathered',
    save: JSON.stringify(oldTown()),
    script: `(async () => { ${helpers}
      const G = pc.G;
      verify(G.progression.mode === 'legacy' && G.progression.origin === 'existing', 'An existing town joins in Legacy mode, not as a new Campaign');
      verify(G.progression.assessed.backup === true && Object.keys(localStorage).some(k => /before-migration/.test(k)), 'A checkpoint of the town as it was is kept on the device first');
      verify(G.progression.level === 4, 'It is placed at the level its real state supports (4), got ' + G.progression.level);
      verify(Object.values(G.progression.done).every(d => d.src === 'assessed' && !d.claim), 'Levels reached before the Journey are marked as assessed, with no reward');
      verify(Math.abs(G.coins - 900) < 60, 'No coins are paid for assessed levels');
      verify(G.buildings.length >= 12 && G.city.some(b => b.type === 'sushi') && G.pigs.length >= 9, 'Every building and resident is still there');
      verify(G.buildings.some(b => b.type === 'bank') && G.buildings.some(b => b.type === 'park'), 'Buildings above its level are kept');
      verify(G.babiesOff === true, 'An existing town keeps its piglet setting');
      // Legacy mode: nothing that could be built before is locked, in any tab or map.
      for (const c of ['home', 'biz', 'town', 'help', 'district', 'decor', 'street', 'plan', 'tool']) { tab(c); verify(!document.querySelector('#tools .tool.jlocked'), 'Nothing is locked in ' + c); }
      document.querySelector('#viewtabs .vtab[data-v="city"]').click(); await wait(100);
      for (const c of ['cdown', 'cbiz', 'cdecor']) { tab(c); verify(!document.querySelector('#tools .tool.jlocked'), 'Nothing is locked in Job City ' + c); }
      document.querySelector('#viewtabs .vtab[data-v="home"]').click(); await wait(100);
      verify(!$('growBtn').classList.contains('jgated') && !$('vacationBtn').classList.contains('jgated'), 'Big projects stay available');
      verify(pc.upgrade(G.buildings.find(b => b.type === 'hay')) === true, 'Upgrades stay available');
      J.open(); await wait(100);
      verify(/Legacy mode/.test(document.querySelector('.jtop').textContent), 'The screen says the town is in Legacy mode');
      verify(/Reached before the Journey/.test(document.querySelector('.jmap').textContent), 'Assessed levels are labelled on the pathway');
      // It still takes part: the next milestone has live objectives and a reward.
      verify(J.status().target.number === 5 && /\\+100 coins/.test(document.querySelector('.jdetail').textContent), 'The next milestone can be earned with its reward');
      // Opting in to Campaign locks, and back out again.
      document.querySelector('.jtabs button[data-tab="xp"]').click(); await wait(50);
      $('journeySwitchMode').click(); await wait(100); $('askYes').click(); await wait(150);
      verify(G.progression.mode === 'campaign', 'The player can opt in to Campaign mode');
      $('journeyClose').click(); tab('biz');
      verify(!tool('bank').classList.contains('jlocked'), 'In Campaign mode the bank it already has can still be built');
      verify(tool('toys').classList.contains('jlocked'), 'and a shop it never had waits for its milestone');
      J.open(); document.querySelector('.jtabs button[data-tab="xp"]').click(); await wait(50);
      verify(/Switch to Legacy mode/.test($('journeySwitchMode').textContent), 'Switching back is offered');
      $('journeySwitchMode').click(); await wait(100); $('askYes').click(); await wait(150);
      verify(G.progression.mode === 'legacy', 'Switching back to Legacy mode works');
      $('journeyClose').click(); tab('biz');
      verify(!document.querySelector('#tools .tool.jlocked'), 'and every lock is gone again');
      verify(saved().progression.mode === 'legacy' && saved().buildings.length === G.buildings.length, 'The placement is saved without changing the town');
      return { ok: true };
    })()`,
  },
  {
    name: 'a Sandbox town: nothing is locked',
    save: (() => { const t = oldTown(); t.buildings = t.buildings.slice(0, 7); t.city = [t.city[0]]; t.pigs = t.pigs.slice(0, 5); t.goalsDone = []; t.stats = {}; t.progression = { v: 1, mode: 'sandbox', fresh: true }; return JSON.stringify(t); })(),
    script: `(async () => { ${helpers}
      const G = pc.G;
      verify(G.progression.mode === 'sandbox', 'The town is a Sandbox');
      for (const c of ['home', 'biz', 'town', 'help', 'decor', 'plan', 'tool']) { tab(c); verify(!document.querySelector('#tools .tool.jlocked'), 'Nothing is locked in ' + c); }
      verify(pc.upgrade(G.buildings[0]) === true, 'Upgrades work in a Sandbox');
      verify(!$('growBtn').classList.contains('jgated'), 'Big projects are open');
      J.tick(); verify(J.status().target.number === 1, 'The pathway still tracks a Sandbox town');
      return { ok: true };
    })()`,
  },
  {
    name: 'starting a new town: choose Campaign or Sandbox; the old town is backed up first',
    save: JSON.stringify(oldTown()),
    navigates: true,
    script: `(async () => { ${helpers}
      verify(pc.G.progression.mode === 'legacy', 'Starts from an existing town in Legacy mode');
      $('resetBtn').click(); await wait(150);
      verify(!$('askBox').hidden, 'Starting over asks for confirmation first');
      $('askYes').click(); await wait(250);
      verify($('journeyMode').open, 'Then it offers Campaign or Sandbox');
      verify(document.querySelectorAll('#journeyMode .jmodecard').length === 2, 'Both choices are offered');
      setTimeout(() => document.querySelector('#journeyMode .jmodecard[value="sandbox"]').click(), 50);
      return { ok: true };
    })()`,
    reload: `(async () => { ${helpers}
      const G = pc.G;
      verify(G.progression.mode === 'sandbox' && G.progression.level === 1, 'The new town is a Sandbox at Level 1');
      verify(G.buildings.length === 5 && !G.buildings.some(b => b.type === 'bank'), 'It is a brand new town');
      verify(Object.keys(localStorage).some(k => /before-reset/.test(k)), 'The previous town was kept as a checkpoint on this device');
      tab('biz'); verify(!document.querySelector('#tools .tool.jlocked'), 'Nothing is locked in the Sandbox');
      return { ok: true };
    })()`,
  },
];

module.exports = { CASES, oldTown, commuterCase };

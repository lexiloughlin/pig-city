const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-squeakville-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));
app.whenReady().then(async () => {
  let win;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    const wc = win.webContents;
    wc.on('console-message', e => {
      if (/Uncaught|draw failed|update failed|init failed|District squeakville:/.test(e.message)) errors.push(e.message);
    });
    const run = source => wc.executeJavaScript(source);
    const open = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await open();
    const result = await run(`(async () => {
      const pc = __pc, G = pc.G;
      const verify = (ok, message) => { if (!ok) throw Error(message); };
      const find = id => document.getElementById(id);
      const tab = id => document.querySelector('#tabs [data-c="' + id + '"]');
      find('tutorial').hidden = true;
      pc.pause();
      const primaryHouses = G.buildings.filter(b => b.type === 'hutch');
      const original = JSON.stringify(G.buildings);
      const cityBefore = JSON.stringify(G.city);
      const site = pc.planSqueakville();
      verify(site?.bridge.length === 2, 'A site is linked by two bridge tiles');
      G.coins = 0;
      try { pc.buildSqueakville(site); throw Error('Expected an insufficient funds error'); }
      catch (err) { verify(/You need/.test(err.message), err.message); }
      verify(G.islands.home.length === 0 && JSON.stringify(G.buildings) === original, 'Insufficient funds cannot modify the town');

      // The older export kept this empty 9×12 island on the Job City map.
      const legacy = { id: 702750772, name: 'squeakville', x: -14, y: -16, w: 9, h: 12 };
      G.islands.city.push(legacy);
      G.hoods.city.push({ ...legacy, id: legacy.id + 1, island: legacy.id, zone: 'down' });
      G.bridges.city = ['-12,-4', '-12,-3', '-12,-2'];
      G.coins = 6000;
      pc.save();
      const cost = pc.squeakvilleCost(site, legacy);
      find('squeakvilleBtn').click();
      verify(find('askTitle').textContent.includes('Move the empty Squeakville plot'), 'Older island has a relocation confirmation');
      find('askNo').click();
      await Promise.resolve();
      verify(!G.islands.home.length && G.islands.city.includes(legacy) && G.coins === 6000, 'Cancel leaves the existing save untouched');
      find('squeakvilleBtn').click();
      find('askForm').dispatchEvent(new Event('submit', { cancelable: true }));
      await Promise.resolve();
      const island = G.islands.home[0];
      verify(island?.id === legacy.id && G.coins === 6000 - cost, 'Relocation keeps the ID and charges the confirmed price');
      verify(!G.islands.city.includes(legacy) && JSON.stringify(G.city) === cityBefore && G.bridges.city.length === 3, 'Existing Job City infrastructure stays');
      const backup = JSON.parse(PigSaveHistory.browser(localStorage).read(PigSaveHistory.browser(localStorage).list().find(entry => entry.reason === 'before-construction').id));
      verify(backup.islands.city[0].id === legacy.id && backup.coins === 6000, 'Pre-build backup contains the original island');
      verify(JSON.stringify(G.buildings.slice(0, JSON.parse(original).length)) === original, 'Mainland buildings stay intact');
      const active = () => document.querySelector('.vtab.isle[aria-selected="true"]')?.textContent;
      verify(active().includes('Squeakville') && find('buildTitle').textContent.includes('Squeakville'), 'Island tab and build title selected');
      verify(['home', 'town', 'help', 'district', 'plan'].every(id => tab(id)), 'Home Town catalog is available');

      const area = G.hoods.home.find(h => h.island === island.id);
      const buildings = G.buildings.filter(b => b.did === area.id);
      const occupied = new Set([...area.roads]);
      for (const b of buildings) {
        const n = pc.sz(b.type);
        for (let x = b.x; x < b.x + n; x++) for (let y = b.y; y < b.y + n; y++) {
          const key = x + ',' + y;
          verify(x >= island.x && x < island.x + island.w && y >= island.y && y < island.y + island.h && !occupied.has(key), 'Footprints fit and stay off streets');
          occupied.add(key);
        }
      }
      verify(['hutch', 'hay', 'water', 'garden', 'cafe', 'diner', 'school', 'hospital', 'townhall', 'park', 'police', 'fire', 'bank'].every(t => buildings.some(b => b.type === t)), 'The starter town has homes, shops, and services');

      const home = buildings.find(b => b.type === 'hutch');
      const otherResidents = G.pigs.slice();
      const mainlandCapacity = primaryHouses.length * 4;
      while (G.pigs.length <= mainlandCapacity) G.pigs.push({ ...G.pigs[0], id: 1000 + G.pigs.length });
      verify(pc.residents().get(G.pigs[mainlandCapacity].id) === home || buildings.includes(pc.residents().get(G.pigs[mainlandCapacity].id)), 'Island cottages take residents');
      G.pigs = otherResidents;
      pc.goInside(home);
      document.querySelector('#roomChoices button').click();
      tab('food').click();
      verify(document.querySelector('#tools [data-k="ramen-bowl"]'), 'Island homes use the regular interiors and catalog');
      find('leaveBuilding').click();
      verify(active().includes('Squeakville'), 'Leaving an island building returns to its island tab');

      const worker = G.pigs.find(p => !p.emma), cafe = buildings.find(b => b.type === 'cafe');
      Object.assign(worker, { x: 20, y: pc.T * 12.5, loc: 'home', food: 100, water: 100, joy: 100, health: 100, nap: 0 });
      G.hay = G.water = G.veg = 100;
      verify(pc.hire(worker, cafe, true), 'The island café accepts Home Town workers');
      const tile = value => Math.floor(value / pc.T);
      const bridge = new Set(G.bridges.home);
      let usedBridge = false;
      for (let i = 0; i < 1300 && !worker.working; i++) {
        pc.tick(1 / 30);
        if (tile(worker.x) < 0 && tile(worker.x) >= -2) {
          verify(bridge.has(tile(worker.x) + ',' + tile(worker.y)), 'Worker crosses on the bridge');
          usedBridge = true;
        }
      }
      verify(usedBridge && worker.working, 'A mainland pig walks across the bridge and starts work on the island');
      const hay = G.hay;
      pc.productionTick(40);
      verify(G.hay > hay, 'Hay production includes the island farm');
      pc.save();
      find('squeakvilleBtn').click();
      verify(G.islands.home.length === 1, 'Revisiting does not build a duplicate');
      return { id: island.id, count: buildings.length, cost };
    })()`);
    assert.ok(result.count >= 30 && result.cost > 0);
    await open();
    const restored = await run(`(() => {
      const G = __pc.G, h = G.hoods.home.find(h => h.island === ${result.id});
      document.getElementById('squeakvilleBtn').click();
      return {
        kind: G.islands.home[0].kind,
        count: G.buildings.filter(b => b.did === h.id).length,
        tab: document.querySelector('.vtab.isle[aria-selected="true"]').textContent.trim()
      };
    })()`);
    assert.deepEqual(restored, { kind: 'squeakville', count: result.count, tab: '🏝️ Squeakville Island' });
    assert.deepEqual(errors, []);
    console.log('Squeakville browser test passed (legacy relocation, backup, Home Town catalog, housing, bridge crossing, jobs, production, reload).');
    win.destroy();
    app.quit();
  } catch (error) {
    console.error(error, errors);
    if (win) win.destroy();
    app.exit(1);
  }
});

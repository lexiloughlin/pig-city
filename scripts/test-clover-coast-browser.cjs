const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pig-city-clover-coast-')));
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  let code = 0;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    const window = new BrowserWindow({ show: false, width: 1440, height: 1000, webPreferences: { backgroundThrottling: false } });
    window.webContents.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
    });
    await window.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const run = code => window.webContents.executeJavaScript(code);
    const result = await run(`(() => {
      const game = __pc;
      const check = (condition, message) => { if (!condition) throw Error(message); };
      const site = game.planCloverCoast();
      check(site, 'No Clover Coast site');
      const before = JSON.stringify(game.G);
      try { game.buildCloverCoast(site); throw Error('Insufficient funds accepted'); }
      catch (error) { check(/need/.test(error.message), 'Wrong insufficient-funds error'); }
      check(JSON.stringify(game.G) === before, 'Failed build changed town');
      check(!game.cloverCoastSiteOK({ ...site, x: 0 }), 'Mainland site accepted');
      const oldBuildings = JSON.stringify(game.G.buildings);
      game.G.coins = 100000;
      const cost = game.cloverCoastCost(site);
      const island = game.buildCloverCoast(site, 'Clover Coast');
      check(game.G.coins === 100000 - cost, 'Wrong island charge');
      check(game.G.islands.home.filter(item => item.kind === 'coast').length === 1, 'Wrong island count');
      const hood = game.hoods('home').find(item => item.island === island.id);
      const added = game.G.buildings.filter(item => item.did === hood.id);
      check(hood.preset === 'clover_coast', 'Coast preset missing');
      check(added.some(item => item.type === 'lighthouse'), 'Lighthouse missing');
      check(added.some(item => item.type === 'marina'), 'Marina missing');
      check(added.some(item => item.type === 'seafoodshop'), 'Seafood shop missing');
      check(added.some(item => item.type === 'beachhome'), 'Beach home missing');
      check(added.every(item => item.trackingId && item.coast === island.trackingId), 'Stable coast identity missing');
      check(game.G.coast.locationId === island.trackingId, 'Coast runtime metadata missing');
      check(JSON.stringify(game.G.buildings.slice(0, JSON.parse(oldBuildings).length)) === oldBuildings, 'Existing buildings changed');
      check(game.G.buildings.some(item => item.type === 'beachhome' && item.room), 'Beach home interior missing');
      for (const type of game.CloverCoast.types) {
        const canvas = document.createElement('canvas');
        canvas.width = 500; canvas.height = 420;
        game.isoBuilding(canvas.getContext('2d'), { type, lvl: 2, x: 0, y: 0 }, { x: 250, y: 310 });
      }
      game.goIsland('home', island);
      game.renderHoods();
      check([...document.querySelectorAll('.vtab.isle')].some(tab => tab.textContent.includes('Clover Coast')), 'Island tab missing');
      const walk = game.walk('home', hood);
      for (const activity of ['stay', 'eat', 'shop', 'sail', 'sightsee']) {
        check(walk.spots.some(spot => spot.k === activity), 'Missing reachable ' + activity + ': ' + walk.spots.map(spot => spot.k).join(', '));
      }
      const venues = ['lighthouse', 'marina', 'seafoodshop'].map(type => added.find(item => item.type === type));
      game.G.clock = 140;
      for (let index = 0; index < venues.length; index++) game.hire(game.G.pigs[index], venues[index], true);
      game.G.hay = game.G.water = game.G.veg = 10000;
      for (let index = 0; index < 1500; index++) game.tick(1 / 30);
      check(added.some(item => (item.rev || 0) > 0), 'Staffed coastal venues earned no tourism revenue');
      check(game.G.stats.jobPay > 0, 'Coastal employees earned no wages');
      const snapshot = JSON.stringify(game.G);
      try { game.buildCloverCoast(site); throw Error('Duplicate coast accepted'); }
      catch (error) { check(/already exists/.test(error.message), 'Wrong duplicate error'); }
      check(JSON.stringify(game.G) === snapshot, 'Duplicate build changed town');
      game.save();
      return {
        id: island.id, trackingId: island.trackingId, cost,
        buildings: added.length, schema: game.G.schema,
        revenue: added.reduce((sum, item) => sum + (item.rev || 0), 0)
      };
    })()`);
    const loaded = new Promise(resolve => window.webContents.once('did-finish-load', resolve));
    window.reload();
    await loaded;
    assert.equal(await run(`__pc.G.islands.home.find(item => item.id === ${result.id}).name`), 'Clover Coast');
    assert.equal(await run(`__pc.G.islands.home.find(item => item.id === ${result.id}).trackingId`), result.trackingId);
    assert.equal(await run(`__pc.G.buildings.filter(item => item.did === __pc.hoods('home').find(hood => hood.island === ${result.id}).id).length`), result.buildings);
    await run(`document.getElementById('cloverCoastBtn').click();`);
    assert.equal(await run(`__pc.G.islands.home.filter(item => item.kind === 'coast').length`), 1);
    assert.deepEqual(errors, []);
    console.log('PASS Clover Coast browser: atomic build, stable identities, backup, required buildings, routes, staffing revenue, rendering, duplicate prevention and reload');
    window.destroy();
  } catch (error) {
    console.error(error);
    console.error('Renderer errors:', errors);
    code = 1;
  } finally {
    app.exit(code);
  }
});

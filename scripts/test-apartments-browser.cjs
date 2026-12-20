// Wheek Heights: placement, 2x2 footprint, initialized furnished interior,
// stable identity, reload, rotation prevention and removal.
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-apartments-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));

app.whenReady().then(async () => {
  let win;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*'] },
      (_, done) => done({ cancel: true }),
    );
    win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    const wc = win.webContents;
    wc.on('console-message', event => {
      if (/Uncaught|draw failed|update failed|init failed/.test(event.message)) errors.push(event.message);
    });
    await win.loadFile(path.join(__dirname, '../index.html'), {
      query: { debug: '1', paused: '1' },
    });

    const placed = await wc.executeJavaScript(`(async () => {
      const pc = __pc;
      const G = pc.G;
      document.getElementById('tutorial').hidden = true;
      pc.pause();
      G.coins = 1000;
      pc.setView('home');
      pc.setTool(null);
      const positions = G.pigs.map(p => [p.x, p.y]);
      for (const pig of G.pigs) { pig.x = -2000; pig.y = -2000; }
      pc.draw();

      pc.setTool('aptower');
      const point = pc.toScr(20.15, 16.15);
      document.querySelector('canvas#c, #stage canvas').dispatchEvent(
        new MouseEvent('click', { clientX: point.x, clientY: point.y, bubbles: true }),
      );

      const tower = G.buildings.find(b => b.type === 'aptower');
      if (!tower) throw Error('Wheek Heights did not place');
      if (tower.x !== 20 || tower.y !== 16) throw Error('Tower placed on unexpected tiles');
      if (pc.sz(tower.type) !== 2) throw Error('Tower footprint is not 2x2');
      if (G.coins !== 700) throw Error('Tower cost was not deducted');
      if (!tower.trackingId) throw Error('Tower has no stable tracking identity');
      if (!tower.house) throw Error('Tower interior was not initialized at placement');
      if (pc.canRotate(tower) || pc.rotateBuilding(tower) || tower.rot) throw Error('Tower must not rotate');

      pc.goInside(tower);
      pc.enterRoom('Lobby');
      pc.tick(.016, 20);
      pc.draw();
      if (!tower.house.items.some(item => item.k === 'couch')) throw Error('Lobby furniture missing');
      pc.enterRoom('Apartment 1A');
      for (const key of ['bed', 'couch', 'table', 'fridge', 'plant']) {
        if (!tower.house.items.some(item => item.k === key)) throw Error('Apartment starter furniture missing: ' + key);
      }
      pc.setView('home');
      pc.save();
      G.pigs.forEach((pig, i) => { [pig.x, pig.y] = positions[i]; });
      return {
        trackingId: tower.trackingId,
        x: tower.x,
        y: tower.y,
        furniture: tower.house.items.map(item => item.k),
        apartmentFurnitureCount: tower.house.items.length,
      };
    })()`);

    assert(placed.trackingId);
    assert.equal(placed.apartmentFurnitureCount >= 13, true);
    assert(placed.furniture.includes('bed'));
    assert(placed.furniture.includes('couch'));
    assert(placed.furniture.includes('fridge'));

    await win.loadFile(path.join(__dirname, '../index.html'), {
      query: { debug: '1', paused: '1' },
    });
    const reloaded = await wc.executeJavaScript(`(() => {
      const tower = __pc.G.buildings.find(b => b.type === 'aptower');
      return tower ? {
        trackingId: tower.trackingId,
        x: tower.x,
        y: tower.y,
        furnitureCount: tower.house?.items?.length || 0,
      } : null;
    })()`);
    assert(reloaded);
    assert.equal(reloaded.trackingId, placed.trackingId);
    assert.equal(reloaded.x, placed.x);
    assert.equal(reloaded.y, placed.y);
    assert(reloaded.furnitureCount >= 13);

    const manipulation = await wc.executeJavaScript(`(async () => {
      const pc = __pc;
      const G = pc.G;
      const tower = G.buildings.find(b => b.type === 'aptower');
      if (!tower) throw Error('Tower missing after reload');
      G.pigs = [];

      pc.setTool('bulldoze');
      const point = pc.toScr(tower.x + .5, tower.y + .5);
      document.querySelector('canvas#c, #stage canvas').dispatchEvent(
        new MouseEvent('click', { clientX: point.x, clientY: point.y, bubbles: true }),
      );
      if (G.buildings.some(b => b === tower)) throw Error('Bulldoze did not remove tower');

      G.buildings.push({ type: 'aptower', x: 20, y: 16, t: 0, trackingId: 'tower-box-clear' });
      const plan = pc.boxClearPlan('home', 20, 16, 2, 2);
      if (plan.buildings.length !== 1 || plan.buildings[0].type !== 'aptower') throw Error('Box clear did not find tower');
      pc.setTool(null);
      return { bulldozed: true, boxClearFound: plan.buildings.length };
    })()`);
    assert.deepEqual(manipulation, { bulldozed: true, boxClearFound: 1 });
    assert.deepEqual(errors, []);
    console.log('PASS Wheek Heights apartments: seamless 2x2 placement, stable identity, furnished interior, reload, no rotation, and clearing');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (win) win.destroy();
    app.quit();
  }
});

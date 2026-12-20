// Hay Mill in the game page: the mill opens with its own account, staffed processing turns pantry surplus into
// bales, all three level layouts draw, the furniture tab only appears inside the mill, functional furniture adds a
// station, the panel works, and the state survives a reload. Run with: npx electron scripts/test-hay-mill-browser.cjs
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-hay-mill-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));
app.whenReady().then(async () => {
  let win, code = 0;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
    const wc = win.webContents;
    wc.on('console-message', e => { if (/Uncaught|draw failed|update failed|init failed/.test(e.message)) errors.push(e.message); });
    const load = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    await load();
    const result = await wc.executeJavaScript(`(async () => {
      const pc = __pc, G = pc.G, verify = (ok, message) => { if (!ok) throw Error(message); };
      const wait = ms => new Promise(r => setTimeout(r, ms));
      pc.pause();
      document.getElementById('tutorial').hidden = true;
      G.coins = 1000; G.hay = 200;
      const b = { type: 'haymill', x: 9, y: 4, t: 0, trackingId: crypto.randomUUID() };
      G.buildings.push(b);
      pc.millTick(5);
      verify(b.mill && b.mill.version === 1 && b.mill.cash + b.mill.expenses === PigHayMill.START_CASH, 'The mill opens with working capital');
      // staff it: two adults at work there
      const adults = G.pigs.filter(p => p.age >= 90).slice(0, 2);
      for (const [i, p] of adults.entries()) { p.job = { x: b.x, y: b.y, slot: i }; p.working = true; p.trip = null; }
      const units = () => G.hay + b.mill.raw + b.mill.bales * 2 + b.mill.batches.length * 4;
      const before = units();
      G.time = 15; pc.millTick(5);
      verify(b.mill.raw + b.mill.batches.length * 4 > 0, 'The mill bought surplus hay and started processing');
      G.time = 60; pc.millTick(5);
      verify(b.mill.bales > 0, 'A staffed baler finished bales');
      verify(Math.abs(units() - before) < 1e-9, 'Hay is conserved');
      // levels and layouts
      for (const lv of [1, 2, 3]) {
        b.lvl = lv;
        verify(pc.workplaceLayout('haymill', b).stations.length === PigHayMill.LEVELS[lv].workers, 'Level ' + lv + ' has a station per worker');
        pc.select(b); document.getElementById('goInBtn').click(); await wait(400);
        verify(pc.curCats()[0][0] === 'haymill', 'Mill furniture tab inside the mill');
        document.querySelector('[data-v="home"]').click(); await wait(200);
      }
      // functional furniture
      b.lvl = 1; b.room = b.room || { wall: 0, floor: 0, items: [] }; b.room.items = b.room.items || [];
      b.room.items.push({ k: 'mill-hay-processor', x: 2, y: 4 });
      verify(PigHayMill.stations(b).processor === 2, 'A placed processor adds a station');
      // panel and counter
      pc.select(b); pc.renderMillBox(b);
      verify(/Raw hay/.test(document.getElementById('millBox').textContent), 'Mill panel shows stock');
      const counter = [...document.querySelectorAll('#millBox button')].find(btn => btn.textContent.includes('Buy a bale'));
      const beforeCounter = { bales: b.mill.bales, hay: G.hay, coins: G.coins };
      verify(counter && !counter.disabled, 'Mill counter purchase button is available');
      counter.click();
      verify(b.mill.bales === beforeCounter.bales - 1 && G.hay === beforeCounter.hay + 2 && G.coins < beforeCounter.coins, 'Counter moves stock and payment through its real UI');
      G.time = 65; pc.millTick(5);
      return { mill: JSON.parse(JSON.stringify(b.mill)), buildingId: b.trackingId };
    })()`);
    assert.ok(result.mill.sold > 0);
    await wc.executeJavaScript('__pc.save()');
    await load();
    const after = await wc.executeJavaScript(`(() => { const b = __pc.G.buildings.find(q => q.trackingId === ${JSON.stringify(result.buildingId)}); return b && b.mill; })()`);
    assert.deepEqual(after, result.mill, 'Mill inventory, capital, batches and stable IDs survive a reload');
    assert.deepEqual(errors, []);
    console.log('hay mill browser: all checks passed');
  } catch (e) { console.error(e); code = 1; }
  finally { if (win) win.destroy(); app.exit(code); }
});

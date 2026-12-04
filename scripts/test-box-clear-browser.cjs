// Box clear: dragging a box with the Bulldoze tool removes buildings, roads and sidewalks inside it,
// keeps homes the pigs still need, backs the town up first, drops emptied districts and prunes
// today's earnings board. Run with: npx electron scripts/test-box-clear-browser.cjs
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-box-clear-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));
app.whenReady().then(async () => {
  let win;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    const wc = win.webContents;
    wc.on('console-message', e => { if (/Uncaught|draw failed|update failed|init failed/.test(e.message)) errors.push(e.message); });
    await win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const result = await wc.executeJavaScript(`(async () => {
      const pc = __pc, G = pc.G, verify = (ok, message) => { if (!ok) throw Error(message); };
      document.getElementById('tutorial').hidden = true;
      const confirm = () => setTimeout(() => document.getElementById('askYes').click(), 50);
      const homes = G.buildings.filter(b => b.type === 'hutch').length;
      const box = (() => { const L = G.buildings; return [Math.min(...L.map(b => b.x)) - 1, Math.min(...L.map(b => b.y)) - 1]; })();
      const w = Math.max(...G.buildings.map(b => b.x)) + 3 - box[0], h = Math.max(...G.buildings.map(b => b.y)) + 3 - box[1];
      const plan = pc.boxClearPlan('home', box[0], box[1], w, h);
      verify(plan.keptHomes === homes, 'Homes the pigs need are kept');
      verify(plan.buildings.every(b => b.type !== 'hutch'), 'No needed home is in the plan');
      G.jd.place = { '🏡 Nowhere Shop': 4, '🎢 Ride': 1 }; G.jd.total = 5;
      const coins = G.coins, removed = plan.buildings.length, refund = plan.refund;
      confirm(); await pc.boxClear(box[0], box[1], w, h);
      verify(G.buildings.length === homes, 'Only the needed homes remain');
      verify(G.coins === coins + refund, 'Refund matches the plan');
      verify(!('🏡 Nowhere Shop' in G.jd.place) && G.jd.place['🎢 Ride'] === 1 && G.jd.total === 5, 'Earnings board pruned, total kept');
      verify(Object.keys(localStorage).some(k => k.includes('before-construction')), 'A backup was saved first');
      // Cancelling changes nothing.
      G.buildings.push({ type: 'flowers', x: box[0], y: box[1], t: 0 });
      const before = JSON.stringify(G.buildings);
      setTimeout(() => document.getElementById('askNo').click(), 50);
      await pc.boxClear(box[0], box[1], 1, 2);
      verify(JSON.stringify(G.buildings) === before, 'Cancel keeps everything');
      return { removed };
    })()`);
    assert.ok(result.removed > 0);
    assert.deepEqual(errors, []);
    console.log('box clear: all checks passed');
  } catch (e) { console.error(e); process.exitCode = 1; }
  finally { if (win) win.destroy(); app.quit(); }
});

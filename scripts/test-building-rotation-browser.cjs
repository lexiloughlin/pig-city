// Building rotation: the Rotate button / R key turns a building to face the other way (b.rot = 1),
// rotating again restores it (no rot field), it is saved, and rotated buildings draw without errors.
// Run with: npx electron scripts/test-building-rotation-browser.cjs
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-building-rotation-'));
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
      const b = G.buildings.find(q => q.type === 'hay');
      verify(b && !('rot' in b), 'Starter buildings have no rot field');
      pc.select(b);
      verify(!document.getElementById('rotBtn').hidden, 'Rotate button shows for a selected building');
      document.getElementById('rotBtn').click();
      verify(b.rot === 1, 'Rotate turns the building');
      verify(JSON.parse(localStorage.getItem('pigcity-v1')).buildings.some(q => q.type === 'hay' && q.rot === 1), 'Rotation is saved');
      pc.rotateBuilding(b);
      verify(!('rot' in b), 'Rotating again restores the original record');
      for (const type of ['diner', 'office', 'bbb', 'hutch', 'water']) G.city.push({ type, x: 3, y: 3, t: 0, map: 'city', rot: 1 });
      await new Promise(r => setTimeout(r, 600));
      return { ok: true };
    })()`);
    assert.ok(result.ok);
    assert.deepEqual(errors, []);
    console.log('building rotation: all checks passed');
  } catch (e) { console.error(e); process.exitCode = 1; }
  finally { if (win) win.destroy(); app.quit(); }
});

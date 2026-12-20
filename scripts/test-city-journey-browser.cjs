// City Journey in the app's own browser: catalog locks and their link to the pathway, the 50-level screen,
// claiming a level with its celebration, persistence across a reload, placement of an existing town, Sandbox.
// Run with: npx electron scripts/test-city-journey-browser.cjs
// The page scripts are shared with scripts/test-city-journey-chrome.cjs.
const { app, BrowserWindow, session } = require('electron');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { CASES } = require('./city-journey-page-scripts.cjs');

const data = mkdtempSync(path.join(tmpdir(), 'pigcity-city-journey-'));
app.setPath('userData', data);
app.on('quit', () => rmSync(data, { recursive: true, force: true }));
app.whenReady().then(async () => {
  let win, activeCase, exitCode = 0;
  const errors = [];
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) => done({ cancel: true }));
    win = new BrowserWindow({ show: false, width: 1280, height: 900 });
    const wc = win.webContents;
    wc.on('console-message', e => { if (/Uncaught|draw failed|update failed|init failed|City Journey/.test(e.message)) errors.push(e.message); });
    const load = () => win.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    for (const test of CASES) {
      activeCase = test.name;
      await load();
      // Start each case from a clean profile, with the case's own save if it has one.
      await wc.executeJavaScript(`localStorage.clear(); for (const k of ['pigcity-seen', 'pigcity-seen2', 'pigcity-seen3']) localStorage.setItem(k, '1');
        ${test.save ? `localStorage.setItem('pigcity-v1', ${JSON.stringify(test.save)});` : ''}
        Storage.prototype.setItem = () => {}; true`); // the page saves on unload: keep it from writing over the case's save
      await load();
      const result = await wc.executeJavaScript(test.script);
      assert.ok(result.ok, test.name);
      if (test.reload) {
        if (test.navigates) await new Promise(resolve => wc.once('did-finish-load', resolve)); // the case reloads the page itself
        else { await wc.executeJavaScript("window.dispatchEvent(new Event('pagehide')); true"); await load(); }
        assert.ok((await wc.executeJavaScript(test.reload)).ok, test.name + ' (after reload)');
      }
    }
    assert.deepEqual(errors, []);
    console.log('city journey: all checks passed');
  } catch (e) { console.error(activeCase, e); exitCode = 1; }
  finally { if (win) win.destroy(); app.exit(exitCode); }
});

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow, session } = require('electron');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-town-hall-'));
app.setPath('userData', profile);
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  let exitCode = 0;
  try {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, cb) => cb({ cancel: true }));
    const w = new BrowserWindow({ show: false, width: 1100, height: 850, webPreferences: { backgroundThrottling: false } });
    await w.loadFile(path.join(__dirname, '../index.html'), { query: { debug: '1', paused: '1' } });
    const run = code => w.webContents.executeJavaScript(code);
    const ids = await run(`(() => {
      __pc.pause();
      const g = __pc.G, first = g.pigs.find(p => p.age >= 90 && !p.emma);
      first.job = null; first.noJob = false; first.state = null;
      g.coins = 500;
      g.buildings.push({ type: 'townhall', x: 33, y: 33 }, { type: 'cafe', x: 41, y: 41 });
      __pc.select(g.buildings.find(b => b.type === 'townhall'));
      if (document.getElementById('townHallOffice').hidden) throw Error('Missing Town Hall entry');
      document.getElementById('townHallOffice').click();
      return { pig: first.id, population: g.pigs.length };
    })()`);
    assert.equal(await run("document.getElementById('mayorView').hidden"), false);
    const result = await run(`(() => {
      const el = id => document.getElementById(id);
      const change = (id, value) => { el(id).value = value; el(id).dispatchEvent(new Event('change')); };
      const before = JSON.stringify(__pc.G);
      change('mayorHorizon', '8'); change('mayorService', 'housing');
      return { report: el('mayorCoverage').textContent, preserved: JSON.stringify(__pc.G) === before };
    })()`);
    assert.ok(result.preserved, 'forecast is read-only');
    assert.match(result.report, new RegExp((ids.population + 8) + ' residents'));
    assert.match(result.report, /beds? short/);
    const button = `document.querySelector('#mayorProjects [data-project$="/hutch"]')`;
    await run(button + ".click(); document.getElementById('askNo').click()");
    assert.equal(await run('__pc.G.coins'), 500);
    const expected = await run(`(() => {
      const site = __pc.G.buildings.find(b => b.type === 'hutch');
      return { x: site.x, y: site.y, cost: Math.max(1, __pc.B.hutch.cost * (site.lvl || 1) - (__pc.G.playtime?.materials > 0 ? 8 : 0)) };
    })()`);
    await run(button + ".click(); document.getElementById('askYes').click()");
    assert.equal(await run('__pc.G.coins'), 500 - expected.cost);
    assert.equal(await run(`__pc.at('home', ${expected.x}, ${expected.y}).lvl`), 2);
    assert.match(await run("document.getElementById('mayorDecision').textContent"), /2 beds more/);
    const newJob = await run(`(() => {
      const el = id => document.getElementById(id);
      el('mayorApplicant').value = ${JSON.stringify(String(ids.pig))};
      el('mayorWorkplace').value = 'home/41/41/cafe';
      el('mayorWorkplace').dispatchEvent(new Event('change'));
      el('mayorAppoint').click();
      el('mayorAppoint').click();
      return __pc.G.pigs.find(p => p.id === ${ids.pig}).job;
    })()`);
    assert.equal(newJob.x, 41);
    await run(`document.querySelector('#mayorProjects [data-project="hutch"]').click()`);
    assert.equal(await run(`document.querySelector('#tools [data-k="hutch"]').getAttribute('aria-pressed')`), 'true');
    assert.equal(await run('__pc.G.coins'), 500 - expected.cost, 'choosing a site does not pay for a building');
    const loaded = new Promise(resolve => w.webContents.once('did-finish-load', resolve));
    w.reload(); await loaded;
    assert.deepEqual(await run(`__pc.G.pigs.find(p => p.id === ${ids.pig}).job`), newJob);
    assert.equal(await run(`__pc.at('home', ${expected.x}, ${expected.y}).lvl`), 2);
    await run("__pc.lockSave(); document.getElementById('mayorTab').click()");
    assert.ok(await run("Array.from(document.querySelectorAll('#mayorProjects button, #mayorAppoint')).every(b => b.disabled)"));
    console.log('PASS Town Hall entry, growth forecast, cancel/fund upgrade, hiring, build selection, reload and locked save');
  } catch (err) {
    exitCode = 1;
    console.error(err);
  } finally {
    app.exit(exitCode);
  }
});

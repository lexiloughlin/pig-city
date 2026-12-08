'use strict';
// Exercise the same resident assignment, claim and reopen scenario in Safari and the bundled Mac app.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { commuterCase } = require('./city-journey-page-scripts.cjs');

async function safari(base) {
  const { Builder } = require('selenium-webdriver');
  const origin = new URL(base);
  assert.equal(origin.hostname, '127.0.0.1');
  const driver = await new Builder().forBrowser('safari').build();
  const runCase = async code => {
    const result = await driver.executeAsyncScript(
      'const finish = arguments[arguments.length - 1]; (' + code + ').then(finish, e => finish({ error: String(e) }));');
    assert.ok(result.ok, result.error);
  };
  try {
    // A blank page on this throwaway origin prevents the game from autosaving over the fixture.
    await driver.get(new URL('/assets/css/', origin).href);
    await driver.executeScript("localStorage.setItem('pigcity-v1', arguments[0]); for (const k of ['pigcity-seen','pigcity-seen2','pigcity-seen3']) localStorage.setItem(k,'1');", commuterCase.save);
    await driver.get(new URL('/index.html?debug&paused', origin).href);
    await driver.wait(() => driver.executeScript('return !!window.PigCityJourney?.started'), 30000);
    await runCase(commuterCase.script);
    await driver.navigate().refresh();
    await driver.wait(() => driver.executeScript('return !!window.PigCityJourney?.started'), 30000);
    await runCase(commuterCase.reload);
  } finally { await driver.quit(); }
}

async function packaged(executablePath) {
  const { _electron } = require('playwright');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pigcity-commuter-'));
  try {
    fs.mkdirSync(path.join(profile, 'Saves'));
    fs.writeFileSync(path.join(profile, 'Saves', 'town.json'), commuterCase.save);
    for (const code of [commuterCase.script, commuterCase.reload]) {
      const app = await _electron.launch({ executablePath, args: ['--user-data-dir=' + profile], env: { ...process.env, PIGCITY_DEVTOOLS: '1' } });
      try {
        const info = await app.evaluate(({ app }) => ({ packaged: app.isPackaged, profile: app.getPath('userData') }));
        assert.equal(info.packaged, true);
        assert.equal(fs.realpathSync(info.profile), fs.realpathSync(profile));
        const page = await app.firstWindow();
        await page.waitForURL('**/index.html');
        await page.goto(page.url() + '?debug&paused');
        await page.waitForFunction(() => window.PigCityJourney?.started && window.pigDesktop);
        assert.ok((await page.evaluate(code)).ok);
      } finally { await app.close(); }
    }
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'Saves', 'town.json'), 'utf8'));
    assert.equal(saved.progression.done[11].coins, 120);
  } finally { fs.rmSync(profile, { recursive: true, force: true }); }
}

const [mode, target] = process.argv.slice(2);
assert.ok(target && ['safari', 'packaged'].includes(mode), 'Pass safari with a loopback URL or packaged with the app executable.');
(mode === 'safari' ? safari(target) : packaged(target))
  .then(() => console.log('Commuter Town passed in ' + mode))
  .catch(error => { console.error(error); process.exitCode = 1; });
